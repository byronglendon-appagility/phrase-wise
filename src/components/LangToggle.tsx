import type { ReactNode } from 'react';
import { LANG_NAMES } from '../lib/languages';
import type { TargetLang } from '../types';

interface Props {
  value: TargetLang;
  onChange: (next: TargetLang) => void;
}

const OPTIONS: { value: TargetLang; label: string }[] = [
  { value: 'ru', label: LANG_NAMES.ru },
  { value: 'de', label: LANG_NAMES.de }
];

export default function LangToggle({ value, onChange }: Props): ReactNode {
  return (
    <div role="radiogroup" aria-label="Language" className="flex gap-2">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={
            value === o.value
              ? 'min-h-11 flex-1 rounded-lg bg-primary px-4 font-medium text-on-primary'
              : 'min-h-11 flex-1 rounded-lg border border-line-strong px-4'
          }
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
