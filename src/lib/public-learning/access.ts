import "server-only";

import { prisma } from "@/lib/prisma";

export async function isPublicLessonPublished(lessonId: string) {
  const count = await prisma.publicLessonPublication.count({
    where: {
      lessonId,
      status: "PUBLISHED",
      accessTier: "FREE",
      lesson: {
        isPublished: true,
        chapter: { course: { isPublished: true, publicPublication: { status: "PUBLISHED", accessTier: "FREE" } } },
      },
    },
  });
  return count > 0;
}

export async function isPublicVocabularyPublished(vocabularyId: string) {
  const count = await prisma.vocabulary.count({
    where: {
      id: vocabularyId,
      lessons: {
        some: {
          lesson: {
            isPublished: true,
            publicPublication: { status: "PUBLISHED", accessTier: "FREE" },
            chapter: { course: { isPublished: true, publicPublication: { status: "PUBLISHED", accessTier: "FREE" } } },
          },
        },
      },
    },
  });
  return count > 0;
}
