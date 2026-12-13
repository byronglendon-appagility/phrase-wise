import { useState, type ReactNode } from 'react';
import AudioControls from '../components/AudioControls';
import NoteEditor from '../components/NoteEditor';
import PhraseCard from '../components/PhraseCard';
import StatusPicker from '../components/StatusPicker';
import { uncacheClip } from '../lib/audio';
import { removeSaved, updateSaved } from '../lib/library';
import type { Profile, SavedPhrase, SavedStatus } from '../types';

type Filter = 'all' | SavedStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'practising', label: 'Practising' },
  { value: 'learned', label: 'Learned' },
  { value: 'parked', label: 'Parked' }
];

interface Props {
  uid: string;
  profile: Profile;
  library: SavedPhrase[];
}

/** Renders from the saved snapshot only, so the text still shows with no connection. */
export default function LibraryScreen({ uid, profile, library }: Props): ReactNode {
  const [filter, setFilter] = useState<Filter>('all');
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [error, setError] = useState('');

  const items = library.filter((s) => filter === 'all' || s.status === filter);

  async function run(action: () => Promise<void>): Promise<void> {
    setError('');
    try {
      await action();
    } catch {
      setError('That did not save. Please try again.');
    }
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Library</h1>
      <div role="radiogroup" aria-label="Status filter" className="flex flex-wrap gap-2 text-sm">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            role="radio"
            aria-checked={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={
              filter === f.value
                ? 'min-h-11 rounded-lg bg-primary px-4 font-medium text-on-primary'
                : 'min-h-11 rounded-lg border border-line px-4'
            }
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
      {library.length === 0 && (
        <p className="text-muted">Nothing saved yet. Make a phrase and tap Save to keep it here.</p>
      )}
      {library.length > 0 && items.length === 0 && <p className="text-muted">Nothing with that status.</p>}

      <ul className="space-y-4">
        {items.map((item) => (
          <li key={item.cacheKey}>
            <PhraseCard
              content={{
                sourceText: item.snapshot.sourceText,
                translation: item.snapshot.translation,
                transliteration: item.snapshot.transliteration,
                respelling: item.snapshot.respelling,
                targetLang: item.targetLang,
                register: item.register
              }}
              show={profile.show}
              note={item.note || undefined}
            >
              <AudioControls audioPath={item.audioPath} slowRate={profile.slowRate} />
              <StatusPicker
                status={item.status}
                onChange={(status) => void run(() => updateSaved(uid, item.cacheKey, { status }))}
              />
              <NoteEditor
                note={item.note}
                onSave={(note) => updateSaved(uid, item.cacheKey, { note })}
              />
              {confirmKey === item.cacheKey ? (
                <div className="flex items-center gap-3">
                  <span className="text-sm">Remove from your library?</span>
                  <button
                    type="button"
                    onClick={() =>
                      void run(async () => {
                        await removeSaved(uid, item.cacheKey);
                        await uncacheClip(item.audioPath).catch(() => undefined);
                      })
                    }
                    className="min-h-11 rounded-lg border border-error px-4 text-error"
                  >
                    Remove
                  </button>
                  <button type="button" onClick={() => setConfirmKey(null)} className="min-h-11 px-3 underline">
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmKey(item.cacheKey)}
                  className="min-h-11 text-sm text-muted underline"
                >
                  Remove from library
                </button>
              )}
            </PhraseCard>
          </li>
        ))}
      </ul>
    </section>
  );
}
