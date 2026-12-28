'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import {
  type HskVocabularySet,
  type StudentVocabularySelection,
  vocabularySelectionLabel,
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
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = new Set(value ?? []);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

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
    <div ref={rootRef} className="relative">
      <label id={`${id}-label`} className="mb-2 block text-sm font-bold text-on-surface">{label}</label>
      <button
        id={id}
        type="button"
        aria-labelledby={`${id}-label ${id}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-outline-variant/30 bg-surface-container px-4 py-3 text-left text-sm font-semibold text-on-surface outline-none transition-colors hover:border-primary/60 focus:border-primary"
      >
        <span className="truncate">{vocabularySelectionLabel(value)}</span>
        <ChevronDown className={`h-4 w-4 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div role="listbox" aria-multiselectable="true" className="absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-2 shadow-xl">
          <button
            type="button"
            role="option"
            aria-selected={value === null}
            onClick={() => onChange(null)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-surface-container"
          >
            <span className={`flex h-5 w-5 items-center justify-center rounded border ${value === null ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant'}`}>
              {value === null && <Check className="h-3.5 w-3.5" />}
            </span>
            <span className="flex-1 font-semibold text-on-surface">Tổng hợp</span>
          </button>

          <div className="my-1 border-t border-outline-variant/20" />
          {options.map((option) => {
            const checked = selected.has(option.value);
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={checked}
                disabled={option.disabled}
                onClick={() => toggle(option)}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className={`flex h-5 w-5 items-center justify-center rounded border ${checked ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant'}`}>
                  {checked && <Check className="h-3.5 w-3.5" />}
                </span>
                <span className="flex-1 font-medium text-on-surface">{option.label}</span>
                {typeof option.count === 'number' && <span className="text-xs text-on-surface-variant">{option.count} từ</span>}
              </button>
            );
          })}
        </div>
      )}

      {hint && <p className="mt-2 text-xs text-on-surface-variant">{hint}</p>}
    </div>
  );
}
