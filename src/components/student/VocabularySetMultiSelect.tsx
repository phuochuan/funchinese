'use client';

import {
  type HskVocabularySet,
  type StudentVocabularySelection,
} from '@/lib/student-vocabulary-set';

type Option = {
  value: HskVocabularySet;
  label: string;
  count?: number;
  disabled?: boolean;
};

type Props = {
  id: string;
  label: string;
  options: Option[];
  value: StudentVocabularySelection;
  onChange: (value: StudentVocabularySelection) => void;
  hint?: string;
};

export function VocabularySetMultiSelect({ id, label, options, value, onChange, hint }: Props) {
  const selected = new Set(value ?? []);

  const toggle = (option: Option) => {
    if (option.disabled) return;
    const available = options.filter((item) => !item.disabled).map((item) => item.value);
    const next = new Set(selected);
    if (next.has(option.value)) next.delete(option.value);
    else next.add(option.value);

    const ordered = available.filter((level) => next.has(level));
    if (ordered.length === 0 || ordered.length === available.length) onChange(null);
    else onChange(ordered);
  };

  return (
    <fieldset id={id}>
      <legend className="mb-2 text-sm font-bold text-on-surface">{label}</legend>
      <div className="study-options">
        <button type="button" aria-pressed={value === null} onClick={() => onChange(null)}>Tổng hợp</button>
        {options.map(option => (
          <button key={option.value} type="button" disabled={option.disabled}
            aria-pressed={selected.has(option.value)} onClick={() => toggle(option)}
            title={option.count === undefined ? undefined : `${option.count} từ`}>
            {option.label}
          </button>
        ))}
      </div>
      {hint && <p className="mt-2 text-xs text-on-surface-variant">{hint}</p>}
    </fieldset>
  );
}
