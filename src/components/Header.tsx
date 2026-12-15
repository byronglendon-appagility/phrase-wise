import type { ReactNode } from 'react';
import { languageName } from '../lib/languages';
import type { TargetLang } from '../types';
import { ChevronDownIcon, GearIcon } from './icons';
import LangBadge from './LangBadge';

interface Props {
  lang: TargetLang;
  onOpenLanguages: () => void;
  onOpenSettings: () => void;
}

/** Always visible: which language the whole app is working in, and the way to Settings. */
export default function Header({ lang, onOpenLanguages, onOpenSettings }: Props): ReactNode {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="mx-auto flex min-h-12 max-w-2xl items-center justify-between px-2">
        <button
          type="button"
          onClick={onOpenLanguages}
          aria-haspopup="dialog"
          className="flex min-h-11 items-center gap-2 rounded-lg px-2"
        >
          <LangBadge lang={lang} />
          <span className="font-medium">{languageName(lang)}</span>
          <ChevronDownIcon />
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          className="flex size-11 items-center justify-center rounded-lg text-muted"
        >
          <GearIcon />
        </button>
      </div>
    </header>
  );
}
