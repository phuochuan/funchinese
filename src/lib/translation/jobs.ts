import "server-only";
import { prisma } from "@/lib/prisma";
import type { Direction, GenerationJob } from "./contracts";
import { getTranslationProfile } from "./context";
import { TranslationError } from "./errors";
import { jsonValue, publicSession } from "./history";
import { releaseGeneration, reserveGeneration, startTranslation } from "./service";

const GENERATING = "translation_generating";
const FAILED = "translation_generation_failed";
const interrupted = "Lượt tạo bài đã gián đoạn hoặc quá thời gian chờ. Bạn hãy tạo lại nhé.";

export async function generationJob(userId: string, id: string): Promise<GenerationJob> {
  const row = await prisma.practiceSession.findFirst({ where: { id, userId } });
  if (!row || !row.status.startsWith("translation_")) throw new TranslationError("Không tìm thấy lượt tạo bài.", 404);
  const questions = row.questions as { kind?: string; direction: Direction };
  if (questions.kind === "translation-v1") {
    return { id, direction: questions.direction, status: "ready", session: publicSession(row) };
  }
  if (questions.kind !== "translation-job-v1") throw new TranslationError("Không tìm thấy lượt tạo bài.", 404);
  if (row.status === GENERATING && row.expiresAt.getTime() < Date.now()) {
    const expired = await prisma.practiceSession.updateMany({
      where: { id, userId, status: GENERATING, expiresAt: row.expiresAt },
      data: { status: FAILED, results: jsonValue({ error: interrupted }) },
    });
    if (!expired.count) return generationJob(userId, id);
    releaseGeneration(userId);
    return { id, direction: questions.direction, status: "failed", error: interrupted };
  }
  const result = row.results as { error?: string } | null;
  return { id, direction: questions.direction, status: row.status === FAILED ? "failed" : "generating",
    ...(row.status === FAILED ? { error: result?.error || interrupted } : {}) };
}

export async function pendingGeneration(userId: string) {
  const row = await prisma.practiceSession.findFirst({
    where: { userId, status: GENERATING }, orderBy: { createdAt: "desc" },
  });
  return row ? generationJob(userId, row.id) : null;
}

export async function createGenerationJob(userId: string, direction: Direction) {
  const pending = await pendingGeneration(userId);
  if (pending?.status === "generating") return { job: pending, created: false };
  const profile = await getTranslationProfile(userId);
  if (!profile) throw new TranslationError("Bạn cần tham gia một lớp đang học có cấp HSK để luyện dịch.", 403);
  await reserveGeneration(userId);
  try {
    const row = await prisma.practiceSession.create({ data: {
      userId, level: Number(profile.level.slice(3)), durationSelected: 0,
      expiresAt: new Date(Date.now() + 180_000), status: GENERATING,
      questions: jsonValue({ kind: "translation-job-v1", direction }), totalQuestions: 0,
    } });
    return { job: { id: row.id, status: "generating", direction } as GenerationJob, created: true };
  } catch (error) {
    releaseGeneration(userId);
    throw error;
  }
}

export async function runGenerationJob(userId: string, job: GenerationJob) {
  try {
    if ((await generationJob(userId, job.id)).status !== "generating") return;
    await startTranslation(userId, job.direction, job.id);
  }
  catch (error) {
    await prisma.practiceSession.updateMany({
      where: { id: job.id, userId, status: GENERATING },
      data: { status: FAILED, results: jsonValue({ error: error instanceof TranslationError
        ? error.message : "Chưa tạo được bài luyện. Bạn hãy thử lại nhé." }) },
    });
    console.error("[Translation] Generation job failed", { jobId: job.id,
      error: error instanceof Error ? error.name : "unknown" });
  }
}
