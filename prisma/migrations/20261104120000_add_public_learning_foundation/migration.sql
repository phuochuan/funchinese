-- Public learning is an additive consumer application boundary. It shares the
-- existing learning catalog but deliberately does not reuse legacy users or
-- progress tables. Apply only after the rollout checklist in
-- docs/features/public-learning.md has been reviewed.

CREATE TYPE "LearnerAccountStatus" AS ENUM ('ACTIVE', 'DISABLED', 'DELETED');
CREATE TYPE "PublicAdminRole" AS ENUM ('SUPER_ADMIN', 'CONTENT_EDITOR', 'SUPPORT', 'ANALYST');
CREATE TYPE "PublicContentStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "PublicAccessTier" AS ENUM ('FREE', 'PREMIUM');
CREATE TYPE "LearnerQuizStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED', 'EXPIRED');

CREATE TABLE "learners" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "status" "LearnerAccountStatus" NOT NULL DEFAULT 'ACTIVE',
  "emailVerifiedAt" TIMESTAMP(3),
  "hskLevel" "HskLevel",
  "dailyGoalMins" INTEGER NOT NULL DEFAULT 10,
  "xp" INTEGER NOT NULL DEFAULT 0,
  "streakDays" INTEGER NOT NULL DEFAULT 0,
  "maxStreak" INTEGER NOT NULL DEFAULT 0,
  "lastStudyDate" DATE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "learners_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "learner_sessions" (
  "id" TEXT NOT NULL,
  "learnerId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "learner_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "learner_email_verification_tokens" (
  "id" TEXT NOT NULL,
  "learnerId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "learner_email_verification_tokens_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "learner_password_reset_tokens" (
  "id" TEXT NOT NULL,
  "learnerId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "learner_password_reset_tokens_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "public_admin_memberships" (
  "id" TEXT NOT NULL,
  "learnerId" TEXT NOT NULL,
  "role" "PublicAdminRole" NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "public_admin_memberships_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "public_course_publications" (
  "id" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "status" "PublicContentStatus" NOT NULL DEFAULT 'DRAFT',
  "accessTier" "PublicAccessTier" NOT NULL DEFAULT 'FREE',
  "featured" BOOLEAN NOT NULL DEFAULT false,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "public_course_publications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "public_lesson_publications" (
  "id" TEXT NOT NULL,
  "lessonId" TEXT NOT NULL,
  "status" "PublicContentStatus" NOT NULL DEFAULT 'DRAFT',
  "accessTier" "PublicAccessTier" NOT NULL DEFAULT 'FREE',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "public_lesson_publications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "learner_lesson_progress" (
  "id" TEXT NOT NULL,
  "learnerId" TEXT NOT NULL,
  "lessonId" TEXT NOT NULL,
  "completed" BOOLEAN NOT NULL DEFAULT false,
  "completedAt" TIMESTAMP(3),
  "lastViewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "learner_lesson_progress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "learner_vocabulary_progress" (
  "id" TEXT NOT NULL,
  "learnerId" TEXT NOT NULL,
  "vocabularyId" TEXT NOT NULL,
  "timesCorrect" INTEGER NOT NULL DEFAULT 0,
  "timesWrong" INTEGER NOT NULL DEFAULT 0,
  "easeFactor" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
  "interval" INTEGER NOT NULL DEFAULT 1,
  "nextReviewAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "learner_vocabulary_progress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "learner_hanzi_progress" (
  "id" TEXT NOT NULL,
  "learnerId" TEXT NOT NULL,
  "vocabularyId" TEXT NOT NULL,
  "character" TEXT NOT NULL,
  "characterIndex" INTEGER NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "bestMistakes" INTEGER,
  "lastPracticedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "learner_hanzi_progress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "learner_quiz_sessions" (
  "id" TEXT NOT NULL,
  "learnerId" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "status" "LearnerQuizStatus" NOT NULL DEFAULT 'IN_PROGRESS',
  "questions" JSONB NOT NULL,
  "results" JSONB,
  "totalQuestions" INTEGER NOT NULL,
  "correctCount" INTEGER NOT NULL DEFAULT 0,
  "xpEarned" INTEGER NOT NULL DEFAULT 0,
  "expiresAt" TIMESTAMP(3),
  "submittedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "learner_quiz_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "learner_daily_activity" (
  "id" TEXT NOT NULL,
  "learnerId" TEXT NOT NULL,
  "date" DATE NOT NULL,
  "xpEarned" INTEGER NOT NULL DEFAULT 0,
  "wordsReviewed" INTEGER NOT NULL DEFAULT 0,
  "lessonsViewed" INTEGER NOT NULL DEFAULT 0,
  "minutesStudied" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "learner_daily_activity_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "public_audit_logs" (
  "id" TEXT NOT NULL,
  "actorLearnerId" TEXT,
  "action" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT,
  "metadata" JSONB,
  "ipAddress" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "public_audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "learners_email_key" ON "learners"("email");
CREATE INDEX "learners_status_createdAt_idx" ON "learners"("status", "createdAt");
CREATE UNIQUE INDEX "learner_sessions_tokenHash_key" ON "learner_sessions"("tokenHash");
CREATE INDEX "learner_sessions_learnerId_expiresAt_idx" ON "learner_sessions"("learnerId", "expiresAt");
CREATE INDEX "learner_sessions_expiresAt_revokedAt_idx" ON "learner_sessions"("expiresAt", "revokedAt");
CREATE UNIQUE INDEX "learner_email_verification_tokens_tokenHash_key" ON "learner_email_verification_tokens"("tokenHash");
CREATE INDEX "learner_email_verification_tokens_learnerId_expiresAt_idx" ON "learner_email_verification_tokens"("learnerId", "expiresAt");
CREATE UNIQUE INDEX "learner_password_reset_tokens_tokenHash_key" ON "learner_password_reset_tokens"("tokenHash");
CREATE INDEX "learner_password_reset_tokens_learnerId_expiresAt_idx" ON "learner_password_reset_tokens"("learnerId", "expiresAt");
CREATE UNIQUE INDEX "public_admin_memberships_learnerId_key" ON "public_admin_memberships"("learnerId");
CREATE INDEX "public_admin_memberships_role_enabled_idx" ON "public_admin_memberships"("role", "enabled");
CREATE UNIQUE INDEX "public_course_publications_courseId_key" ON "public_course_publications"("courseId");
CREATE INDEX "public_course_publications_status_featured_sortOrder_idx" ON "public_course_publications"("status", "featured", "sortOrder");
CREATE UNIQUE INDEX "public_lesson_publications_lessonId_key" ON "public_lesson_publications"("lessonId");
CREATE INDEX "public_lesson_publications_status_sortOrder_idx" ON "public_lesson_publications"("status", "sortOrder");
CREATE UNIQUE INDEX "learner_lesson_progress_learnerId_lessonId_key" ON "learner_lesson_progress"("learnerId", "lessonId");
CREATE INDEX "learner_lesson_progress_learnerId_completed_lastViewedAt_idx" ON "learner_lesson_progress"("learnerId", "completed", "lastViewedAt");
CREATE UNIQUE INDEX "learner_vocabulary_progress_learnerId_vocabularyId_key" ON "learner_vocabulary_progress"("learnerId", "vocabularyId");
CREATE INDEX "learner_vocabulary_progress_learnerId_nextReviewAt_idx" ON "learner_vocabulary_progress"("learnerId", "nextReviewAt");
CREATE UNIQUE INDEX "learner_hanzi_progress_learnerId_vocabularyId_characterIndex_key" ON "learner_hanzi_progress"("learnerId", "vocabularyId", "characterIndex");
CREATE INDEX "learner_hanzi_progress_learnerId_lastPracticedAt_idx" ON "learner_hanzi_progress"("learnerId", "lastPracticedAt");
CREATE INDEX "learner_quiz_sessions_learnerId_status_createdAt_idx" ON "learner_quiz_sessions"("learnerId", "status", "createdAt");
CREATE UNIQUE INDEX "learner_daily_activity_learnerId_date_key" ON "learner_daily_activity"("learnerId", "date");
CREATE INDEX "public_audit_logs_createdAt_idx" ON "public_audit_logs"("createdAt");
CREATE INDEX "public_audit_logs_actorLearnerId_createdAt_idx" ON "public_audit_logs"("actorLearnerId", "createdAt");
CREATE INDEX "public_audit_logs_entityType_entityId_idx" ON "public_audit_logs"("entityType", "entityId");

ALTER TABLE "learner_sessions" ADD CONSTRAINT "learner_sessions_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "learners"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "learner_email_verification_tokens" ADD CONSTRAINT "learner_email_verification_tokens_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "learners"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "learner_password_reset_tokens" ADD CONSTRAINT "learner_password_reset_tokens_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "learners"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public_admin_memberships" ADD CONSTRAINT "public_admin_memberships_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "learners"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public_course_publications" ADD CONSTRAINT "public_course_publications_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public_lesson_publications" ADD CONSTRAINT "public_lesson_publications_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "learner_lesson_progress" ADD CONSTRAINT "learner_lesson_progress_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "learners"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "learner_lesson_progress" ADD CONSTRAINT "learner_lesson_progress_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "learner_vocabulary_progress" ADD CONSTRAINT "learner_vocabulary_progress_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "learners"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "learner_vocabulary_progress" ADD CONSTRAINT "learner_vocabulary_progress_vocabularyId_fkey" FOREIGN KEY ("vocabularyId") REFERENCES "vocabulary"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "learner_hanzi_progress" ADD CONSTRAINT "learner_hanzi_progress_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "learners"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "learner_hanzi_progress" ADD CONSTRAINT "learner_hanzi_progress_vocabularyId_fkey" FOREIGN KEY ("vocabularyId") REFERENCES "vocabulary"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "learner_quiz_sessions" ADD CONSTRAINT "learner_quiz_sessions_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "learners"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "learner_daily_activity" ADD CONSTRAINT "learner_daily_activity_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "learners"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public_audit_logs" ADD CONSTRAINT "public_audit_logs_actorLearnerId_fkey" FOREIGN KEY ("actorLearnerId") REFERENCES "learners"("id") ON DELETE SET NULL ON UPDATE CASCADE;
