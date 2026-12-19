import { useState, type ReactNode } from 'react';
import type { PlaybackRates } from '../lib/rates';
import type { DisplaySettings, SavedPhrase, SavedStatus } from '../types';
import AudioControls from './AudioControls';
import BottomSheet from './BottomSheet';
import ErrorNote from './ErrorNote';
import { MoreIcon } from './icons';
import NoteEditor from './NoteEditor';
import PhraseCard from './PhraseCard';
import StatusPicker from './StatusPicker';

interface Props {
  /** The phrase to show, or null when the sheet is closed. */
  item: SavedPhrase | null;
  rates: PlaybackRates;
  display: DisplaySettings;
  onClose: () => void;
  onStatus: (item: SavedPhrase, status: SavedStatus) => Promise<void>;
  onNote: (item: SavedPhrase, note: string) => Promise<void>;
  onRemove: (item: SavedPhrase) => Promise<void>;
}

/** The whole card for one saved phrase: audio, status, note and Remove (in the ⋯ menu). */
export default function PhraseDetailSheet({ item, rates, display, onClose, onStatus, onNote, onRemove }: Props): ReactNode {
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState('');

  async function guard(action: () => Promise<void>): Promise<void> {
    setError('');
    try {
      await action();
    } catch {
      setError('That did not save. Please try again.');
    }
  }

  function close(): void {
    setMenuOpen(false);
    setError('');
    onClose();
  }

  return (
    <BottomSheet
      open={item !== null}
      onClose={close}
      title={item?.snapshot.sourceText ?? ''}
      actions={
        item && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="More"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="flex size-11 items-center justify-center rounded-lg text-muted"
            >
              <MoreIcon />
            </button>
            {menuOpen && (
              <div role="menu" className="absolute right-0 top-11 z-10 rounded-lg border border-line-strong bg-surface shadow-lg">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    void guard(() => onRemove(item));
                  }}
                  className="min-h-11 whitespace-nowrap px-4 text-error"
                >
                  Remove from library
                </button>
              </div>
            )}
          </div>
        )
      }
    >
      {item && (
        <div className="space-y-4">
          {error && <ErrorNote>{error}</ErrorNote>}
          <PhraseCard
            // A different phrase starts with that phrase's own show/hide choices.
            key={item.cacheKey}
            content={{
              sourceText: item.snapshot.sourceText,
              translation: item.snapshot.translation,
              transliteration: item.snapshot.transliteration,
              respelling: item.snapshot.respelling,
              targetLang: item.targetLang,
              register: item.register
            }}
            display={display}
            note={undefined}
            lookupContext={{ cacheKey: item.cacheKey, scope: item.scope }}
            playbackRate={rates.normal}
          >
            <AudioControls audioPath={item.audioPath} rates={rates} />
            <StatusPicker status={item.status} onChange={(status) => void guard(() => onStatus(item, status))} />
            <NoteEditor key={item.cacheKey} note={item.note} onSave={(note) => onNote(item, note)} />
          </PhraseCard>
        </div>
      )}
    </BottomSheet>
  );
}
