import { useState, type ReactNode } from 'react';
import ErrorNote from '../components/ErrorNote';
import { PlayIcon } from '../components/icons';
import PhraseDetailSheet from '../components/PhraseDetailSheet';
import StressText from '../components/StressText';
import type { ToastData } from '../components/Toast';
import { playClip, uncacheClip } from '../lib/audio';
import { languageName } from '../lib/languages';
import { removeSaved, restoreSaved, updateSaved } from '../lib/library';
import type { DisplaySettings, SavedPhrase, SavedStatus, SortOrder, TargetLang } from '../types';

type Filter = 'all' | SavedStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'practising', label: 'Practising' },
  { value: 'learned', label: 'Learned' },
  { value: 'parked', label: 'Parked' }
];

const SORTS: { value: SortOrder; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'az', label: 'A to Z' },
  { value: 'needs_work', label: 'Needs work' }
];

const UNDO_MS = 5000;

interface Props {
  uid: string;
  /** The active language. The library passed in is already only this language's phrases. */
  lang: TargetLang;
  library: SavedPhrase[];
  slowRate: number;
  display: DisplaySettings;
  showToast: (toast: Omit<ToastData, 'id'>) => void;
  onGoSay: () => void;
}

/** Order the (newest-first) library. "Needs work" puts phrases whose last review was "Not yet" first, then newest. */
export function sortLibrary(items: readonly SavedPhrase[], order: SortOrder): SavedPhrase[] {
  if (order === 'az') return [...items].sort((a, b) => a.snapshot.sourceText.localeCompare(b.snapshot.sourceText, 'en'));
  if (order === 'needs_work') {
    const rank = (s: SavedPhrase): number => (s.lastResult === 'not_yet' ? 0 : 1);
    return [...items].sort((a, b) => rank(a) - rank(b));
  }
  return [...items];
}

/** Renders from the saved snapshot only, so the text still shows with no connection. */
export default function LibraryScreen({ uid, lang, library, slowRate, display, showToast, onGoSay }: Props): ReactNode {
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<SortOrder>('newest');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [playFailed, setPlayFailed] = useState<string | null>(null);
  const [error, setError] = useState('');

  const name = languageName(lang);
  const count = (f: Filter): number => (f === 'all' ? library.length : library.filter((s) => s.status === f).length);
  const items = sortLibrary(library.filter((s) => filter === 'all' || s.status === filter), sort);
  const open = openKey === null ? null : (library.find((s) => s.cacheKey === openKey) ?? null);

  async function play(item: SavedPhrase): Promise<void> {
    setPlayFailed(null);
    try {
      await playClip(item.audioPath, 1);
    } catch {
      setPlayFailed(item.cacheKey);
    }
  }

  async function remove(item: SavedPhrase): Promise<void> {
    await removeSaved(uid, lang, item.cacheKey);
    setOpenKey(null);
    showToast({
      message: 'Removed from your library',
      ms: UNDO_MS,
      action: {
        label: 'Undo',
        run: () => {
          restoreSaved(uid, item).catch(() => setError('Could not put that phrase back. Please try again.'));
        }
      },
      // The offline copy of the clip is only dropped once Undo is no longer possible.
      onExpire: () => {
        void uncacheClip(item.audioPath).catch(() => undefined);
      }
    });
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Library</h1>

      <div className="flex items-start justify-between gap-3">
        <div role="radiogroup" aria-label="Status filter" className="flex flex-wrap gap-1.5 text-sm">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="radio"
              aria-checked={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={
                filter === f.value
                  ? 'min-h-11 rounded-lg border border-primary bg-primary-soft px-2.5 font-medium text-primary'
                  : 'min-h-11 rounded-lg border border-line-strong px-2.5'
              }
            >
              {f.label} {count(f.value)}
            </button>
          ))}
        </div>
      </div>

      {library.length > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <label htmlFor="library-sort" className="text-muted">
            Sort
          </label>
          <select
            id="library-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortOrder)}
            className="min-h-11 rounded-lg border border-line-strong bg-surface px-2"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {error && <ErrorNote>{error}</ErrorNote>}

      {library.length === 0 && (
        <div className="space-y-3">
          <p className="text-muted">No {name} phrases yet. Try a starter phrase or type your own on Say.</p>
          <button type="button" onClick={onGoSay} className="min-h-11 rounded-lg border border-primary px-4 text-primary">
            Go to Say
          </button>
        </div>
      )}
      {library.length > 0 && items.length === 0 && (
        <p className="text-muted">
          No {FILTERS.find((f) => f.value === filter)?.label} phrases yet. Phrases move here when you mark them{' '}
          {filter === 'practising' ? 'as practising' : filter}.
        </p>
      )}

      <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {items.map((item) => (
          <li key={item.cacheKey}>
            <div className="flex min-h-[72px] items-center gap-2 pl-4 pr-2">
              <button type="button" onClick={() => setOpenKey(item.cacheKey)} className="min-h-[72px] flex-1 py-3 text-left">
                <span lang={item.targetLang} className="block text-lg leading-snug">
                  <StressText text={item.snapshot.translation} />
                </span>
                <span className="block text-sm text-muted">{item.snapshot.sourceText}</span>
              </button>
              {item.status !== 'practising' && (
                <span className="rounded-full border border-line px-2 py-0.5 text-xs capitalize text-muted">{item.status}</span>
              )}
              <button
                type="button"
                onClick={() => void play(item)}
                aria-label={`Play ${item.snapshot.sourceText}`}
                className="flex size-11 flex-none items-center justify-center rounded-full bg-primary-soft text-primary"
              >
                <PlayIcon />
              </button>
            </div>
            {playFailed === item.cacheKey && (
              <div className="px-4 pb-3">
                <ErrorNote>Couldn't play that. Tap the play button to retry.</ErrorNote>
              </div>
            )}
          </li>
        ))}
      </ul>

      <PhraseDetailSheet
        item={open}
        slowRate={slowRate}
        display={display}
        onClose={() => setOpenKey(null)}
        onStatus={(item, status) => updateSaved(uid, lang, item.cacheKey, { status })}
        onNote={(item, note) => updateSaved(uid, lang, item.cacheKey, { note })}
        onRemove={remove}
      />
    </section>
  );
}
