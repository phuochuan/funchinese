import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getLearnerIdentity } from "@/lib/public-learning/auth";
import { isSameOriginMutation } from "@/lib/public-learning/request";
import { scorePublicQuiz, type StoredPublicQuizQuestion } from "@/lib/public-learning/quiz";
import { buildNextReviewAt, scheduleExistingFlashcard, scheduleNewFlashcard } from "@/lib/flashcard";
import { recordLearnerActivity } from "@/lib/public-learning/activity";

const schema = z.object({ answers: z.record(z.string(), z.string().max(500)) });

export async function POST(request: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const learner = await getLearnerIdentity();
  if (!learner) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Đáp án không hợp lệ" }, { status: 400 });
  const { sessionId } = await params;
  const session = await prisma.learnerQuizSession.findFirst({ where: { id: sessionId, learnerId: learner.id }, select: { id: true, status: true, expiresAt: true, questions: true } });
  if (!session) return NextResponse.json({ error: "Không tìm thấy phiên quiz" }, { status: 404 });
  if (session.status !== "IN_PROGRESS") return NextResponse.json({ error: "Phiên quiz đã được nộp" }, { status: 409 });
  const questions = session.questions as unknown as StoredPublicQuizQuestion[];
  const scored = scorePublicQuiz(questions, parsed.data.answers);
  const expired = Boolean(session.expiresAt && session.expiresAt < new Date());
  const xpEarned = expired ? 0 : scored.correctCount * 2;

  const saved = await prisma.$transaction(async (tx) => {
    const claimed = await tx.learnerQuizSession.updateMany({ where: { id: session.id, learnerId: learner.id, status: "IN_PROGRESS" }, data: { status: expired ? "EXPIRED" : "SUBMITTED", results: scored.results, correctCount: scored.correctCount, xpEarned, submittedAt: new Date() } });
    if (claimed.count !== 1) return false;
    if (!expired) {
      for (const result of scored.results) {
        const existing = await tx.learnerVocabularyProgress.findUnique({ where: { learnerId_vocabularyId: { learnerId: learner.id, vocabularyId: result.vocabularyId } } });
        const rating = result.correct ? "good" as const : "again" as const;
        const schedule = existing ? scheduleExistingFlashcard(existing, rating) : scheduleNewFlashcard(rating);
        await tx.learnerVocabularyProgress.upsert({
          where: { learnerId_vocabularyId: { learnerId: learner.id, vocabularyId: result.vocabularyId } },
          create: { learnerId: learner.id, vocabularyId: result.vocabularyId, timesCorrect: result.correct ? 1 : 0, timesWrong: result.correct ? 0 : 1, interval: schedule.interval, easeFactor: schedule.easeFactor, nextReviewAt: buildNextReviewAt(schedule.interval) },
          update: { timesCorrect: result.correct ? { increment: 1 } : undefined, timesWrong: result.correct ? undefined : { increment: 1 }, interval: schedule.interval, easeFactor: schedule.easeFactor, nextReviewAt: buildNextReviewAt(schedule.interval), lastSeenAt: new Date() },
        });
      }
      await recordLearnerActivity(tx, learner.id, { xp: xpEarned, wordsReviewed: scored.results.length });
    }
    return true;
  });
  if (!saved) return NextResponse.json({ error: "Phiên quiz vừa được nộp ở yêu cầu khác" }, { status: 409 });
  return NextResponse.json({
    correctCount: scored.correctCount,
    totalQuestions: questions.length,
    xpEarned,
    expired,
    results: scored.results.map((result) => ({
      questionId: result.questionId,
      answer: result.answer,
      correctAnswer: result.correctAnswer,
      correct: result.correct,
    })),
  });
}
