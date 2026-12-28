import "server-only";

import type { Prisma } from "@prisma/client";

function vietnamDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function dateFromKey(key: string) {
  return new Date(`${key}T00:00:00.000Z`);
}

export async function recordLearnerActivity(
  tx: Prisma.TransactionClient,
  learnerId: string,
  activity: { xp?: number; wordsReviewed?: number; lessonsViewed?: number; minutesStudied?: number },
  now = new Date(),
) {
  const learner = await tx.learner.findUniqueOrThrow({
    where: { id: learnerId },
    select: { lastStudyDate: true, streakDays: true, maxStreak: true },
  });
  const todayKey = vietnamDateKey(now);
  const lastKey = learner.lastStudyDate ? vietnamDateKey(learner.lastStudyDate) : null;
  const yesterday = new Date(`${todayKey}T00:00:00.000Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayKey = vietnamDateKey(yesterday);
  const streakDays = lastKey === todayKey
    ? learner.streakDays
    : lastKey === yesterdayKey ? learner.streakDays + 1 : 1;

  await tx.learner.update({
    where: { id: learnerId },
    data: {
      xp: activity.xp ? { increment: activity.xp } : undefined,
      streakDays,
      maxStreak: Math.max(learner.maxStreak, streakDays),
      lastStudyDate: dateFromKey(todayKey),
    },
  });
  await tx.learnerDailyActivity.upsert({
    where: { learnerId_date: { learnerId, date: dateFromKey(todayKey) } },
    create: {
      learnerId,
      date: dateFromKey(todayKey),
      xpEarned: activity.xp ?? 0,
      wordsReviewed: activity.wordsReviewed ?? 0,
      lessonsViewed: activity.lessonsViewed ?? 0,
      minutesStudied: activity.minutesStudied ?? 0,
    },
    update: {
      xpEarned: activity.xp ? { increment: activity.xp } : undefined,
      wordsReviewed: activity.wordsReviewed ? { increment: activity.wordsReviewed } : undefined,
      lessonsViewed: activity.lessonsViewed ? { increment: activity.lessonsViewed } : undefined,
      minutesStudied: activity.minutesStudied ? { increment: activity.minutesStudied } : undefined,
    },
  });
}
