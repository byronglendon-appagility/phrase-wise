import { useState, type ReactNode } from 'react';
import { savePhrase } from '../lib/library';
import type { DisplaySettings, PhraseData, Register, SavedPhrase, Scope } from '../types';
import AudioControls from './AudioControls';
import ErrorNote from './ErrorNote';
import PhraseCard from './PhraseCard';
import RegisterSwitch from './RegisterSwitch';

export interface PhraseResultData {
  cacheKey: string;
  scope: Scope;
  phrase: PhraseData;
}

interface Props {
  uid: string;
  result: PhraseResultData;
  slowRate: number;
  display: DisplaySettings;
  saved: SavedPhrase | undefined;
  switching: boolean;
  onSwitchRegister: (next: Register) => void;
  autoPlayToken?: number;
}

/** A phrase card with its audio, the other-register button and Save. Used by the Phrase and Starter screens. */
export default function PhraseResult({
  uid,
  result,
  slowRate,
  display,
  saved,
  switching,
  onSwitchRegister,
  autoPlayToken
}: Props): ReactNode {
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  async function save(): Promise<void> {
    setSaving(true);
    setSaveFailed(false);
    try {
      await savePhrase(uid, result.cacheKey, result.scope, result.phrase);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <PhraseCard key={result.cacheKey} content={result.phrase} display={display} note={saved?.note} disclaimer>
      <AudioControls
        audioPath={result.phrase.audioPath}
        slowRate={slowRate}
        autoPlayToken={autoPlayToken}
      />
      <div className="flex flex-wrap gap-3">
        <RegisterSwitch register={result.phrase.register} busy={switching} onSwitch={onSwitchRegister} />
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving || saved !== undefined}
          className="min-h-11 rounded-lg border border-primary px-4 text-primary disabled:opacity-60"
        >
          {saved ? 'Saved' : saving ? 'Saving...' : 'Save'}
        </button>
      </div>
      {saveFailed && <ErrorNote>Could not save. Please try again.</ErrorNote>}
    </PhraseCard>
  );
}
