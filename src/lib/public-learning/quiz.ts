export type StoredPublicQuizQuestion = {
  id: string;
  vocabularyId: string;
  prompt: string;
  pinyin: string;
  options: string[];
  correctAnswer: string;
};

export type PublicQuizQuestion = Omit<StoredPublicQuizQuestion, "correctAnswer" | "vocabularyId">;

export function normalizePublicQuizAnswer(value: unknown) {
  return typeof value === "string" ? value.normalize("NFC").replace(/\s+/g, " ").trim() : "";
}

export function sanitizePublicQuizQuestions(questions: StoredPublicQuizQuestion[]): PublicQuizQuestion[] {
  return questions.map((question) => ({
    id: question.id,
    prompt: question.prompt,
    pinyin: question.pinyin,
    options: question.options,
  }));
}

export function scorePublicQuiz(questions: StoredPublicQuizQuestion[], answers: Record<string, unknown>) {
  const results = questions.map((question) => {
    const answer = normalizePublicQuizAnswer(answers[question.id]);
    return {
      questionId: question.id,
      vocabularyId: question.vocabularyId,
      answer,
      correctAnswer: question.correctAnswer,
      correct: answer === normalizePublicQuizAnswer(question.correctAnswer),
    };
  });
  return { results, correctCount: results.filter((result) => result.correct).length };
}

export function shufflePublicQuiz<T>(values: T[], random: () => number = Math.random) {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
  }
  return shuffled;
}
