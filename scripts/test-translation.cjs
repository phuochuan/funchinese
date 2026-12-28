/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS loader hook isolates server modules for route tests. */
// Route-level regression checks with an isolated in-memory DB and provider.
// No real database, account or paid AI request is used.
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");
require("ts-node").register({ transpileOnly: true, compilerOptions: { module: "CommonJS", moduleResolution: "Node" } });

let currentUser = "student-a";
let role = "student";
let enabled = true;
let failEvaluation = false;
let evaluationCalls = 0;
let generationInput;
let eventUnavailable = false;
const generationQueue = [];
const backgroundWork = [];
const rows = [];
let actualTopics;
const taughtWords = ["家", "我", "回", "学", "中文", "她", "喝", "茶", "的", "朋友", "喜欢", "看", "书", "我们", "去", "图书馆", "博物馆", "他", "吃", "饭", "买", "衣服", "你", "想", "水", "吗", "妈妈", "在", "做饭", "爸爸", "工作"];
const matches = (row, where) => Object.entries(where || {}).every(([key, expected]) => {
  if (expected && !(expected instanceof Date) && typeof expected === "object") {
    if (expected.in) return expected.in.includes(row[key]);
    if (expected.startsWith) return row[key].startsWith(expected.startsWith);
    if (expected.gte) return row[key] >= expected.gte;
  }
  return expected instanceof Date ? row[key]?.getTime() === expected.getTime() : row[key] === expected;
});
const db = {
  user: { findUnique: async () => currentUser ? { id: currentUser, role, enabled } : null },
  classMember: { findMany: async () => [
    { class: { id: "c1", name: "Lớp HSK 1", course: { hskLevel: "HSK1" } } },
    { class: { id: "c2", name: "Lớp HSK 2", course: { hskLevel: "HSK2" } } },
  ] },
  lesson: { findMany: async ({ where }) => {
    assert.deepEqual(where.chapter.course.hskLevel.in, ["HSK1", "HSK2"]);
    assert.equal(where.classLessons.some.class.members.some.userId, currentUser);
    assert.deepEqual(where.classLessons.some.completedAt, { not: null });
    return [{ id: "l1", title: "Gia đình", content: [{ type: "GRAMMAR", text: "是" }], chapter: { course: { hskLevel: "HSK1" } } }];
  } },
  vocabulary: { findMany: async ({ take }) => {
    assert.equal(take, undefined, "Do not truncate the student's taught word pool");
    return taughtWords.map((hanzi) => ({ hanzi, pinyin: "", meaningVi: "từ đã học", contentType: "WORD", hskLevel: "HSK1" }));
  } },
  practiceSession: {
    count: async ({ where }) => rows.filter((row) => matches(row, where)).length,
    findFirst: async ({ where }) => rows.find((row) => matches(row, where)) || null,
    findMany: async ({ where, skip = 0, take, cursor }) => {
      const found = rows.filter((row) => matches(row, where)).slice().reverse();
      const start = cursor ? found.findIndex((row) => row.id === cursor.id) + skip : skip;
      return found.slice(start, start + take);
    },
    create: async ({ data }) => {
      const row = { id: `practice-${rows.length + 1}`, createdAt: new Date(), results: null, score: null, ...data };
      rows.push(row); return row;
    },
    updateMany: async ({ where, data }) => {
      const found = rows.filter((row) => matches(row, where));
      found.forEach((row) => Object.assign(row, data)); return { count: found.length };
    },
  },
};
const originalLoad = Module._load;
Module._load = function (name, parent, isMain) {
  if (name === "server-only") return {};
  if (name === "next/server") return { ...originalLoad.call(this, name, parent, isMain), after: (work) => backgroundWork.push(work) };
  if (name === "@/lib/prisma") return { prisma: db };
  if (name === "@/auth") return { auth: async () => currentUser ? { user: { id: currentUser, role } } : null };
  if (name.startsWith("@/")) name = path.join(__dirname, "../src", name.slice(2));
  if (name.endsWith("/translation/topics.ts") || (name === "./topics" && parent?.filename.includes("/translation/"))) {
    actualTopics = originalLoad.call(this, name, parent, isMain);
    // Stable planner for the existing route fixtures. Real selection and anchor
    // enforcement have separate tests below, independent of provider fixtures.
    return { ...actualTopics, createGenerationPlan: (...args) => {
      const plan = actualTopics.createGenerationPlan(...args);
      for (const slot of actualTopics.exerciseSlots) plan.slots[slot].requiredWords = [];
      return plan;
    } };
  }
  return originalLoad.call(this, name, parent, isMain);
};

