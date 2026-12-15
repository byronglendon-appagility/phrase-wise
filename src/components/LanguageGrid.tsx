import type { ReactNode } from 'react';
import { LANGUAGES } from '../lib/languages';
import type { TargetLang } from '../types';
import LangBadge from './LangBadge';

interface Props {
  languages: readonly TargetLang[];
  onPick: (lang: TargetLang) => void;
  disabled?: boolean;
}

/** Cards to pick a language from: the first-run screen and "Add a language" share it. */
export default function LanguageGrid({ languages, onPick, disabled = false }: Props): ReactNode {
  return (
    <ul className="grid grid-cols-2 gap-3">
      {languages.map((code) => {
        const info = LANGUAGES[code];
        return (
          <li key={code}>
            <button
              type="button"
              onClick={() => onPick(code)}
              disabled={disabled}
              className="flex min-h-24 w-full flex-col items-start justify-between gap-3 rounded-xl border border-line-strong bg-surface p-4 text-left disabled:bg-surface-sunk disabled:text-muted"
            >
              <LangBadge lang={code} />
              <span>
                <span className="block font-medium">{info.englishName}</span>
                <span lang={info.bcp47} className="block text-sm text-muted">
                  {info.nativeName}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
