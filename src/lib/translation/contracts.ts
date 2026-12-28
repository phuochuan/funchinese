import { z } from "zod";
import type { GenerationPlan } from "./topics";

export const directions = ["vi-zh", "zh-vi"] as const;
export const directionSchema = z.enum(directions);
export type Direction = z.infer<typeof directionSchema>;
const text = z.string().trim().min(1).max(3000);

export const translationItemSchema = z.object({ source: text, reference: text, pinyin: text });
export const generationSchema = z.object({
  sentences: z.array(translationItemSchema).length(3),
  paragraph: translationItemSchema,
  writing: z.object({ prompt: text, reference: text, pinyin: text }),
});
export type GeneratedExercise = z.infer<typeof generationSchema>;

export const criteriaSchema = z.object({
  meaning: z.number().min(0).max(10),
  vocabulary: z.number().min(0).max(10),
  grammar: z.number().min(0).max(10),
  wordOrder: z.number().min(0).max(10),
  naturalness: z.number().min(0).max(10),
  completion: z.number().min(0).max(10),
});
export const feedbackSchema = z.object({
  questionId: z.enum(["s1", "s2", "s3", "p1", "w1"]),
  criteria: criteriaSchema,
  reference: text,
  chinese: text,
  pinyin: text,
  feedback: text,
  errors: z.array(z.object({
    category: z.enum(["meaning", "vocabulary", "grammar", "wordOrder", "naturalness", "completion"]),
    original: z.string().max(3000),
    correction: text,
    explanation: text,
  })).max(10),
  suggestions: z.array(text).min(1).max(5),
});
export const evaluationSchema = z.object({ items: z.array(feedbackSchema).min(4).max(5) });
export type Feedback = z.infer<typeof feedbackSchema>;
export const answerSchema = z.object({
  answers: z.object({
    s1: z.string().trim().max(1000),
    s2: z.string().trim().max(1000),
    s3: z.string().trim().max(1000),
    p1: z.string().trim().max(4000),
    w1: z.string().trim().max(4000),
  }).strict(),
  skipWriting: z.boolean(),
}).strict();
export type Submission = z.infer<typeof answerSchema>;
export const emptySubmission = (): Submission => ({
  answers: { s1: "", s2: "", s3: "", p1: "", w1: "" }, skipWriting: false,
});

export type DailyEvent = {
  date: string; year: number; text: string; sourceUrl: string;
  kind?: "event" | "birth";
  context?: string;
};
export type Usage = { model: string; inputTokens: number; outputTokens: number; totalTokens: number };
export type Question = { id: keyof Submission["answers"]; part: 1 | 2 | 3; source: string };
export type StoredExercise = {
  kind: "translation-v1";
  direction: Direction;
  level: string;
  className: string;
  date: string;
  event: DailyEvent;
  exercise: GeneratedExercise;
  generationUsage: Usage;
  generationPlan?: GenerationPlan;
  generationPlans?: GenerationPlan[];
};
export type PracticeResult = {
  submission: Submission;
  items: Array<Feedback & { score: number }>;
  partScores: { sentences: number; paragraph: number; writing: number | null };
  translationScore: number;
  evaluationUsage: Usage;
};
export type PublicSession = {
  id: string;
  status: string;
  direction: Direction;
  level: string;
  className: string;
  date: string;
  event: DailyEvent;
  questions: Question[];
  draft: Submission;
  result: PracticeResult | null;
  processingError?: string;
};
export type GenerationJob = {
  id: string;
  status: "generating" | "ready" | "failed";
  direction: Direction;
  error?: string;
  session?: PublicSession;
};
export type HistoryItem = {
  id: string; status: string; direction: Direction; level: string;
  createdAt: string; score: number | null;
};

export function questionsFor(stored: StoredExercise): Question[] {
  return [
    ...stored.exercise.sentences.map((item, index) => ({
      id: `s${index + 1}` as Question["id"], part: 1 as const, source: item.source,
    })),
    { id: "p1", part: 2, source: stored.exercise.paragraph.source },
    { id: "w1", part: 3, source: stored.exercise.writing.prompt },
  ];
}

export function validateSubmission(submission: Submission) {
  if (["s1", "s2", "s3", "p1"].some((id) => !submission.answers[id as Question["id"]])) {
    throw new Error("Bạn hãy hoàn thành cả hai phần dịch trước khi nộp bài.");
  }
  if (!submission.skipWriting && !submission.answers.w1) {
    throw new Error("Bạn hãy viết một đoạn theo đề hoặc chọn bỏ qua Part 3.");
  }
  return submission;
}

export function buildResult(feedback: Feedback[], submission: Submission, usage: Usage): PracticeResult {
  const expected = submission.skipWriting ? ["s1", "s2", "s3", "p1"] : ["s1", "s2", "s3", "p1", "w1"];
  if (feedback.length !== expected.length || new Set(feedback.map((item) => item.questionId)).size !== expected.length
    || expected.some((id) => !feedback.some((item) => item.questionId === id))) {
    throw new Error("AI trả thiếu hoặc trùng kết quả chấm bài.");
  }
  const round = (value: number) => Math.round(value * 10) / 10;
  const items = feedback.map((item) => ({ ...item,
    score: round(Object.values(item.criteria).reduce((sum, score) => sum + score, 0) / 6 * 10),
  }));
  const scoreFor = (id: string) => items.find((item) => item.questionId === id)!.score;
  const sentences = round((scoreFor("s1") + scoreFor("s2") + scoreFor("s3")) / 3);
  const paragraph = scoreFor("p1");
  return {
    submission: { ...submission, answers: { ...submission.answers, w1: submission.skipWriting ? "" : submission.answers.w1 } },
    items, partScores: { sentences, paragraph, writing: submission.skipWriting ? null : scoreFor("w1") },
    translationScore: round((sentences + paragraph) / 2), evaluationUsage: usage,
  };
}