const generated = {
  sentences: [
    { source: "Tôi về nhà.", reference: "我回家。", pinyin: "Wǒ huí jiā." },
    { source: "Tôi học tiếng Trung.", reference: "我学中文。", pinyin: "Wǒ xué Zhōngwén." },
    { source: "Cô ấy uống trà.", reference: "她喝茶。", pinyin: "Tā hē chá." },
  ],
  paragraph: { source: "Bạn tôi thích đọc sách. Chúng tôi đi thư viện.", reference: "我的朋友喜欢看书。我们去图书馆。", pinyin: "Wǒ de péngyou xǐhuān kàn shū. Wǒmen qù túshūguǎn." },
  writing: { prompt: "Viết một đoạn tiếng Trung về sự kiện mở cửa bảo tàng.", reference: "我喜欢博物馆。", pinyin: "Wǒ xǐhuān bówùguǎn." },
};
global.fetch = async (url, options) => {
  if (String(url).includes("wikipedia.org/api/")) {
    if (eventUnavailable) return new Response("unavailable", { status: 503 });
    return Response.json({ events: [
      { year: 2000, text: "An attack kills many people.", pages: [{ content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Attack" } } }] },
      { year: 1896, text: "A railway opens to visitors.", pages: [{ content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Railway" } } }] },
      { year: 1990, text: "A scientist presents a foundational theory of physics.", pages: [{
        description: "Major scientific breakthrough", extract: "A fundamental and influential contribution to science.",
        content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Physics" } },
      }] },
    ] });
  }
  assert.equal(url, "https://api.openai.com/v1/responses");
  const request = JSON.parse(options.body);
  assert.equal(request.model, "gpt-6-luna");
  assert.equal(request.store, false);
  assert.equal(request.reasoning.effort, request.text.format.name === "translation_generation" ? "low" : "none");
  assert.equal(request.text.format.strict, true);
  const input = JSON.parse(request.input);
  const operation = request.text.format.name;
  let data = generated;
  if (operation === "translation_generation") {
    generationInput = input;
    data = generationQueue.shift() || generated;
    if (input.direction === "zh-vi") data = { ...data,
      sentences: data.sentences.map((item) => ({ ...item, source: item.reference, reference: item.source })),
      paragraph: { ...data.paragraph, source: data.paragraph.reference, reference: data.paragraph.source },
    };
    if (!request.text.format.schema.properties.sentences) {
      const slots = { s1: data.sentences[0], s2: data.sentences[1], s3: data.sentences[2], p1: data.paragraph, w1: data.writing };
      data = Object.fromEntries(Object.keys(request.text.format.schema.properties).map((slot) => [slot, slots[slot]]));
    }
  }
  else {
    evaluationCalls++;
    if (failEvaluation) return new Response("unavailable", { status: 503 });
    assert.deepEqual(Object.keys(input.answers), input.questions.map((question) => question.id));
    data = { items: input.questions.map((question) => ({
      questionId: question.id,
      criteria: Object.fromEntries(["meaning", "vocabulary", "grammar", "wordOrder", "naturalness", "completion"].map((key) => [key, question.id === "w1" ? 2 : 8])),
      reference: "我回家。", chinese: "我回家。", pinyin: "Wǒ huí jiā.", feedback: "Đúng ý.",
      errors: [{ category: "grammar", original: "我家回", correction: "我回家", explanation: "Đặt động từ trước tân ngữ." }],
      suggestions: ["Luyện trật tự từ."],
    })) };
  }
  return Response.json({ status: "completed", model: "gpt-6-luna", usage: { input_tokens: 100, output_tokens: 200, total_tokens: 300 },
    output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(data) }] }] });
};
process.env.OPENAI_KEY = "translation-test-key";
const overviewRoute = require("../src/app/api/student/translation/route.ts");
const sessionRoute = require("../src/app/api/student/translation/[sessionId]/route.ts");
const jobRoute = require("../src/app/api/student/translation/jobs/[jobId]/route.ts");
const contracts = require("../src/lib/translation/contracts.ts");
const { vietnamDate, getDailyEvent, selectDailyEvent } = require("../src/lib/translation/daily-event.ts");
const { exerciseFingerprints, hasRepeatedExercise, repeatedTexts, repetitionIssues } = require("../src/lib/translation/duplicates.ts");
const { learnedWords, vocabularyIssues, practiceSize } = require("../src/lib/translation/vocabulary.ts");
const request = (method, body, query = "") => new Request(`http://localhost/api/student/translation${query}`, {
  method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
});
const context = (id) => ({ params: Promise.resolve({ sessionId: id }) });
const read = async (response, status = 200) => { assert.equal(response.status, status, await response.clone().text()); return response.json(); };

async function main() {
  const knownTopics = ["书", "茶", "朋友", "工作", "学校"];
  const topicHistory = [];
  const covered = new Set();
  const initialPlan = actualTopics.createGenerationPlan(knownTopics, "repeatable-seed");
  assert.deepEqual(initialPlan, actualTopics.createGenerationPlan(knownTopics, "repeatable-seed"));
  for (let index = 0; index < 100; index++) {
    const plan = actualTopics.createGenerationPlan(knownTopics, `request-${index}`, topicHistory);
    const translationIds = ["s1", "s2", "s3", "p1"].map((slot) => plan.slots[slot].topicId);
    assert.equal(new Set(translationIds).size, 4, "Use different available contexts within an exercise");
    for (const brief of Object.values(plan.slots)) {
      covered.add(brief.topicId);
      assert.ok(brief.requiredWords.every((word) => knownTopics.includes(word)), "Topic anchors cannot add untaught words");
    }
    topicHistory.unshift(plan);
  }
  assert.ok(covered.size >= 8, "Rotate topics and writing angles across growing history");
  assert.equal(actualTopics.readGenerationPlan({ version: 1, seed: "broken", slots: {} }), null);
  const tinyPlan = actualTopics.createGenerationPlan(["学生"], "tiny");
  assert.ok(Object.values(tinyPlan.slots).every((brief) => brief.requiredWords.length === 0));
  const enforcedPlan = structuredClone(initialPlan);
  for (const brief of Object.values(enforcedPlan.slots)) brief.requiredWords = [];
  enforcedPlan.slots.s1.requiredWords = ["茶"];
  assert.deepEqual(actualTopics.topicIssues(generated, "vi-zh", enforcedPlan), [{ field: "s1", missingWords: ["茶"] }]);
  assert.deepEqual(learnedWords([
    { hanzi: "学生", contentType: "WORD" }, { hanzi: "学生", contentType: "WORD" },
    { hanzi: "生", contentType: "GRAMMAR" },
  ]), ["学生"]);
  const phraseWords = learnedWords([{ hanzi: "我们来学校学习汉语。", contentType: "WORD" }]);
  assert.ok(phraseWords.includes("我们") && phraseWords.includes("学习"), "Imported phrases must teach their actual words");
  assert.equal(phraseWords.includes("习"), false, "Do not grant arbitrary individual characters");
  assert.ok(learnedWords([{ hanzi: "我在学习汉语呢。", contentType: "SENTENCE" }]).includes("学习"));
  assert.deepEqual(vocabularyIssues(generated, "vi-zh", taughtWords), []);
  const zhSource = structuredClone(generated);
  zhSource.sentences = zhSource.sentences.map((item) => ({ ...item, source: item.reference, reference: item.source }));
  zhSource.paragraph = { ...zhSource.paragraph, source: zhSource.paragraph.reference, reference: zhSource.paragraph.source };
  assert.deepEqual(vocabularyIssues(zhSource, "zh-vi", taughtWords), []);
  zhSource.paragraph.source += "量子物理。";
  assert.equal(vocabularyIssues(zhSource, "zh-vi", taughtWords)[0].field, "p1");
  assert.equal(practiceSize(20).writingSentences, 3);
  assert.equal(practiceSize(500).writingSentences, 5);
  const unknown = structuredClone(generated);
  unknown.sentences[0].reference = "我研究量子物理。";
  assert.equal(vocabularyIssues(unknown, "vi-zh", taughtWords)[0].field, "s1");
  assert.ok(vocabularyIssues(unknown, "vi-zh", taughtWords)[0].unknownWords.includes("研究"));
  unknown.sentences[0].reference = "生。";
  assert.ok(vocabularyIssues(unknown, "vi-zh", ["学生"]).length, "Known characters alone do not authorize a word");
  unknown.sentences[0].reference = "我回家。";
  unknown.writing.reference = "我研究。";
  assert.equal(vocabularyIssues(unknown, "vi-zh", taughtWords)[0].field, "w1");
  unknown.writing.reference = generated.writing.reference;
  unknown.writing.prompt += "孔子";
  assert.equal(vocabularyIssues(unknown, "vi-zh", taughtWords)[0].field, "writing.prompt");
  assert.equal(vietnamDate(new Date("2026-12-14T17:30:00Z")), "2026-12-15");
  assert.equal(vietnamDate(new Date("2026-12-14T16:59:00Z")), "2026-12-14");
  const philosopher = { year: 1700, text: "A notable philosopher and author", pages: [{
    description: "Influential philosopher", extract: "A leading thinker with a major contribution to philosophy.",
    content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Philosopher" } },
  }] };
  assert.equal(selectDailyEvent({ births: [philosopher] }, "2026-12-14").kind, "birth");
  assert.throws(() => selectDailyEvent({ births: [{ ...philosopher, text: "A geneticist and academic", pages: [{
    ...philosopher.pages[0], description: "Nobel Prize-winning geneticist", extract: "A member of the American Philosophical Society.",
  }] }] }, "2026-12-14"), "Incidental philosophical society membership is not a philosopher's role");
  assert.throws(() => selectDailyEvent({ events: [{ ...philosopher, text: "A school shooting kills many students." }] }, "2026-12-14"));
  currentUser = null;
  await read(await overviewRoute.GET(request("GET")), 401);
  currentUser = "student-a"; role = "teacher";
  await read(await overviewRoute.GET(request("GET")), 403);
  role = "student"; enabled = false;
  await read(await overviewRoute.GET(request("GET")), 403);
  enabled = true;
  await read(await overviewRoute.POST(request("POST", { direction: "wrong" })), 400);
  const created = await read(await overviewRoute.POST(request("POST", { direction: "vi-zh" })));
  assert.equal(created.level, "HSK2");
  assert.equal(created.className, "Lớp HSK 2");
  assert.equal(created.questions.length, 5);
  assert.equal(created.event.year, 1990);
  assert.equal(created.event.kind, "event");
  assert.equal(JSON.stringify(created).includes("Wǒ"), false, "Reference/pinyin must remain hidden");
  assert.equal(created.result, null);
  assert.ok(generationInput.tasks.p1.topicId);
  const expectedWords = learnedWords(taughtWords.map((hanzi) => ({ hanzi, contentType: "WORD" })));
  assert.equal(generationInput.learnedWordCount, expectedWords.length);
  assert.deepEqual(generationInput.allowedWords, expectedWords);
  await read(await overviewRoute.POST(request("POST", { direction: "vi-zh" })), 429);
  currentUser = "student-b";
  await read(await sessionRoute.GET(request("GET"), context(created.id)), 404);
  await read(await sessionRoute.PATCH(request("PATCH", contracts.emptySubmission()), context(created.id)), 404);
  const submission = { answers: { s1: "我家回", s2: "我回家", s3: "我回家", p1: "我回家。", w1: "" }, skipWriting: true };
  await read(await sessionRoute.POST(request("POST", submission), context(created.id)), 404);
  currentUser = "student-a";
  await read(await sessionRoute.POST(request("POST", { ...submission, skipWriting: false }), context(created.id)), 400);
  await read(await sessionRoute.POST(request("POST", { ...submission, answers: { ...submission.answers, s1: "" } }), context(created.id)), 400);
  await read(await sessionRoute.PATCH(request("PATCH", submission), context(created.id)));
  const draft = await read(await sessionRoute.GET(request("GET"), context(created.id)));
  assert.deepEqual(draft.draft, submission);
  failEvaluation = true;
  await read(await sessionRoute.POST(request("POST", submission), context(created.id)), 503);
  assert.equal(rows[0].status, "translation_ready");
  assert.deepEqual(rows[0].results.submission, submission);
  failEvaluation = false;
  rows[0].status = "translation_grading";
  rows[0].expiresAt = new Date(Date.now() + 120000);
  await read(await sessionRoute.POST(request("POST", submission), context(created.id)), 409);
  rows[0].expiresAt = new Date(Date.now() - 1000);
  const completed = await read(await sessionRoute.POST(request("POST", submission), context(created.id)));
  assert.equal(completed.result.translationScore, 80);
  assert.equal(completed.result.partScores.writing, null);
  assert.equal(completed.result.items.length, 4);
  assert.equal(completed.result.evaluationUsage.totalTokens, 300);
  assert.equal(rows[0].questions.generationUsage.totalTokens, 300);
  const calls = evaluationCalls;
  await read(await sessionRoute.POST(request("POST", submission), context(created.id)));
  assert.equal(evaluationCalls, calls, "Repeat submit must not invoke provider");
  await read(await sessionRoute.PATCH(request("PATCH", submission), context(created.id)), 409);
  const history = await read(await overviewRoute.GET(request("GET")));
  assert.equal(history.history.items[0].score, 80);
  currentUser = "student-c";
  const second = await read(await overviewRoute.POST(request("POST", { direction: "vi-zh" })));
  const writingSubmission = { ...submission, skipWriting: false, answers: { ...submission.answers, w1: "我喜欢博物馆。" } };
  const withWriting = await read(await sessionRoute.POST(request("POST", writingSubmission), context(second.id)));
  assert.equal(withWriting.result.partScores.writing, 20);
  assert.equal(withWriting.result.translationScore, completed.result.translationScore, "Writing cannot alter translation score");
  currentUser = "student-d";
  await read(await overviewRoute.POST(request("POST", { direction: "zh-vi" })));
  assert.equal(generationInput.direction, "zh-vi");
  // A subsequent exercise must use saved error history for personalization.
  currentUser = "student-a";
  const { generateTranslation } = require("../src/lib/translation/generation.ts");
  const { getTranslationContext } = require("../src/lib/translation/context.ts");
  const { recentMistakes } = require("../src/lib/translation/history.ts");
  const { exerciseHistory } = require("../src/lib/translation/history.ts");
  const oldHistory = await exerciseHistory(currentUser);
  const fresh = {
    sentences: [
      { source: "Anh ấy ăn cơm.", reference: "他吃饭。", pinyin: "Tā chī fàn." },
      { source: "Tôi mua áo.", reference: "我买衣服。", pinyin: "Wǒ mǎi yīfu." },
      { source: "Bạn muốn uống nước không?", reference: "你想喝水吗？", pinyin: "Nǐ xiǎng hē shuǐ ma?" },
    ],
    paragraph: { source: "Mẹ đang nấu ăn. Bố đang đi làm.", reference: "妈妈在做饭。爸爸在工作。", pinyin: "Māma zài zuò fàn. Bàba zài gōngzuò." },
    writing: { ...generated.writing, prompt: "Viết một đoạn về giá trị của tri thức đối với việc học của em." },
  };
  assert.equal(hasRepeatedExercise(generated, oldHistory.fingerprints), true);
  assert.ok(repeatedTexts(generated, oldHistory.fingerprints).includes("我回家"));
  assert.equal(hasRepeatedExercise(fresh, oldHistory.fingerprints), false);
  const punctuationOnly = structuredClone(generated);
  punctuationOnly.sentences[0].source = "  TÔI, VỀ NHÀ! ";
  assert.equal(hasRepeatedExercise(punctuationOnly, oldHistory.fingerprints), true);
  const reversed = structuredClone(fresh);
  reversed.sentences[0] = { ...generated.sentences[0], source: generated.sentences[0].reference, reference: generated.sentences[0].source };
  assert.equal(hasRepeatedExercise(reversed, oldHistory.fingerprints), true);
  const repeatedInside = structuredClone(fresh);
  repeatedInside.paragraph.source = `${fresh.sentences[0].source} Mẹ đang nấu ăn.`;
  assert.equal(exerciseFingerprints(repeatedInside).repeated, true);
  const repeatedParagraph = structuredClone(fresh);
  repeatedParagraph.paragraph.reference = "妈妈在做饭。妈妈在做饭。";
  assert.ok(repeatedTexts(repeatedParagraph, new Set()).includes("妈妈在做饭"));
  const repairedSentenceClash = structuredClone(fresh);
  repairedSentenceClash.sentences[0].reference = "妈妈在做饭。";
  const clashes = repetitionIssues(repairedSentenceClash, new Set(), new Set(["p1"]));
  assert.ok(clashes.some((issue) => issue.field === "s1"));
  assert.equal(clashes.some((issue) => issue.field === "p1"), false, "A new repair must not invalidate the accepted paragraph it copies");
  generationQueue.push(generated, fresh);
  const retried = await generateTranslation(currentUser, "vi-zh", await getTranslationContext(currentUser), created.event, await recentMistakes(currentUser), oldHistory);
  assert.equal(retried.usage.totalTokens, 600, "Retry usage must be included");
  assert.deepEqual(retried.data, fresh);
  assert.ok(generationInput.forbiddenChinese.includes("我回家"));
  assert.ok(generationInput.feedback.some((issue) => issue.text === "我回家"), "Retries must identify exact old sentences, including older history");
  assert.equal(generationInput.previousMistakes[0].category, "grammar");
  const noHistory = { fingerprints: new Set(), recentExercises: [] };
  const vocabularyContext = await getTranslationContext(currentUser);
  generationQueue.push(unknown, fresh);
  const repaired = await generateTranslation(currentUser, "vi-zh", vocabularyContext, created.event, [], noHistory);
  assert.deepEqual(repaired.data, { ...unknown, writing: fresh.writing }, "Accepted sentences and paragraph must remain unchanged on a writing-only repair");
  assert.equal(repaired.usage.totalTokens, 600);
  assert.equal(generationInput.feedback[0].field, "writing.prompt");
  assert.deepEqual(Object.keys(generationInput.tasks), ["w1"], "Only rejected slots should trigger another AI generation");
  const paragraphRejected = { ...fresh, paragraph: generated.paragraph };
  generationQueue.push(paragraphRejected, { ...generated, paragraph: fresh.paragraph });
  const paragraphRepaired = await generateTranslation(currentUser, "vi-zh", vocabularyContext, created.event, [], oldHistory);
  assert.deepEqual(paragraphRepaired.data, fresh, "A paragraph repair cannot replace already accepted sentences or writing");
  assert.deepEqual(Object.keys(generationInput.tasks), ["p1"]);
  assert.ok(generationInput.forbiddenChinese.includes("他吃饭"), "Repair must avoid both saved history and accepted sentences in this exercise");
  currentUser = "unknown-words-student";
  const savedCount = rows.length;
  generationQueue.push(unknown, unknown, unknown);
  await read(await overviewRoute.POST(request("POST", { direction: "vi-zh" })), 422);
  assert.equal(rows.length, savedCount);
  generationQueue.push(generated, generated, generated);
  await assert.rejects(() => generateTranslation(currentUser, "vi-zh", vocabularyContext, created.event, [], oldHistory), (error) => error.status === 422);
  const archiveBase = { ...rows[0], userId: "archive-student" };
  rows.push({ ...archiveBase, id: "archive-0", questions: { ...rows[0].questions, exercise: fresh } });
  for (let index = 1; index <= 205; index++) rows.push({ ...archiveBase, id: `archive-${index}` });
  const archive = await exerciseHistory("archive-student");
  assert.equal(archive.recentExercises.length, 20);
  assert.equal(hasRepeatedExercise(fresh, archive.fingerprints), true, "Older exercises beyond a history page must also be checked");
  assert.throws(() => contracts.buildResult(completed.result.items.slice(1), submission, completed.result.evaluationUsage));
  assert.throws(() => contracts.buildResult([...completed.result.items.slice(0, 3), completed.result.items[0]], submission, completed.result.evaluationUsage));
  assert.equal(contracts.answerSchema.safeParse({ ...submission, answers: { ...submission.answers, s1: "x".repeat(1001) } }).success, false);
  // Async generation returns before AI work, survives a page reload, and checks ownership.
  currentUser = "async-student";
  const asyncJob = await read(await overviewRoute.POST(request("POST", { direction: "vi-zh" }, "?async=1")), 202);
  assert.equal(asyncJob.status, "generating");
  assert.equal(backgroundWork.length, 1);
  const jobContext = { params: Promise.resolve({ jobId: asyncJob.id }) };
  const pendingOverview = await read(await overviewRoute.GET(request("GET")));
  assert.equal(pendingOverview.pendingGeneration.id, asyncJob.id);
  assert.equal(pendingOverview.history.items.length, 0, "Pending jobs are not playable exercises");
  const sameJob = await read(await overviewRoute.POST(request("POST", { direction: "vi-zh" }, "?async=1")), 202);
  assert.equal(sameJob.id, asyncJob.id);
  assert.equal(backgroundWork.length, 1, "Duplicate requests must not schedule another AI call");
  currentUser = "other-student";
  await read(await jobRoute.GET(request("GET"), jobContext), 404);
  currentUser = "async-student";
  await backgroundWork.shift()();
  const readyJob = await read(await jobRoute.GET(request("GET"), jobContext));
  assert.equal(readyJob.status, "ready");
  assert.equal(readyJob.session.id, asyncJob.id);
  assert.equal(JSON.stringify(readyJob).includes("Wǒ"), false);
  const evaluationCount = evaluationCalls;
  const asyncGrading = await read(await sessionRoute.POST(request("POST", submission, "?async=1"), context(asyncJob.id)), 202);
  assert.equal(asyncGrading.status, "translation_grading");
  assert.equal(evaluationCalls, evaluationCount, "Grading must run after the HTTP response");
  await read(await sessionRoute.POST(request("POST", submission, "?async=1"), context(asyncJob.id)), 202);
  assert.equal(backgroundWork.length, 1);
  await backgroundWork.shift()();
  assert.equal((await read(await sessionRoute.GET(request("GET"), context(asyncJob.id)))).status, "translation_done");
  currentUser = "failed-async-student";
  const failedJob = await read(await overviewRoute.POST(request("POST", { direction: "vi-zh" }, "?async=1")), 202);
  eventUnavailable = true;
  await backgroundWork.shift()();
  const failed = await read(await jobRoute.GET(request("GET"), { params: Promise.resolve({ jobId: failedJob.id }) }));
  assert.equal(failed.status, "failed");
  assert.ok(failed.error);
  eventUnavailable = false;
  // Failed creation releases the throttle so a student can retry immediately.
  const retryJob = await read(await overviewRoute.POST(request("POST", { direction: "vi-zh" }, "?async=1")), 202);
  const expiredRow = rows.find((row) => row.id === retryJob.id);
  expiredRow.expiresAt = new Date(Date.now() - 1000);
  const expiredJob = await read(await jobRoute.GET(request("GET"), { params: Promise.resolve({ jobId: retryJob.id }) }));
  assert.equal(expiredJob.status, "failed");
  await backgroundWork.shift()();
  assert.equal(expiredRow.status, "translation_generation_failed", "A stale worker cannot overwrite an expired job");
  currentUser = "async-grading-failure";
  const gradingFailureJob = await read(await overviewRoute.POST(request("POST", { direction: "vi-zh" }, "?async=1")), 202);
  await backgroundWork.shift()();
  await read(await sessionRoute.POST(request("POST", submission, "?async=1"), context(gradingFailureJob.id)), 202);
  failEvaluation = true;
  await backgroundWork.shift()();
  failEvaluation = false;
  const preserved = await read(await sessionRoute.GET(request("GET"), context(gradingFailureJob.id)));
  assert.equal(preserved.status, "translation_ready");
  assert.deepEqual(preserved.draft, submission);
  assert.ok(preserved.processingError, "Polling must expose a recoverable grading error");
  currentUser = "failed-topic-student";
  const topicFailure = await read(await overviewRoute.POST(request("POST", { direction: "vi-zh" }, "?async=1")), 202);
  generationQueue.push(unknown, unknown, unknown);
  await backgroundWork.shift()();
  const failedTopicRow = rows.find((row) => row.id === topicFailure.id);
  assert.equal(failedTopicRow.status, "translation_generation_failed");
  assert.equal(failedTopicRow.questions.generationPlans.length, 3);
  const failedTopicHistory = await exerciseHistory(currentUser);
  assert.equal(failedTopicHistory.topicHistory.length, 3, "Remember failed topic attempts so the next request can rotate away");
  assert.equal(failedTopicHistory.fingerprints.size, 0, "Failed topics must not become saved exercises");
  currentUser = null;
  await read(await jobRoute.GET(request("GET"), jobContext), 401);
  await read(await overviewRoute.POST(request("POST", { direction: "vi-zh" }, "?async=1")), 401);
  eventUnavailable = true;
  await assert.rejects(() => getDailyEvent("2026-12-14"), (error) => error.status === 503);
  console.log("Translation tests passed: auth, ownership, highest class, curriculum, timezone/event source, drafts, retries, duplicate/stale grading, optional writing scores, personalization, validation and usage.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => { Module._load = originalLoad; });
