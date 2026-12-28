import { nanoid } from "nanoid";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getLearnerIdentity } from "@/lib/public-learning/auth";
import { isSameOriginMutation } from "@/lib/public-learning/request";
import { sanitizePublicQuizQuestions, shufflePublicQuiz, type StoredPublicQuizQuestion } from "@/lib/public-learning/quiz";

const schema = z.object({ level: z.enum(["HSK1", "HSK2", "HSK3", "HSK4", "HSK5", "HSK6"]) });

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const learner = await getLearnerIdentity();
  if (!learner) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Cấp độ không hợp lệ" }, { status: 400 });

  const vocabulary = await prisma.vocabulary.findMany({
    where: {
      hskLevel: parsed.data.level,
      lessons: { some: { lesson: { isPublished: true, publicPublication: { status: "PUBLISHED", accessTier: "FREE" }, chapter: { course: { isPublished: true, publicPublication: { status: "PUBLISHED", accessTier: "FREE" } } } } } },
    },
    select: { id: true, hanzi: true, pinyin: true, meaningVi: true },
    take: 120,
  });
  const uniqueMeanings = [...new Set(vocabulary.map((word) => word.meaningVi).filter(Boolean))];
  if (vocabulary.length < 4 || uniqueMeanings.length < 4) {
    return NextResponse.json({ error: "Cấp độ này chưa có đủ từ công khai để tạo quiz." }, { status: 409 });
  }

  const selected = shufflePublicQuiz(vocabulary).slice(0, Math.min(10, vocabulary.length));
  const questions: StoredPublicQuizQuestion[] = selected.map((word) => {
    const distractors = shufflePublicQuiz(uniqueMeanings.filter((meaning) => meaning !== word.meaningVi)).slice(0, 3);
    return {
      id: nanoid(12),
      vocabularyId: word.id,
      prompt: word.hanzi,
      pinyin: word.pinyin,
      options: shufflePublicQuiz([word.meaningVi, ...distractors]),
      correctAnswer: word.meaningVi,
    };
  });
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  const session = await prisma.learnerQuizSession.create({
    data: { learnerId: learner.id, source: `hsk:${parsed.data.level}`, questions, totalQuestions: questions.length, expiresAt },
    select: { id: true },
  });
  return NextResponse.json({ sessionId: session.id, expiresAt, questions: sanitizePublicQuizQuestions(questions) }, { status: 201 });
}
