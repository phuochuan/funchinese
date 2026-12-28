import type { Direction, GeneratedExercise } from "./contracts";

type LearningItem = { hanzi: string; contentType: string };

// Imports also store phrases/sentences as WORD. Use Chinese word segmentation
// so 一起学习 teaches 学习 without granting every individual character.
export function learnedWords(items: LearningItem[]) {
  const segmenter = new Intl.Segmenter("zh-CN", { granularity: "word" });
  return [...new Set(items.filter((item) => ["WORD", "PHRASE", "SENTENCE"].includes(item.contentType))
    .flatMap((item) => [...segmenter.segment(item.hanzi.normalize("NFKC"))]
      .filter((part) => part.isWordLike && /^\p{Script=Han}+$/u.test(part.segment))
      .map((part) => part.segment)))];
}

export function vocabularyIssues(exercise: GeneratedExercise, direction: Direction, words: string[]) {
  const segmenter = new Intl.Segmenter("zh-CN", { granularity: "word" });
  const byFirst = new Map<string, string[]>();
  for (const word of words) {
    const first = word[0];
    const entries = byFirst.get(first) ?? [];
    entries.push(word);
    byFirst.set(first, entries);
  }
  const canCompose = (text: string) => {
    const reachable = new Set([0]);
    for (let index = 0; index < text.length; index += 1) {
      if (!reachable.has(index)) continue;
      for (const word of byFirst.get(text[index]) ?? []) {
        if (text.startsWith(word, index)) reachable.add(index + word.length);
      }
    }
    return reachable.has(text.length);
  };
  const chinese = direction === "vi-zh" ? "reference" : "source";
  const fields = [
    ...exercise.sentences.map((item, index) => ({ field: `s${index + 1}`, text: item[chinese] })),
    { field: "p1", text: exercise.paragraph[chinese] },
    { field: "w1", text: exercise.writing.reference },
  ];
  const issues = fields.flatMap(({ field, text }) => {
    const normalized = text.normalize("NFKC");
    const runs = normalized.match(/[\p{L}\p{M}]+/gu) ?? [];
    const unknown = /\p{Script=Han}/u.test(normalized)
      ? runs.filter((run) => !canCompose(run)) : ["Thiếu nội dung tiếng Trung"];
    return unknown.slice(0, 5).map((text) => ({ field, text: text.slice(0, 200),
      unknownWords: [...segmenter.segment(text)].filter((part) => part.isWordLike && !canCompose(part.segment))
        .map((part) => part.segment).slice(0, 20),
    }));
  });
  // The Vietnamese writing prompt must not introduce untaught Chinese names/terms.
  for (const run of exercise.writing.prompt.normalize("NFKC").match(/\p{Script=Han}+/gu) ?? []) {
    issues.push({ field: "writing.prompt", text: run.slice(0, 200), unknownWords: [] });
  }
  return issues.slice(0, 30);
}

export function practiceSize(wordCount: number) {
  if (wordCount < 50) return { sentenceMaxCharacters: 12, paragraphSentences: 3, writingSentences: 3 };
  if (wordCount < 150) return { sentenceMaxCharacters: 20, paragraphSentences: 3, writingSentences: 3 };
  if (wordCount < 400) return { sentenceMaxCharacters: 30, paragraphSentences: 4, writingSentences: 4 };
  return { sentenceMaxCharacters: 45, paragraphSentences: 5, writingSentences: 5 };
}
