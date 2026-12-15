import { useState, type ReactNode } from 'react';
import { LANGUAGES, languageName } from '../lib/languages';
import type { LangSettings, TargetLang } from '../types';
import BottomSheet from './BottomSheet';
import LangBadge from './LangBadge';
import LanguageGrid from './LanguageGrid';

interface Props {
  open: boolean;
  onClose: () => void;
  /** The languages the learner has added, with their settings. */
  langs: Map<TargetLang, LangSettings>;
  active: TargetLang;
  /** The languages this brand offers. */
  offered: readonly TargetLang[];
  practiceRunning: boolean;
  onSelect: (lang: TargetLang) => void;
  onAdd: (lang: TargetLang) => void;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Practised today", "Practised yesterday", "Practised 3 days ago", or "Not practised yet". */
export function describeLastPractised(last: LangSettings['lastPractisedAt'], now: Date = new Date()): string {
  if (!last) return 'Not practised yet';
  const startOfDay = (d: Date): number => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(last.toDate())) / DAY_MS);
  if (days <= 0) return 'Practised today';
  if (days === 1) return 'Practised yesterday';
  return `Practised ${days} days ago`;
}

export default function LanguageSheet({ open, onClose, langs, active, offered, practiceRunning, onSelect, onAdd }: Props): ReactNode {
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState<TargetLang | null>(null);

  // Added languages in the order they were added.
  const rows = [...langs.entries()].sort(([, a], [, b]) => a.startedAt.toMillis() - b.startedAt.toMillis());
  const addable = offered.filter((code) => !langs.has(code));

  function close(): void {
    setAdding(false);
    setConfirm(null);
    onClose();
  }

  function pick(lang: TargetLang): void {
    if (lang === active) return close();
    if (practiceRunning) {
      setConfirm(lang);
      return;
    }
    setAdding(false);
    onSelect(lang);
  }

  return (
    <BottomSheet open={open} onClose={close} title={adding ? 'Add a language' : "You're learning"}>
      {confirm ? (
        <div className="space-y-4">
          <p>End your practice session and switch to {languageName(confirm)}?</p>
          <div className="flex gap-3">
            <button type="button" onClick={() => setConfirm(null)} className="min-h-12 flex-1 rounded-lg border border-line-strong px-4">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const lang = confirm;
                setConfirm(null);
                onSelect(lang);
              }}
              className="min-h-12 flex-1 rounded-lg bg-primary px-4 font-medium text-on-primary"
            >
              Switch
            </button>
          </div>
        </div>
      ) : adding ? (
        <LanguageGrid
          languages={addable}
          onPick={(lang) => {
            setAdding(false);
            onAdd(lang);
          }}
        />
      ) : (
        <>
          <div role="radiogroup" aria-label="Language" className="divide-y divide-line">
            {rows.map(([code, settings]) => (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={code === active}
                onClick={() => pick(code)}
                className="flex min-h-16 w-full items-center gap-3 py-2 text-left"
              >
                <LangBadge lang={code} />
                <span className="flex-1">
                  <span className="block font-medium">
                    {LANGUAGES[code].englishName} · <span lang={LANGUAGES[code].bcp47}>{LANGUAGES[code].nativeName}</span>
                  </span>
                  <span className="block text-sm text-muted">{describeLastPractised(settings.lastPractisedAt)}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={
                    code === active
                      ? 'size-5 rounded-full border-[6px] border-primary bg-surface'
                      : 'size-5 rounded-full border-2 border-line-strong'
                  }
                />
              </button>
            ))}
          </div>
          {addable.length > 0 && (
            <button type="button" onClick={() => setAdding(true)} className="mt-2 min-h-12 w-full text-left font-medium text-primary">
              + Add a language
            </button>
          )}
        </>
      )}
    </BottomSheet>
  );
}
