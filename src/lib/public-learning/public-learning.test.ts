import assert from "node:assert/strict";
import { learnerLoginSchema, learnerRegistrationSchema, safeLearnerReturnTo } from "./auth-validation";
import { consumePublicAuthAttempt } from "./auth-rate-limit";
import { sanitizePublicQuizQuestions, scorePublicQuiz, shufflePublicQuiz, type StoredPublicQuizQuestion } from "./quiz";

function run() {
  assert.equal(learnerRegistrationSchema.safeParse({
    name: "Nguyễn An",
    email: "AN@example.com",
    password: "correct horse battery staple",
    hskLevel: "HSK2",
  }).success, true);
  assert.equal(learnerRegistrationSchema.safeParse({
    name: "A",
    email: "not-email",
    password: "short",
  }).success, false);
  assert.equal(learnerLoginSchema.parse({ email: "AN@example.com", password: "password" }).email, "an@example.com");

  assert.equal(safeLearnerReturnTo("/learn/lessons/abc"), "/learn/lessons/abc");
  assert.equal(safeLearnerReturnTo("//attacker.example"), "/learn/dashboard");
  assert.equal(safeLearnerReturnTo("https://attacker.example"), "/learn/dashboard");
  assert.equal(safeLearnerReturnTo("/admin"), "/learn/dashboard");

  const key = `test-${Date.now()}-${Math.random()}`;
  for (let attempt = 0; attempt < 10; attempt += 1) assert.equal(consumePublicAuthAttempt(key), true);
  assert.equal(consumePublicAuthAttempt(key), false);

  const questions: StoredPublicQuizQuestion[] = [{
    id: "q1",
    vocabularyId: "v1",
    prompt: "学习",
    pinyin: "xué xí",
    options: ["Học", "Ăn", "Ngủ", "Đi"],
    correctAnswer: "Học",
  }];
  const publicQuestions = sanitizePublicQuizQuestions(questions);
  assert.equal("correctAnswer" in publicQuestions[0], false);
  assert.equal("vocabularyId" in publicQuestions[0], false);
  assert.equal(scorePublicQuiz(questions, { q1: "  Học  " }).correctCount, 1);
  assert.equal(scorePublicQuiz(questions, { q1: "Ăn" }).results[0].correct, false);
  assert.deepEqual(shufflePublicQuiz([1, 2, 3], () => 0), [2, 3, 1]);

  process.stdout.write("public-learning tests passed\n");
}

run();
