export const STUDENT_VOCABULARY_SET_STORAGE_KEY = "student-vocabulary-set";

export const HSK_VOCABULARY_SETS = ["HSK1", "HSK2", "HSK3", "HSK4", "HSK5", "HSK6"] as const;

export type HskVocabularySet = (typeof HSK_VOCABULARY_SETS)[number];
export type StudentVocabularySelection = HskVocabularySet[] | null;

export function isHskVocabularySet(value: unknown): value is HskVocabularySet {
  return typeof value === "string" && HSK_VOCABULARY_SETS.includes(value as HskVocabularySet);
}

export function normalizeVocabularySelection(value: unknown): StudentVocabularySelection {
  if (value === null || value === "all") return null;
  if (isHskVocabularySet(value)) return [value];
  if (!Array.isArray(value)) return null;

  const levels = [...new Set(value.filter(isHskVocabularySet))];
  return levels.length > 0 ? levels : null;
}

export function readVocabularySelection(raw: string | null): StudentVocabularySelection {
  if (!raw) return null;
  try {
    return normalizeVocabularySelection(JSON.parse(raw));
  } catch {
    return normalizeVocabularySelection(raw);
  }
}

export function serializeVocabularySelection(selection: StudentVocabularySelection): string {
  return JSON.stringify(selection);
}

export function parseVocabularySelectionParam(value: string | null): StudentVocabularySelection {
  if (!value) return null;
  return normalizeVocabularySelection(value.split(","));
}

export function vocabularySelectionParam(selection: StudentVocabularySelection): string | null {
  return selection?.join(",") ?? null;
}

export function vocabularySelectionLabel(selection: StudentVocabularySelection): string {
  if (!selection) return "Tổng hợp";
  return selection.map((level) => level.replace("HSK", "HSK ")).join(", ");
}

