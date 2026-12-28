import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  generateSpeakingReply,
  SpeakingProviderError,
  transcribeMandarin,
} from "@/lib/speaking-practice";
import { generateZhAudioData } from "@/lib/tts";
import { getHighestHskLevel } from "@/lib/class-leaderboard";

export const runtime = "nodejs";

const MAX_AUDIO_BYTES = 2 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_AUDIO_BYTES + 64 * 1024;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 15;
const rateBuckets = new Map<string, number[]>();

const historySchema = z.array(z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(500),
})).max(8);

function consumeRateLimit(userId: string) {
  const now = Date.now();
  const recent = (rateBuckets.get(userId) ?? []).filter((time) => now - time < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) return false;
  recent.push(now);
  rateBuckets.set(userId, recent);
  return true;
}

async function getStudentSpeakingProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      classMembers: {
        where: { class: { isActive: true } },
        select: { class: { select: { course: { select: { hskLevel: true } } } } },
      },
    },
  });
  if (!user) return null;

  return {
    id: user.id,
    hskLevel: getHighestHskLevel(
      user.classMembers.map((membership) => membership.class.course?.hskLevel),
    ) ?? "HSK1",
  } as const;
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const student = await getStudentSpeakingProfile(session.user.id);
  if (!student) return NextResponse.json({ error: "User not found" }, { status: 404 });
  return NextResponse.json({ hskLevel: student.hskLevel });
}

export async function POST(request: Request) {
  const requestStartedAt = performance.now();
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const student = await getStudentSpeakingProfile(session.user.id);
  if (!student) return NextResponse.json({ error: "User not found" }, { status: 404 });
  if (!consumeRateLimit(student.id)) {
    return NextResponse.json({ error: "Bạn đang nói quá nhanh. Hãy nghỉ một chút rồi thử lại nhé." }, { status: 429 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "Đoạn ghi âm quá dài." }, { status: 413 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });

  const audio = formData.get("audio");
  if (!(audio instanceof File) || audio.size <= 44 || audio.size > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: "Đoạn ghi âm không hợp lệ hoặc quá dài." }, { status: 400 });
  }

  let historyValue: unknown = [];
  try {
    historyValue = JSON.parse(String(formData.get("history") || "[]"));
  } catch {
    return NextResponse.json({ error: "Lịch sử hội thoại không hợp lệ." }, { status: 400 });
  }
  const history = historySchema.safeParse(historyValue);
  if (!history.success) {
    return NextResponse.json({ error: "Dữ liệu hội thoại không hợp lệ." }, { status: 400 });
  }

  try {
    const sttStartedAt = performance.now();
    const transcript = await transcribeMandarin(await audio.arrayBuffer());
    const sttMs = performance.now() - sttStartedAt;
    if (!transcript) {
      return NextResponse.json(
        { error: "Mình chưa nghe rõ tiếng Trung. Bạn thử nói gần micro hơn nhé." },
        { status: 422 },
      );
    }

    let ttsStartedAt: number | null = null;
    let speechPromise: ReturnType<typeof generateZhAudioData> | null = null;
    const startSpeech = (answer: string) => {
      if (speechPromise) return;
      ttsStartedAt = performance.now();
      speechPromise = generateZhAudioData(answer, "sentences");
    };

    const aiStartedAt = performance.now();
    const reply = await generateSpeakingReply(transcript, history.data, student.hskLevel, startSpeech);
    const aiMs = performance.now() - aiStartedAt;
    startSpeech(reply.answer);
    const speech = await speechPromise!;
    const ttsMs = ttsStartedAt === null ? 0 : performance.now() - ttsStartedAt;
    const totalMs = performance.now() - requestStartedAt;

    const response = NextResponse.json({
      transcript,
      answer: reply.answer,
      vocabulary: reply.vocabulary,
      hskLevel: student.hskLevel,
      audio: speech?.buffer.toString("base64") ?? null,
      audioContentType: speech?.contentType ?? null,
    });
    response.headers.set(
      "Server-Timing",
      `stt;dur=${sttMs.toFixed(0)}, ai;dur=${aiMs.toFixed(0)}, tts;dur=${ttsMs.toFixed(0)}, total;dur=${totalMs.toFixed(0)}`,
    );
    console.info("[Speaking practice] Turn timing", {
      sttMs: Math.round(sttMs),
      aiMs: Math.round(aiMs),
      ttsMs: Math.round(ttsMs),
      totalMs: Math.round(totalMs),
      ttsOverlapped: ttsStartedAt !== null && ttsStartedAt < aiStartedAt + aiMs,
    });
    return response;
  } catch (error) {
    if (error instanceof SpeakingProviderError) {
      console.error("[Speaking practice] Provider unavailable", error.provider);
      return NextResponse.json(
        { error: "Phòng luyện nói đang bận. Bạn thử lại sau một chút nhé." },
        { status: 503 },
      );
    }
    console.error("[Speaking practice] Unexpected error", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "Chưa thể xử lý đoạn nói lúc này." }, { status: 500 });
  }
}
