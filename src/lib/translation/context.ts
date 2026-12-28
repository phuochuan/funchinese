import "server-only";
import type { HskLevel } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getHighestHskLevel } from "@/lib/class-leaderboard";
import { TranslationError } from "./errors";
import { learnedWords, practiceSize } from "./vocabulary";

export async function getTranslationProfile(userId: string) {
  const memberships = await prisma.classMember.findMany({
    where: { userId, class: { isActive: true } },
    select: { class: { select: { id: true, name: true, course: { select: { hskLevel: true } } } } },
    orderBy: { joinedAt: "desc" },
  });
  const level = getHighestHskLevel(memberships.map((member) => member.class.course?.hskLevel));
  const highest = memberships.find((member) => member.class.course?.hskLevel === level);
  return level && highest ? { level, className: highest.class.name, classId: highest.class.id } : null;
}

export async function getTranslationContext(userId: string) {
  const profile = await getTranslationProfile(userId);
  if (!profile) throw new TranslationError("Bạn cần tham gia một lớp đang học có cấp HSK để luyện dịch.", 403);
  const levels = (["HSK1", "HSK2", "HSK3", "HSK4", "HSK5", "HSK6"] as HskLevel[])
    .filter((level) => level <= profile.level);
  // Include earlier classes too, but only lessons actually opened by their teacher.
  const lessons = await prisma.lesson.findMany({
    where: {
      isPublished: true, chapter: { course: { hskLevel: { in: levels } } },
      classLessons: { some: { completedAt: { not: null }, class: { members: { some: { userId } } } } },
    },
    select: { id: true, title: true, content: true, chapter: { select: { course: { select: { hskLevel: true } } } } },
    orderBy: { updatedAt: "desc" },
  });
  if (lessons.length === 0) throw new TranslationError("Lớp của bạn chưa có bài học đã mở để tạo bài luyện dịch.", 422);
  const vocabulary = await prisma.vocabulary.findMany({
    where: { hskLevel: { in: levels }, lessons: { some: { lessonId: { in: lessons.map((lesson) => lesson.id) } } } },
    select: { hanzi: true, meaningVi: true, contentType: true },
    orderBy: [{ contentType: "asc" }, { hanzi: "asc" }],
  });
  if (vocabulary.length === 0) throw new TranslationError("Các bài đã mở chưa có từ vựng hoặc ngữ pháp để tạo bài tập.", 422);
  const allowedWords = learnedWords(vocabulary);
  if (allowedWords.length === 0) throw new TranslationError("Các bài đã mở chưa có từ hoặc cụm từ tiếng Trung để ghép đề. Hãy nhờ giáo viên bổ sung từ vựng.", 422);
  // Bound curriculum text as well as row counts to keep generation cost predictable.
  let remainingCharacters = 6_000;
  const blocksFor = (content: unknown) => {
    if (!Array.isArray(content)) return [];
    return content.filter((block) => block && typeof block === "object"
      && block.type === "GRAMMAR").slice(0, 4)
      .flatMap((block) => {
        const text = String(block.text || "").slice(0, Math.min(1200, remainingCharacters));
        remainingCharacters -= text.length;
        return text ? [{ type: String(block.type), text }] : [];
      });
  };
  return {
    ...profile,
    allowedWords,
    learnedWordCount: allowedWords.length,
    practiceSize: practiceSize(allowedWords.length),
    // Full compact whitelist, with a bounded set of richer hints for the model.
    vocabulary: vocabulary.slice(0, 80).map(({ hanzi, meaningVi, contentType }) => ({
      hanzi: hanzi.slice(0, 200), meaningVi: meaningVi.slice(0, 100), contentType,
    })),
    lessons: lessons.slice(0, 12).map((lesson) => ({
      title: lesson.title, level: lesson.chapter.course.hskLevel, blocks: blocksFor(lesson.content),
    })),
  };
}
