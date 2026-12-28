# Translation & Writing Practice

Student page: `/home/student/translation`, menu **Luyện dịch & viết**.

## Learning flow

- Choose Việt → Trung or Trung → Việt. The server resolves the highest HSK level from active class memberships with a primary course; the client cannot override it.
- Generate three short sentences (Part 1), one contextual paragraph (Part 2), and one event-based writing prompt (Part 3).
- Curriculum comes from published lessons opened by teachers in the student's classes, including previous lower-level classes. Vocabulary, phrases, sentences and grammar are loaded from existing lesson/vocabulary data and capped at the highest active class level. A student without an active HSK class or taught learning items receives an actionable error.
- Imported items often contain phrases or whole sentences even when tagged `WORD`. Chinese `Intl.Segmenter` word segmentation extracts the unique taught word pool from `WORD`, `PHRASE` and `SENTENCE` items, ignoring punctuation. This allows words taught inside phrases without granting arbitrary individual characters. Segmentation is a practical lexical approximation, not a curated dictionary or mastery score. The old 100-lesson/250-item query caps no longer apply. “Learned” means taught in an opened class lesson, not SM-2 mastery. The provider receives the compact pool, its count and at most six grammar blocks from bounded lesson context. Suggested lengths depend on unique word count: below 50 words, short sentences up to 12 Han characters and 3-sentence paragraphs; below 150, 20 characters/3 sentences; below 400, 30 characters/4 sentences; otherwise 45 characters/5 sentences. Lengths are generation guidance.
- Before saving, the server checks the Chinese side of every translation and the writing reference using whole-word composition (dynamic programming, not individual character coverage). The writing prompt must be entirely Vietnamese; any Han characters are rejected. Grammar/examples/event context never expand the whitelist. This checks lexical composition, not semantic word boundaries or grammar. Generation has a maximum of three AI calls. Only rejected slots are requested again; accepted sentences, paragraph or writing are retained by the server and cannot be overwritten on repair. Retries receive specific unknown words, exact normalized repetitions (including older history), missing topic anchors and only the rejected items. Usage is aggregated. Exhausted repairs return 422 without saving a playable session.
- The sourced event stays in the Vietnamese writing context. Students reflect on a related idea using learned words; they need not translate the background or introduce untaught historical names/terms. Evaluation follows this narrower prompt.
- Part 3 always asks for **one Chinese paragraph about a specified event**, even when translating Trung → Việt. It can be skipped.
- Event dates use `Asia/Ho_Chi_Minh`. Wikipedia's On This Day `all` feed supplies both historical events and birthdays on the same month/day. Selection focuses on academic, philosophical, literary and scientific milestones, or birthdays of philosophers/sages with evidence of notable influence. Source descriptions and article extracts provide context; historical significance and intellectual relevance outrank short descriptions. General transport, sports and entertainment events are not a fallback. The Vietnamese context identifies the event year or birth year and briefly explains the sourced contribution. The writing task asks students to reflect on learning, knowledge, literature or a related humane idea using their taught word pool, without requiring them to introduce the event in Chinese. It does not invent quotations or demand advanced philosophical analysis. The source link remains available. If the source fails or no suitable topic exists, generation returns a retryable error rather than inventing an event or switching to an unrelated topic.
- Drafts save on blur and through **Lưu nháp**. History allows students to resume or review a session after a reload.

## Topic bank and generation control

`src/lib/translation/topics.ts` defines 28 translation topics and eight writing angles, combined with eight communicative intents. These are positive briefs, not canned sample questions. Eligibility requires a topic's anchors to exist in the student's word pool. The server chooses less-used topics, weights recent usage more heavily, avoids assigning the same available translation topic twice in one exercise, and varies intents using the request seed. Very small word pools fall back to a simple communicative brief without adding untaught anchors.

