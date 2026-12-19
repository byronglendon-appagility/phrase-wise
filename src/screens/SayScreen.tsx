import { useState, type ReactNode } from 'react';
import ErrorNote from '../components/ErrorNote';
import PhraseResult, { type PhraseResultData } from '../components/PhraseResult';
import InstallPopup from '../components/InstallPopup';
import SpeakerCard from '../components/SpeakerCard';
import StarterList from '../components/StarterList';
import type { ToastData } from '../components/Toast';
import { requestPhrase } from '../lib/api';
import { languageName } from '../lib/languages';
import { describeApiError } from '../lib/messages';
import { speakerFor } from '../lib/speaker';
import { WISPR_FLOW_URL } from '../lib/links';
import { playbackRates } from '../lib/rates';
import type { LangSettings, PhraseResponse, Profile, Register, SavedPhrase, TargetLang } from '../types';

const MAX_CHARS = 200;

interface Props {
  uid: string;
  /** The active language. The shell remounts this screen when it changes, so nothing here carries over. */
  lang: TargetLang;
  profile: Profile;
  settings: LangSettings;
  library: SavedPhrase[];
  /** The library has been read for this language. Auto-save waits for it. */
  libraryReady: boolean;
  showToast: (toast: Omit<ToastData, 'id'>) => void;
}

/** Say: type an English phrase and get it in the active language, saved to the library as Parked, with the starter phrases underneath. */
export default function SayScreen({ uid, lang, profile, settings, library, libraryReady, showToast }: Props): ReactNode {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PhraseResultData | null>(null);

  const trimmed = text.trim();
  const tooLong = text.length > MAX_CHARS;

  async function generate(sourceText: string, register: Register, isSwitch: boolean): Promise<void> {
    if (isSwitch) {
      setSwitching(true);
    } else {
      setLoading(true);
      // A new request replaces the old card, so a failure never leaves a stale card under the error.
      setResult(null);
    }
    setError('');
    try {
      const res: PhraseResponse = await requestPhrase({
        text: sourceText,
        targetLang: lang,
        register,
        speakerGender: speakerFor(lang, profile)
      });
      setResult({ cacheKey: res.cacheKey, scope: res.scope, phrase: res.phrase });
    } catch (err: unknown) {
      setError(describeApiError(err));
    } finally {
      setLoading(false);
      setSwitching(false);
    }
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">New phrase</h1>
      <div className="space-y-1">
        <label htmlFor="phrase-text" className="sr-only">
          English phrase
        </label>
        <textarea
          id="phrase-text"
          value={text}
          rows={3}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type something in English, for example: Where is the pharmacy?"
          className="w-full rounded-lg border border-line-strong bg-surface p-3"
        />
        <div className="flex justify-between text-sm">
          <span className="text-muted">Please do not type personal details.</span>
          <span className={tooLong ? 'text-error' : 'text-muted'}>
            {text.length}/{MAX_CHARS}
          </span>
        </div>
        {tooLong && <p className="text-sm text-error">Please keep it to {MAX_CHARS} characters or fewer.</p>}
        <p className="text-sm text-muted">
          Prefer to speak?{' '}
          <a href={WISPR_FLOW_URL} target="_blank" rel="noopener noreferrer" className="inline-block min-h-11 py-2 text-primary underline">
            Get Wispr Flow
          </a>
        </p>
      </div>
      <button
        type="button"
        onClick={() => void generate(trimmed, settings.register, false)}
        disabled={loading || trimmed.length === 0 || tooLong}
        className="min-h-12 w-full rounded-lg bg-primary px-4 font-medium text-on-primary disabled:bg-surface-sunk disabled:text-muted"
      >
        {loading ? 'Working...' : `Translate to ${languageName(lang)}`}
      </button>

      {error && <ErrorNote>{error}</ErrorNote>}

      {result && (
        <PhraseResult
          uid={uid}
          result={result}
          rates={playbackRates(profile)}
          display={settings.display}
          saved={library.find((s) => s.cacheKey === result.cacheKey)}
          switching={switching}
          onSwitchRegister={(r) => void generate(result.phrase.sourceText, r, true)}
          autoSave
          libraryReady={libraryReady}
          showToast={showToast}
        />
      )}

      <InstallPopup />

      <SpeakerCard uid={uid} lang={lang} profile={profile} />

      {/* With nothing typed the starter list is the page; with a result it sits below it. */}
      <StarterList uid={uid} lang={lang} profile={profile} display={settings.display} library={library} />
    </section>
  );
}
