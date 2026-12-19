import { useEffect, useRef, useState, type ReactNode } from 'react';
import { shouldAutoSave } from '../lib/autoSave';
import { removeWithUndo, savePhrase, updateSaved } from '../lib/library';
import type { PlaybackRates } from '../lib/rates';
import type { DisplaySettings, PhraseData, Register, SavedPhrase, SavedStatus, Scope } from '../types';
import AudioControls from './AudioControls';
import ErrorNote from './ErrorNote';
import PhraseCard from './PhraseCard';
import RegisterSwitch from './RegisterSwitch';
import type { ToastData } from './Toast';

export interface PhraseResultData {
  cacheKey: string;
  scope: Scope;
  phrase: PhraseData;
}

interface Props {
  uid: string;
  result: PhraseResultData;
  rates: PlaybackRates;
  display: DisplaySettings;
  saved: SavedPhrase | undefined;
  switching: boolean;
  onSwitchRegister: (next: Register) => void;
  autoPlayToken?: number;
  /** Save the phrase as soon as it appears (the Say tab). Without it the card has a Save button (the starter list). */
  autoSave?: boolean;
  /** The library for this language has been read. Auto-save waits for it so it never overwrites a saved phrase. */
  libraryReady?: boolean;
  /** For the Undo after Remove. Needed when `autoSave` is set. */
  showToast?: (toast: Omit<ToastData, 'id'>) => void;
}

const STATUS_WORDS: Record<SavedStatus, string> = {
  parked: 'Parked',
  practising: 'In Practise',
  learned: 'Learned'
};

/** A phrase card with its audio, the other-register button and either Save or the saved state. Used by the Say and Starter screens. */
export default function PhraseResult({
  uid,
  result,
  rates,
  display,
  saved,
  switching,
  onSwitchRegister,
  autoPlayToken,
  autoSave = false,
  libraryReady = false,
  showToast
}: Props): ReactNode {
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [actionFailed, setActionFailed] = useState('');
  // Cache keys this card has already tried to save, so a phrase the learner removed stays removed
  // while its card is still on screen.
  const tried = useRef<Set<string>>(new Set());

  async function save(status: SavedStatus): Promise<void> {
    setSaving(true);
    setSaveFailed(false);
    try {
      await savePhrase(uid, result.cacheKey, result.scope, result.phrase, status);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const alreadySaved = saved !== undefined;
  useEffect(() => {
    if (!autoSave) return;
    if (!shouldAutoSave({ libraryReady, alreadySaved, alreadyTried: tried.current.has(result.cacheKey) })) return;
    tried.current.add(result.cacheKey);
    void save('parked');
  }, [autoSave, libraryReady, alreadySaved, result.cacheKey]);

  async function practiseThis(): Promise<void> {
    setActionFailed('');
    try {
      await updateSaved(uid, result.phrase.targetLang, result.cacheKey, { status: 'practising' });
    } catch {
      setActionFailed('Could not add that to Practise. Please try again.');
    }
  }

  async function remove(item: SavedPhrase): Promise<void> {
    setActionFailed('');
    try {
      await removeWithUndo(uid, item, showToast ?? (() => undefined), setActionFailed);
    } catch {
      setActionFailed('Could not remove that. Please try again.');
    }
  }

  return (
    <PhraseCard
      key={result.cacheKey}
      content={result.phrase}
      display={display}
      note={saved?.note}
      disclaimer
      lookupContext={{ cacheKey: result.cacheKey, scope: result.scope }}
      playbackRate={rates.normal}
    >
      <AudioControls
        audioPath={result.phrase.audioPath}
        rates={rates}
        autoPlayToken={autoPlayToken}
      />
      <div className="flex flex-wrap gap-3">
        <RegisterSwitch register={result.phrase.register} busy={switching} onSwitch={onSwitchRegister} />
        {!autoSave && (
          <button
            type="button"
            onClick={() => void save('practising')}
            disabled={saving || saved !== undefined}
            className="min-h-11 rounded-lg border border-primary px-4 text-primary disabled:opacity-60"
          >
            {saved ? 'Saved' : saving ? 'Saving...' : 'Save'}
          </button>
        )}
      </div>
      {autoSave && (
        <div className="space-y-2">
          {saved ? (
            <div className="flex flex-wrap items-center gap-3">
              <p role="status" className="text-sm text-muted">
                Saved to your library · {STATUS_WORDS[saved.status]}
              </p>
              {saved.status !== 'practising' && (
                <button
                  type="button"
                  onClick={() => void practiseThis()}
                  className="min-h-11 rounded-lg border border-primary px-4 text-primary"
                >
                  Practise this
                </button>
              )}
              <button type="button" onClick={() => void remove(saved)} className="min-h-11 rounded-lg px-3 text-muted underline">
                Remove
              </button>
            </div>
          ) : saving || !libraryReady || !tried.current.has(result.cacheKey) ? (
            <p role="status" className="text-sm text-muted">
              Saving...
            </p>
          ) : (
            // The save failed, or the learner removed it: the card offers a plain Save.
            <button
              type="button"
              onClick={() => void save('parked')}
              className="min-h-11 rounded-lg border border-primary px-4 text-primary"
            >
              Save
            </button>
          )}
          {actionFailed && <ErrorNote>{actionFailed}</ErrorNote>}
        </div>
      )}
      {saveFailed && <ErrorNote>Could not save. Please try again.</ErrorNote>}
    </PhraseCard>
  );
}
