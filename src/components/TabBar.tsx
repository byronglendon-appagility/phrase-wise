import type { ReactNode } from 'react';

export type Tab = 'phrase' | 'starter' | 'library' | 'practice' | 'settings';

const TABS: { id: Tab; label: string }[] = [
  { id: 'phrase', label: 'Phrase' },
  { id: 'starter', label: 'Starter' },
  { id: 'library', label: 'Library' },
  { id: 'practice', label: 'Practise' },
  { id: 'settings', label: 'Settings' }
];

interface Props {
  active: Tab;
  onChange: (tab: Tab) => void;
}

export default function TabBar({ active, onChange }: Props): ReactNode {
  return (
    <nav className="fixed inset-x-0 bottom-0 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-2xl">
        {TABS.map((t) => (
          <li key={t.id} className="flex-1">
            <button
              type="button"
              onClick={() => onChange(t.id)}
              aria-current={active === t.id ? 'page' : undefined}
              className={
                active === t.id
                  ? 'min-h-14 w-full text-sm font-semibold text-primary'
                  : 'min-h-14 w-full text-sm text-muted'
              }
            >
              {t.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
