import "server-only";
import { prisma } from "@/lib/prisma";
import { getTranslationContext } from "./context";
import { getDailyEvent, vietnamDate } from "./daily-event";
import { type Direction, type StoredExercise, type Submission, validateSubmission } from "./contracts";
import { generateTranslation } from "./generation";
import { evaluateTranslation } from "./evaluation";
import { DONE, GRADING, READY, exerciseHistory, jsonValue, ownedSession, publicSession, recentMistakes, storedExercise } from "./history";
import { TranslationError } from "./errors";

const generationRequests = new Map<string, number>();

export async function reserveGeneration(userId: string) {
  const now = Date.now();
  for (const [id, time] of generationRequests) if (now - time > 120_000) generationRequests.delete(id);
  if (generationRequests.has(userId)) throw new TranslationError("Bạn hãy đợi hai phút trước khi tạo bài mới.", 429);
  generationRequests.set(userId, now);
  const recentCount = await prisma.practiceSession.count({
    where: { userId, status: { in: [READY, GRADING, DONE, "translation_generating", "translation_generation_failed"] }, createdAt: { gte: new Date(now - 86400_000) } },
  });
  if (recentCount >= 20) throw new TranslationError("Bạn đã dùng 20 lượt tạo bài trong 24 giờ. Hãy luyện lại các bài đã có nhé.", 429);
}

export function releaseGeneration(userId: string) {
  generationRequests.delete(userId);
}

export async function startTranslation(userId: string, direction: Direction, jobId?: string) {
  if (!jobId) await reserveGeneration(userId);
  const now = Date.now();
  try {
    const date = vietnamDate();
    const [context, event, mistakes, history] = await Promise.all([
      getTranslationContext(userId), getDailyEvent(date), recentMistakes(userId), exerciseHistory(userId),
    ]);
    const generated = await generateTranslation(userId, direction, context, event, mistakes, history, {
      seed: jobId,
      onPlan: jobId ? async (plan, attempts) => {
        const reserved = await prisma.practiceSession.updateMany({
          where: { id: jobId, userId, status: "translation_generating", expiresAt: { gte: new Date() } },
          data: { questions: jsonValue({ kind: "translation-job-v1", direction, generationPlan: plan, generationPlans: attempts }) },
        });
        if (reserved.count !== 1) throw new TranslationError("Lượt tạo đề đã kết thúc. Bạn hãy tạo bài mới nhé.", 409);
      } : undefined,
    });
    const stored: StoredExercise = {
      kind: "translation-v1", direction, level: context.level, className: context.className,
      date, event, exercise: generated.data, generationUsage: generated.usage,
      generationPlan: generated.plan, generationPlans: generated.plans,
    };
    if (jobId) {
      const updated = await prisma.practiceSession.updateMany({
        where: { id: jobId, userId, status: "translation_generating", expiresAt: { gte: new Date() } },
        data: { level: Number(context.level.slice(3)), status: READY, questions: jsonValue(stored), totalQuestions: 5 },
      });
      if (updated.count !== 1) throw new TranslationError("Lượt tạo đề đã kết thúc. Bạn hãy tạo bài mới nhé.", 409);
      return publicSession(await ownedSession(userId, jobId));
    }
    const row = await prisma.practiceSession.create({
      data: {
        userId, level: Number(context.level.slice(3)), durationSelected: 0,
        expiresAt: new Date(now), status: READY, questions: jsonValue(stored), totalQuestions: 5,
      },
    });
    return publicSession(row);
  } catch (error) {
    if (jobId) releaseGeneration(userId);
    throw error;
  }
}

export async function submitTranslation(
  userId: string, id: string, submission: Submission,
  schedule?: (work: () => Promise<void>) => void,
) {
  const row = await ownedSession(userId, id);
  if (row.status === DONE) return publicSession(row);
  if (row.status === GRADING && schedule) return publicSession(row);
  validateSubmission(submission);
  // A persisted lease prevents duplicate grading and permits recovery after a worker stops.
  const lease = new Date(Date.now() + 120_000);
  const claimed = await prisma.practiceSession.updateMany({
    where: { id, userId, status: READY },
    data: { status: GRADING, expiresAt: lease, results: jsonValue({ submission }) },
  });
  if (claimed.count !== 1) throw new TranslationError("Bài đang được chấm. Bạn đợi một chút rồi tải lại nhé.", 409);
  const work = async () => {
    try {
      const result = await evaluateTranslation(userId, storedExercise(row), submission);
      const saved = await prisma.practiceSession.updateMany({
        where: { id, userId, status: GRADING, expiresAt: lease },
        data: { status: DONE, results: jsonValue(result), score: Math.round(result.translationScore) },
      });
      if (saved.count !== 1) throw new TranslationError("Phiên chấm vừa thay đổi. Hãy tải lại buổi luyện tập.", 409);
    } catch (error) {
      await prisma.practiceSession.updateMany({
        where: { id, userId, status: GRADING, expiresAt: lease },
        data: { status: READY, results: jsonValue({ submission, error: error instanceof TranslationError
          ? error.message : "Chưa chấm được bài. Bài làm vẫn được lưu; bạn hãy nộp lại nhé." }) },
      });
      if (!schedule) throw error;
    }
  };
  if (schedule) {
    const pending = publicSession(await ownedSession(userId, id));
    schedule(work);
    return pending;
  }
  await work();
  return publicSession(await ownedSession(userId, id));
}
