import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { buildNextReviewAt, scheduleExistingFlashcard, scheduleNewFlashcard } from "@/lib/flashcard";
import { getEligibleFlashcardVocabularyIds } from "@/lib/flashcard-server";

const answerSchema = z.object({
  vocabularyId: z.string().min(1).max(100),
  mode: z.enum(["meaning", "hanzi", "pinyin"]),
  answer: z.string().trim().min(1).max(300),
});

function normalized(value: string) {
  return value.normalize("NFC").trim().toLocaleLowerCase("vi-VN").replace(/\s+/g, " ");
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await prisma.user.findUnique({
    where: { id: session.user.id, enabled: true, role: "student" },
    select: { id: true },
  });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const parsed = answerSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Câu trả lời không hợp lệ" }, { status: 400 });
  const { vocabularyId, mode, answer } = parsed.data;
  const eligibleIds = await getEligibleFlashcardVocabularyIds(user.id);
  if (eligibleIds.length && !eligibleIds.includes(vocabularyId)) {
    return NextResponse.json({ error: "Từ vựng chưa thuộc phạm vi học của bạn" }, { status: 404 });
  }

  const vocabulary = await prisma.vocabulary.findUnique({
    where: { id: vocabularyId },
    select: { hanzi: true, pinyin: true, meaningVi: true },
  });
  if (!vocabulary) return NextResponse.json({ error: "Không tìm thấy từ vựng" }, { status: 404 });

  const expected = mode === "meaning" ? vocabulary.meaningVi : mode === "hanzi" ? vocabulary.hanzi : vocabulary.pinyin;
  const candidate = normalized(answer);
  const correct = mode === "meaning"
    ? normalized(expected).split(/[\/,;]+/).some((part) => candidate === part.trim() || normalized(expected).includes(candidate))
    : candidate === normalized(expected);
  const existing = await prisma.userVocabulary.findUnique({
    where: { userId_vocabularyId: { userId: user.id, vocabularyId } },
  });
  const rating = correct ? "good" : "again";
  const schedule = existing && (existing.timesCorrect > 0 || existing.timesWrong > 0)
    ? scheduleExistingFlashcard(existing, rating)
    : scheduleNewFlashcard(rating);
  const nextReviewAt = buildNextReviewAt(schedule.interval);

  await prisma.userVocabulary.upsert({
    where: { userId_vocabularyId: { userId: user.id, vocabularyId } },
    create: {
      userId: user.id,
      vocabularyId,
      timesCorrect: correct ? 1 : 0,
      timesWrong: correct ? 0 : 1,
      easeFactor: schedule.easeFactor,
      interval: schedule.interval,
      nextReviewAt,
    },
    update: {
      timesCorrect: correct ? { increment: 1 } : undefined,
      timesWrong: correct ? undefined : { increment: 1 },
      easeFactor: schedule.easeFactor,
      interval: schedule.interval,
      nextReviewAt,
      lastSeenAt: new Date(),
    },
  });

  return NextResponse.json({ correct, expected, pinyin: vocabulary.pinyin, meaningVi: vocabulary.meaningVi });
}
