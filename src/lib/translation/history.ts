import "server-only";
import type { PracticeSession, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  emptySubmission, questionsFor, type StoredExercise, type PublicSession,
  type PracticeResult, type Submission, type HistoryItem,
} from "./contracts";
import { TranslationError } from "./errors";
import { exerciseFingerprints } from "./duplicates";
import { readGenerationPlan, type GenerationPlan } from "./topics";

export const READY = "translation_ready";
export const GRADING = "translation_grading";
export const DONE = "translation_done";
const statuses = [READY, GRADING, DONE];
export const jsonValue = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

export function storedExercise(row: PracticeSession): StoredExercise {
  if (!row.questions || typeof row.questions !== "object" || Array.isArray(row.questions)
    || row.questions.kind !== "translation-v1") throw new TranslationError("Không tìm thấy buổi luyện tập.", 404);
  return row.questions as unknown as StoredExercise;
}

export async function ownedSession(userId: string, id: string) {
  const row = await prisma.practiceSession.findFirst({ where: { id, userId, status: { in: statuses } } });
  if (!row) throw new TranslationError("Không tìm thấy buổi luyện tập.", 404);
  storedExercise(row);
  if (row.status === GRADING && row.expiresAt.getTime() < Date.now()) {
    await prisma.practiceSession.updateMany({
      where: { id, userId, status: GRADING, expiresAt: row.expiresAt },
      data: { status: READY, results: jsonValue({
        ...(row.results as object), error: "Lượt chấm đã gián đoạn. Bài làm vẫn được lưu; bạn hãy nộp lại nhé.",
      }) },
    });
    return (await prisma.practiceSession.findFirst({ where: { id, userId } }))!;
  }
  return row;
}

export function publicSession(row: PracticeSession): PublicSession {
  const stored = storedExercise(row);
  const result = row.status === DONE ? row.results as unknown as PracticeResult : null;
  const draft = row.results as unknown as { submission?: Submission; error?: string } | null;
  return {
    id: row.id, status: row.status, direction: stored.direction, level: stored.level,
    className: stored.className, date: stored.date, event: stored.event,
    questions: questionsFor(stored), draft: draft?.submission ?? emptySubmission(), result,
    ...(row.status === READY && draft?.error ? { processingError: draft.error } : {}),
  };
}

export async function listHistory(userId: string, page: number) {
  const rows = await prisma.practiceSession.findMany({
    where: { userId, status: { in: statuses } }, orderBy: { createdAt: "desc" },
    skip: (page - 1) * 20, take: 21,
  });
  const items: HistoryItem[] = rows.slice(0, 20).map((row) => {
    const stored = storedExercise(row);
    return { id: row.id, status: row.status, direction: stored.direction,
      level: stored.level, createdAt: row.createdAt.toISOString(),
      score: row.status === DONE ? (row.results as unknown as PracticeResult).translationScore : null };
  });
  return { items, hasMore: rows.length > 20, page };
}

export async function recentMistakes(userId: string) {
  const rows = await prisma.practiceSession.findMany({
    where: { userId, status: DONE }, select: { results: true }, orderBy: { createdAt: "desc" }, take: 5,
  });
  return rows.flatMap((row) => {
    const result = row.results as unknown as PracticeResult;
    return result.items.flatMap((item) => item.errors.map((error) => ({
      category: error.category, correction: error.correction.slice(0, 400), explanation: error.explanation.slice(0, 600),
    })));
  }).slice(0, 20);
}

export async function exerciseHistory(userId: string) {
  const fingerprints = new Set<string>();
  const recentExercises: StoredExercise["exercise"][] = [];
  const topicHistory: GenerationPlan[] = [];
  let cursor: string | undefined;
  let promptCharacters = 0;
  while (true) {
    const rows = await prisma.practiceSession.findMany({
      where: { userId, status: { in: [...statuses, "translation_generating", "translation_generation_failed"] } }, select: { id: true, questions: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 200,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    for (const row of rows) {
      const stored = row.questions as unknown as StoredExercise;
      const plans = (Array.isArray(stored.generationPlans) ? stored.generationPlans : [stored.generationPlan])
        .map(readGenerationPlan).filter((plan): plan is GenerationPlan => !!plan);
      topicHistory.push(...plans);
      if (stored.kind !== "translation-v1") continue;
      for (const key of exerciseFingerprints(stored.exercise).fingerprints) fingerprints.add(key);
      const size = JSON.stringify(stored.exercise).length;
      if (recentExercises.length < 20 && promptCharacters + size <= 24_000) {
        recentExercises.push(stored.exercise); promptCharacters += size;
      }
    }
    if (rows.length < 200) break;
    cursor = rows[rows.length - 1].id;
  }
  return { fingerprints, recentExercises, topicHistory };
}

export async function saveDraft(userId: string, id: string, submission: Submission) {
  const updated = await prisma.practiceSession.updateMany({
    where: { id, userId, status: READY }, data: { results: jsonValue({ submission }) },
  });
  if (updated.count !== 1) throw new TranslationError("Bài đang chấm hoặc đã hoàn thành. Hãy tải lại buổi luyện tập.", 409);
}
