import type { ReactNode } from 'react';
import { LANGUAGES } from '../lib/languages';
import type { TargetLang } from '../types';

/** A small rounded square with the language's name in its own script ("Ру", "De"). Not a flag: languages are not countries. */
export default function LangBadge({ lang }: { lang: TargetLang }): ReactNode {
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-7 flex-none items-center justify-center rounded-md bg-primary-soft text-sm font-semibold text-primary"
    >
      {LANGUAGES[lang].glyph}
    </span>
  );
}