Each slot (`s1`, `s2`, `s3`, `p1`, `w1`) gets a topic, intent and required taught words (up to two for a paragraph). The server checks those words on the Chinese side. This is a lexical anchor check, not a semantic classifier. A repeated slot gets another context on repair. Writing angles remain tied to the sourced historical event and do not replace it with an unrelated topic.

`generationPlan` and `generationPlans` are stored in session JSON. The async job reserves each attempted plan before calling AI; completed and failed attempts both contribute to topic rotation, across translation directions. Existing exercises without this metadata still participate in text duplicate checks. No schema migration or new service is required.

## Evaluation and scores

Generation and evaluation both use `gpt-6-luna`, the OpenAI Responses API and strict structured JSON, with Zod validation. Generation uses `reasoning.effort: low` to help satisfy the word and non-repetition constraints; evaluation retains `none`. Each generation attempt is bounded to 45 seconds (up to 135 seconds for three attempts) within the three-minute job lease. `OPENAI_KEY` or `OPENAI_API_KEY` reuses existing server configuration. No new environment variable is needed.

Each submitted answer receives six 0–10 criteria: meaning/topic accuracy, vocabulary, grammar, word order, naturalness and completion. Its score is the arithmetic mean of these criteria converted to 100 points. AI accepts equivalent correct expressions instead of requiring exact sample matches. Feedback includes a reference answer, correct Chinese, tone-marked Pinyin, specific errors and Vietnamese improvement suggestions.

- Part 1 score: mean of its three sentence scores.
- Part 2 score: paragraph score.
- Translation score: mean of Part 1 and Part 2.
- Part 3 score: separate writing score, or `null` when skipped. It never changes the translation score.

The server checks that every submitted question has exactly one evaluation. Reference answers and Pinyin are withheld until evaluation completes. The last five completed sessions supply at most twenty error corrections for future exercise generation.

Generated exercises must not repeat questions within a session or across the student's saved sessions, including drafts and opposite translation directions. To avoid encouraging example copying, the generator receives topic briefs rather than full past exercises. Its forbidden list contains up to 300 normalized Chinese texts (at most 150 characters each, within 12,000 characters) and up to twenty recent writing prompts. Accepted sentences from the current exercise also enter this forbidden list during repair. The server still scans all saved exercises in batches of 200 and checks all normalized source/reference sentences, paragraph sentences and writing prompts, ignoring case, punctuation and spacing, regardless of the prompt budget. This also detects a previous Chinese answer reused as the source in the opposite direction. Duplicate slots are repaired up to twice without regenerating accepted parts. If still invalid, no playable session is saved. Semantic paraphrases are discouraged by topic rotation; deterministic text checks do not detect arbitrary semantic equivalence.

## Persistence and concurrency

Reuses `PracticeSession` without a schema migration. `questions` is an object tagged `kind: translation-v1`, distinct from quiz question arrays. Statuses are namespaced `translation_ready`, `translation_grading`, `translation_done`; existing quiz flows do not match them.

The student UI uses asynchronous generation and grading (`?async=1`). POST returns 202 promptly and Next.js `after` continues processing in the running Node server. Generation first persists a `translation-job-v1` placeholder (`translation_generating`), then atomically converts the same row into the playable session. Failures are saved as `translation_generation_failed` with a safe error message. Both job statuses are excluded from playable history, grading, and duplicate fingerprints. Repeated creation requests reuse a pending job. The overview includes the pending job so reloading the page resumes waiting. Jobs expire after three minutes; late workers cannot overwrite expired rows. Server interruption is surfaced as a retryable error after lease expiry; work is not automatically replayed after a process restart.

An animated waiting card shows elapsed time for both generation and grading and respects reduced motion. The browser polls the owned job/session every three seconds, backs off on network errors, stops on completion/failure or unmount, and pauses after four network failures or 210 seconds with a manual check button. Poll requests time out after 20 seconds. A page reload also resumes a session that is still grading. Grading errors preserve the draft and return `processingError` so the UI offers resubmission instead of waiting indefinitely.

