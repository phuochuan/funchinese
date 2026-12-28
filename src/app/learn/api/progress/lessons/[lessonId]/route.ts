import { NextResponse } from "next/server";
import { getLearnerIdentity } from "@/lib/public-learning/auth";
import { isPublicLessonPublished } from "@/lib/public-learning/access";
import { prisma } from "@/lib/prisma";
import { isSameOriginMutation } from "@/lib/public-learning/request";
import { recordLearnerActivity } from "@/lib/public-learning/activity";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ lessonId: string }> },
) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const learner = await getLearnerIdentity();
  if (!learner) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { lessonId } = await params;
  if (!await isPublicLessonPublished(lessonId)) {
    return NextResponse.json({ error: "Không tìm thấy bài học" }, { status: 404 });
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.learnerLessonProgress.findUnique({
      where: { learnerId_lessonId: { learnerId: learner.id, lessonId } },
      select: { completed: true },
    });
    const firstCompletion = !existing?.completed;
    const progress = await tx.learnerLessonProgress.upsert({
      where: { learnerId_lessonId: { learnerId: learner.id, lessonId } },
      create: { learnerId: learner.id, lessonId, completed: true, completedAt: new Date() },
      update: { completed: true, completedAt: existing?.completed ? undefined : new Date(), lastViewedAt: new Date() },
      select: { completed: true, completedAt: true },
    });
    if (firstCompletion) {
      await recordLearnerActivity(tx, learner.id, { xp: 10, lessonsViewed: 1 });
    }
    return { progress, xpEarned: firstCompletion ? 10 : 0 };
  });

  return NextResponse.json(result);
}
