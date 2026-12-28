# Public Learning

## Status

Implementation complete for the first integrated foundation; **not deployed**. The additive migration
`20261104120000_add_public_learning_foundation` has not been applied to production. The feature flag
must remain closed until the migration, first public admin, publication review, and smoke tests have
all completed.

Public learning runs in the existing Next.js application and deployment. It does not have a second
PM2 process, port, cookie used by V1 Auth.js, or database. Its routes are namespaced under `/learn`.
The earlier standalone `public-learning/` directory is a prototype only and is not a deployment unit.

## Product boundary

The product is a single public Chinese-learning application, not multi-tenant SaaS. It reuses the
existing catalog:

- `Course`, `Chapter`, `Lesson`, and `Vocabulary`;
- approved media already stored in private S3 or the legacy authenticated local fallback;
- the existing flashcard scheduling algorithm and Hanzi Writer data.

Public identities deliberately do not use `users`. Existing teacher admin, global leaderboard,
class access, sessions, and reporting query that table with legacy assumptions. Public learners and
their progress use `Learner*` tables so opening registration cannot change V1 account behavior.

## Routes

Public pages:

```text
/learn
/learn/login
/learn/register
/learn/courses
/learn/courses/:courseId
```

Learner-authenticated pages:

```text
/learn/dashboard
/learn/lessons/:lessonId
/learn/flashcards
```

Public product administration:

```text
/learn/admin
/learn/admin/publications
/learn/admin/publications/:courseId
```

The public admin is unrelated to legacy `/admin`. Access requires an enabled
`PublicAdminMembership`; a V1 `teacher` role grants no public-admin permission.

## Authentication

Public learning uses its own opaque session:

- the browser receives a random 256-bit `funchinese.learner.session` cookie;
- only its SHA-256 digest is stored in `learner_sessions`;
- the cookie is HttpOnly, SameSite=Lax, Secure in production, and scoped to `/learn`;
- sessions expire after 30 days and can be revoked independently of V1 Auth.js;
- mutation routes validate same-origin browser requests;
- registration and login have initial per-process throttling.

The in-memory throttle is acceptable for the current one-instance topology. Moving it to a shared
store is a deployment gate before horizontal web scaling.

## Publication boundary

Legacy `isPublished` is not sufficient to expose content. A course is public only when both are true:

```text
Course.isPublished = true
PublicCoursePublication.status = PUBLISHED
```

A lesson additionally requires:

```text
Lesson.isPublished = true
PublicLessonPublication.status = PUBLISHED
its parent course is publicly published
```

Missing publication tables, a closed feature flag, missing rows, drafts, and archived rows all fail
closed. `PREMIUM` content is visible as catalog metadata but lesson access remains closed until a
reviewed subscription/entitlement implementation exists. Only `FREE` lesson content enters learner
progress, flashcards, audio, or Hanzi APIs.

Public browser requests never generate paid TTS. Audio absent from the curated catalog returns 404
and must be prepared through the existing content workflow.

## Data model

The additive migration creates:

- `learners`, sessions, email-verification tokens, and password-reset tokens;
- public admin membership and audit logs;
- course and lesson publication rows;
- learner lesson, vocabulary, Hanzi, quiz, and daily-activity progress.

No existing table or column is dropped, renamed, or made non-null. Relations added to the Prisma
schema do not modify existing tables.

## Safe rollout

1. Keep `PUBLIC_LEARNING_ENABLED=false`.
2. Back up production and verify the backup.
3. Rehearse `20261104120000_add_public_learning_foundation` on a recent disposable clone.
4. Run V1 login, teacher admin, courses, flashcards, quiz, and exam smoke tests on the clone.
5. Apply the additive migration using migration credentials.
6. Build the same FunChinese application artifact; do not create a second PM2 app. The flag must be
   set for the build as well as runtime because public catalog pages can be prerendered.
7. Temporarily set `PUBLIC_LEARNING_ENABLED=true` only in a non-public test release on port 9991–9999.
8. Register the first learner through `/learn/register`.
9. Grant the first admin explicitly:

```bash
npx ts-node --compiler-options '{"module":"CommonJS"}' \
  scripts/public-learning/grant-admin.ts \
  --email=<explicit-email> \
  --role=SUPER_ADMIN
```

10. Publish one V1-published course and selected lessons from `/learn/admin/publications`.
11. Test registration, login, catalog, lesson completion, flashcards, audio, Hanzi, admin denial, and logout.
12. Review audit entries, logs, and catalog data before enabling the flag on the production process.

## Rollback

Set `PUBLIC_LEARNING_ENABLED=false` and restart only the already shared FunChinese application when
the owner authorizes a deployment change. Keep additive tables for diagnosis. Do not drop the public
tables as a normal rollback, and do not restore the shared database unless both V1 and public learner
activity have been explicitly reconciled.

## Current limitations before public launch

- Email verification and password-reset delivery have schema support but no email workflow yet.
- Premium content has no subscription entitlement and therefore remains inaccessible.
- Public vocabulary quiz is implemented for free published content; richer AI question types and
  quiz history/review pages remain future slices.
- Public Hanzi practice renders and authenticates its data access; persistence of per-character
  results is the next learning slice.
- Rate limiting is process-local while production has one web instance.
- No production migration, admin grant, content publication, or deployment has been performed.