`questions` stores direction, level/class snapshot, Vietnamese practice date, sourced event, exercise and generation token usage. Before completion, `results` stores `{ submission }`; after completion it stores answers, item feedback/errors, part scores, translation score and evaluation usage. `score` contains the rounded translation score for existing numeric storage. History reads the precise score from results. `durationSelected` is zero because exercises are untimed; `expiresAt` serves only as a grading lease, not a deadline.

An atomic status transition claims a two-minute grading lease. Duplicate submissions do not trigger another evaluation; completed submissions return the saved result. An interrupted/expired lease can be recovered, and a stale worker cannot overwrite a newer lease. Provider failures preserve the submitted draft and restore the ready state. Every provider response logs operation, model, token counts and duration without student text; successful usage is also persisted.

Generation is limited to one new request per student per two minutes per app process, and twenty saved exercises/async generation attempts in a rolling 24 hours (failed async attempts count). Failed async jobs release the short cooldown so a student can retry; pending jobs are reused instead of charged again. No XP reward or vocabulary-memory mutation is introduced.

## API and modules

All endpoints require an enabled student account, check session ownership and return private uncached responses.

| Method | Endpoint | Behavior |
| --- | --- | --- |
| GET | `/api/student/translation?page=1` | Class profile and paginated history (20 items) |
| POST | `/api/student/translation` | Generate from `{ direction: "vi-zh" \| "zh-vi" }` |
| POST | `/api/student/translation?async=1` | Return 202 with owned generation job; continue after response |
| GET | `/api/student/translation/jobs/[jobId]` | Owned job status, safe failure message, or completed public session |
| GET | `/api/student/translation/[sessionId]` | Resume/review owned exercise |
| PATCH | `/api/student/translation/[sessionId]` | Save `{ answers: { s1, s2, s3, p1, w1 }, skipWriting }` |
| POST | `/api/student/translation/[sessionId]` | Evaluate the same answer payload |
| POST | `/api/student/translation/[sessionId]?async=1` | Return 202 with grading state; continue after response |

Request bodies are bounded to 48 KB, individual sentence answers to 1,000 characters and paragraphs to 4,000 characters. All translation answers are required; writing is required unless explicitly skipped. Curriculum input and recent errors are bounded before AI calls.

Implementation lives in `src/lib/translation/`: contracts/scoring, curriculum context, daily event source, provider, generation, evaluation, history, service orchestration and HTTP validation/auth.

## Verification

`npm run test:translation` runs isolated route-level regressions with in-memory persistence and mocked providers. It covers auth/disabled accounts, ownership, highest class/curriculum, Vietnamese midnight, sourced events, hidden answers, drafts, provider retries, duplicate and expired grading leases, optional writing scores, personalization, response completeness, usage and input validation. Topic regressions run 100 successive plan selections, check anchors never introduce untaught words, verify paragraph-only/writing-only repairs retain accepted parts, and verify failed topic reservations enter rotation without entering playable history. Async checks cover immediate 202 responses, pending-job reuse, owned polling, interrupted jobs and grading errors preserving drafts. Route fixtures use a deterministic planner; the real planner and anchor checks are tested separately. This command does not touch production accounts or data.

For an explicit live replay, run `node scripts/check-translation-generation.cjs --account thuc.hoang --count 6`. This makes paid AI calls against the account's real curriculum/history but performs no database writes. It alternates directions and accumulates generated questions/plans in memory so later rounds must avoid earlier rounds as well. It asserts vocabulary, topic anchors and all-history duplicate checks for every result. This is separate from the isolated test command.

Run focused ESLint, the project lint command, TypeScript checking and `npm run build`. Existing repository-wide errors outside this feature must be reported separately. Deploy production only when explicitly requested per `docs/DEVELOPMENT_AGENT.md`.
