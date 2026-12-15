import type { ReactNode } from 'react';
import { LibraryIcon, PracticeIcon, SayIcon } from './icons';

export type Tab = 'say' | 'library' | 'practice';

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'say', label: 'Say', icon: <SayIcon /> },
  { id: 'library', label: 'Library', icon: <LibraryIcon /> },
  { id: 'practice', label: 'Practise', icon: <PracticeIcon /> }
];

interface Props {
  active: Tab;
  onChange: (tab: Tab) => void;
}

export default function TabBar({ active, onChange }: Props): ReactNode {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-2xl">
        {TABS.map((t) => (
          <li key={t.id} className="flex-1">
            <button
              type="button"
              onClick={() => onChange(t.id)}
              aria-current={active === t.id ? 'page' : undefined}
              className={
                active === t.id
                  ? 'flex min-h-14 w-full flex-col items-center justify-center gap-0.5 border-t-[3px] border-primary text-xs font-semibold text-primary'
                  : 'flex min-h-14 w-full flex-col items-center justify-center gap-0.5 border-t-[3px] border-transparent text-xs text-muted'
              }
            >
              {t.icon}
              {t.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
