/* eslint-disable @typescript-eslint/no-require-imports -- Read-only Node replay of server generation modules. */
// Explicit live check: paid AI calls, no database writes. Generated questions are
// added only to in-memory history to test successive requests, not just one pass.
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");
require("dotenv").config({ quiet: true });
require("ts-node").register({ transpileOnly: true, compilerOptions: { module: "CommonJS", moduleResolution: "Node" } });
const account = process.argv[process.argv.indexOf("--account") + 1];
const countArg = process.argv.indexOf("--count");
const count = countArg < 0 ? 6 : Number(process.argv[countArg + 1]);
if (!process.argv.includes("--account") || !account || account.startsWith("--") || !Number.isInteger(count) || count < 1 || count > 10) {
  console.error("Usage: node scripts/check-translation-generation.cjs --account <login> [--count 1..10]");
  process.exit(1);
}
const originalLoad = Module._load;
Module._load = function (name, parent, isMain) {
  if (name === "server-only") return {};
  if (name.startsWith("@/")) name = path.join(__dirname, "../src", name.slice(2));
  return originalLoad.call(this, name, parent, isMain);
};
const local = (name) => require(path.join(__dirname, "../src/lib/translation", `${name}.ts`));

async function main() {
  const { prisma } = require("../src/lib/prisma.ts");
  try {
    const users = await prisma.user.findMany({ where: { email: { contains: account, mode: "insensitive" } }, select: { id: true }, take: 2 });
    assert.equal(users.length, 1, "Account must match exactly one existing user");
    const context = await local("context").getTranslationContext(users[0].id);
    const history = await local("history").exerciseHistory(users[0].id);
    const event = await local("daily-event").getDailyEvent(local("daily-event").vietnamDate());
    const provider = local("provider");
    const call = provider.structuredResponse;
    const fields = [];
    provider.structuredResponse = async (...args) => {
      fields.push(Object.keys(args[3].tasks));
      return call(...args);
    };
    for (let index = 0; index < count; index++) {
      const direction = index % 2 ? "zh-vi" : "vi-zh";
      const before = fields.length;
      const result = await local("generation").generateTranslation("translation-live-check", direction, context, event, [], history);
      assert.deepEqual(local("vocabulary").vocabularyIssues(result.data, direction, context.allowedWords), []);
      assert.equal(local("duplicates").hasRepeatedExercise(result.data, history.fingerprints), false);
      assert.deepEqual(local("topics").topicIssues(result.data, direction, result.plan), []);
      for (const key of local("duplicates").exerciseFingerprints(result.data).fingerprints) history.fingerprints.add(key);
      history.recentExercises.unshift(result.data);
      history.recentExercises.splice(20);
      history.topicHistory.unshift(...result.plans);
      console.log(JSON.stringify({ round: index + 1, direction, valid: true, calls: fields.length - before,
        topics: Object.values(result.plan.slots).map((brief) => brief.topicId), tokens: result.usage.totalTokens }));
    }
    console.log(JSON.stringify({ passed: count, calls: fields.length, requestedFields: fields, databaseWrites: 0 }));
  } finally { await prisma.$disconnect(); }
}
main().catch((error) => { console.error(error.name, error.message); process.exitCode = 1; });
