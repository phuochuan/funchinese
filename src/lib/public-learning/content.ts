import "server-only";

import { prisma } from "@/lib/prisma";
import { isPublicLearningEnabled } from "@/lib/public-learning/config";
import { resolveMediaReferences } from "@/lib/media-storage";

export async function listPublishedPublicCourses() {
  if (!isPublicLearningEnabled()) return [];

  const publications = await prisma.publicCoursePublication.findMany({
    where: {
      status: "PUBLISHED",
      course: { isPublished: true },
    },
    orderBy: [{ featured: "desc" }, { sortOrder: "asc" }, { publishedAt: "desc" }],
    select: {
      accessTier: true,
      featured: true,
      course: {
        select: {
          id: true,
          title: true,
          description: true,
          hskLevel: true,
          thumbnail: true,
          chapters: {
            select: {
              lessons: {
                where: { isPublished: true, publicPublication: { status: "PUBLISHED" } },
                select: { id: true, durationMins: true },
              },
            },
          },
        },
      },
    },
  }).catch(() => []);

  return resolveMediaReferences(publications.map((item) => ({
    id: item.course.id,
    title: item.course.title,
    description: item.course.description,
    hskLevel: item.course.hskLevel,
    thumbnail: item.course.thumbnail,
    accessTier: item.accessTier,
    featured: item.featured,
    lessonCount: item.course.chapters.reduce((sum, chapter) => sum + chapter.lessons.length, 0),
    durationMins: item.course.chapters.reduce(
      (sum, chapter) => sum + chapter.lessons.reduce((lessonSum, lesson) => lessonSum + lesson.durationMins, 0),
      0,
    ),
  })));
}

export async function getPublishedPublicCourse(courseId: string) {
  if (!isPublicLearningEnabled()) return null;

  const publication = await prisma.publicCoursePublication.findFirst({
    where: { courseId, status: "PUBLISHED", course: { isPublished: true } },
    select: {
      accessTier: true,
      course: {
        select: {
          id: true,
          title: true,
          description: true,
          hskLevel: true,
          thumbnail: true,
          chapters: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              title: true,
              lessons: {
                where: { isPublished: true, publicPublication: { status: "PUBLISHED" } },
                orderBy: { sortOrder: "asc" },
                select: {
                  id: true,
                  title: true,
                  titleChinese: true,
                  pinyin: true,
                  durationMins: true,
                  thumbnail: true,
                  publicPublication: { select: { accessTier: true } },
                },
              },
            },
          },
        },
      },
    },
  }).catch(() => null);

  return publication ? resolveMediaReferences({ ...publication.course, accessTier: publication.accessTier }) : null;
}

export async function getPublishedPublicLesson(lessonId: string) {
  if (!isPublicLearningEnabled()) return null;

  const publication = await prisma.publicLessonPublication.findFirst({
    where: {
      lessonId,
      status: "PUBLISHED",
      accessTier: "FREE",
      lesson: {
        isPublished: true,
        chapter: {
          course: { isPublished: true, publicPublication: { status: "PUBLISHED", accessTier: "FREE" } },
        },
      },
    },
    select: {
      accessTier: true,
      lesson: {
        select: {
          id: true,
          title: true,
          titleChinese: true,
          pinyin: true,
          durationMins: true,
          thumbnail: true,
          content: true,
          chapter: { select: { id: true, title: true, course: { select: { id: true, title: true, hskLevel: true } } } },
          vocabularies: {
            orderBy: { sortOrder: "asc" },
            select: {
              vocabulary: {
                select: {
                  id: true,
                  hanzi: true,
                  pinyin: true,
                  hanViet: true,
                  meaningVi: true,
                  exampleSentence: true,
                  examplePinyin: true,
                  exampleVi: true,
                  audioUrl: true,
                  imageUrls: true,
                  contentType: true,
                  wordType: true,
                },
              },
            },
          },
        },
      },
    },
  }).catch(() => null);

  if (!publication) return null;
  return resolveMediaReferences({
    ...publication.lesson,
    accessTier: publication.accessTier,
    vocabularies: publication.lesson.vocabularies.map((item) => item.vocabulary),
  });
}

export async function listCoursePublicationAdminRows() {
  const courses = await prisma.course.findMany({
    orderBy: [{ hskLevel: "asc" }, { sortOrder: "asc" }],
    select: {
      id: true,
      title: true,
      hskLevel: true,
      isPublished: true,
      publicPublication: {
        select: { status: true, accessTier: true, featured: true, sortOrder: true, publishedAt: true },
      },
      _count: { select: { chapters: true } },
    },
  });
  return courses;
}
