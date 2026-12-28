import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getLearnerIdentity } from "@/lib/public-learning/auth";
import { isPublicVocabularyPublished } from "@/lib/public-learning/access";
import { isSameOriginMutation } from "@/lib/public-learning/request";
import {
  buildNextReviewAt,
  isCorrectRating,
  isFlashcardRating,
  scheduleExistingFlashcard,
  scheduleNewFlashcard,
} from "@/lib/flashcard";
import { resolveMediaReferences } from "@/lib/media-storage";
import { recordLearnerActivity } from "@/lib/public-learning/activity";

const reviewSchema = z.object({
  vocabularyId: z.string().min(1).max(100),
  rating: z.enum(["again", "hard", "good", "easy"]),
});

export async function GET(request: Request) {
  const learner = await getLearnerIdentity();
  if (!learner) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(request.url);
  const requestedLevel = url.searchParams.get("level");
  const hskLevel = /^HSK[1-6]$/.test(requestedLevel ?? "") ? requestedLevel as "HSK1" : null;
  const now = new Date();

  const vocabulary = await prisma.vocabulary.findMany({
    where: {
      ...(hskLevel ? { hskLevel } : {}),
      lessons: {
        some: {
          lesson: {
            isPublished: true,
            publicPublication: { status: "PUBLISHED", accessTier: "FREE" },
            chapter: { course: { isPublished: true, publicPublication: { status: "PUBLISHED", accessTier: "FREE" } } },
          },
        },
      },
      OR: [
        { publicProgress: { none: { learnerId: learner.id } } },
        { publicProgress: { some: { learnerId: learner.id, nextReviewAt: { lte: now } } } },
      ],
    },
    orderBy: [{ hskLevel: "asc" }, { createdAt: "asc" }],
    take: 30,
    select: {
      id: true,
      hanzi: true,
      pinyin: true,
      hanViet: true,
      meaningVi: true,
      exampleSentence: true,
      exampleVi: true,
      audioUrl: true,
      imageUrls: true,
      hskLevel: true,
      publicProgress: {
        where: { learnerId: learner.id },
        take: 1,
        select: { timesCorrect: true, timesWrong: true, interval: true, nextReviewAt: true },
      },
    },
  });

  return NextResponse.json(await resolveMediaReferences({
    cards: vocabulary.map(({ publicProgress, ...word }) => ({ ...word, progress: publicProgress[0] ?? null })),
  }));
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const learner = await getLearnerIdentity();
  if (!learner) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !isFlashcardRating(parsed.data.rating)) {
    return NextResponse.json({ error: "Dữ liệu ôn tập không hợp lệ" }, { status: 400 });
  }
  if (!await isPublicVocabularyPublished(parsed.data.vocabularyId)) {
    return NextResponse.json({ error: "Không tìm thấy từ vựng" }, { status: 404 });
  }

  const existing = await prisma.learnerVocabularyProgress.findUnique({
    where: { learnerId_vocabularyId: { learnerId: learner.id, vocabularyId: parsed.data.vocabularyId } },
  });
  const schedule = existing
    ? scheduleExistingFlashcard(existing, parsed.data.rating)
    : scheduleNewFlashcard(parsed.data.rating);
  const correct = isCorrectRating(parsed.data.rating);
  const nextReviewAt = buildNextReviewAt(schedule.interval);

  const progress = await prisma.$transaction(async (tx) => {
    const updated = await tx.learnerVocabularyProgress.upsert({
      where: { learnerId_vocabularyId: { learnerId: learner.id, vocabularyId: parsed.data.vocabularyId } },
      create: {
        learnerId: learner.id,
        vocabularyId: parsed.data.vocabularyId,
        timesCorrect: correct ? 1 : 0,
        timesWrong: correct ? 0 : 1,
        interval: schedule.interval,
        easeFactor: schedule.easeFactor,
        nextReviewAt,
      },
      update: {
        timesCorrect: correct ? { increment: 1 } : undefined,
        timesWrong: correct ? undefined : { increment: 1 },
        interval: schedule.interval,
        easeFactor: schedule.easeFactor,
        nextReviewAt,
        lastSeenAt: new Date(),
      },
      select: { timesCorrect: true, timesWrong: true, interval: true, easeFactor: true, nextReviewAt: true },
    });
    await recordLearnerActivity(tx, learner.id, { wordsReviewed: 1 });
    return updated;
  });

  return NextResponse.json({ progress });
}
