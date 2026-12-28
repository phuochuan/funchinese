import type { GeneratedExercise } from "./contracts";

function normalize(text: string) {
  return text.normalize("NFKC").toLocaleLowerCase("vi")
    .replace(/[\p{P}\p{S}\s]/gu, "");
}

function translationKeys(text: string) {
  return [...new Set([text, ...text.split(/[.!?。！？]+/u)].map(normalize).filter(Boolean))];
}

export function exerciseFingerprints(exercise: GeneratedExercise) {
  const fingerprints = new Set<string>();
  let repeated = false;
  const translations = [...exercise.sentences, exercise.paragraph];
  for (const item of translations) {
    for (const text of [item.source, item.reference]) {
      const sentences = text.split(/[.!?。！？]+/u).map(normalize).filter(Boolean);
      if (new Set(sentences).size !== sentences.length) repeated = true;
      for (const key of translationKeys(text)) {
        if (fingerprints.has(key)) repeated = true;
        fingerprints.add(key);
      }
    }
  }
  const writingKey = normalize(exercise.writing.prompt);
  if (fingerprints.has(writingKey)) repeated = true;
  if (writingKey) fingerprints.add(writingKey);
  return { fingerprints, repeated };
}

export function hasRepeatedExercise(exercise: GeneratedExercise, previous: ReadonlySet<string>) {
  const current = exerciseFingerprints(exercise);
  return current.repeated || [...current.fingerprints].some((key) => previous.has(key));
}

export function repetitionIssues(exercise: GeneratedExercise, previous: ReadonlySet<string>, protectedFields: ReadonlySet<string> = new Set()) {
  const seen = new Map<string, string>();
  const issues: { field: string; text: string }[] = [];
  const check = (key: string, field: string) => {
    if (!key) return;
    const earlier = seen.get(key);
    if (previous.has(key)) issues.push({ field, text: key });
    else if (earlier) {
      // A newly repaired sentence must not invalidate a previously accepted paragraph.
      const rejected = protectedFields.has(field) && !protectedFields.has(earlier) ? earlier : field;
      issues.push({ field: rejected, text: key });
    }
    if (!earlier || protectedFields.has(field)) seen.set(key, field);
  };
  const items = [...exercise.sentences.map((item, index) => ({ field: `s${index + 1}`, texts: [item.source, item.reference] })),
    { field: "p1", texts: [exercise.paragraph.source, exercise.paragraph.reference] },
    { field: "w1", texts: [exercise.writing.prompt] }];
  for (const { field, texts } of items) {
    for (const text of texts) {
      if (field === "w1") {
        const key = normalize(text);
        check(key, field);
        continue;
      }
      const withinText = new Set<string>();
      for (const sentence of text.split(/[.!?。！？]+/u).map(normalize).filter(Boolean)) {
        if (withinText.has(sentence)) issues.push({ field, text: sentence });
        withinText.add(sentence);
      }
      for (const key of translationKeys(text)) {
        check(key, field);
      }
    }
  }
  return issues;
}

export function repeatedTexts(exercise: GeneratedExercise, previous: ReadonlySet<string>) {
  return [...new Set(repetitionIssues(exercise, previous).map((issue) => issue.text))].slice(0, 30);
}
