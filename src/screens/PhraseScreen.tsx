import { useState, type ReactNode } from 'react';
import ErrorNote from '../components/ErrorNote';
import LangToggle from '../components/LangToggle';
import PhraseResult, { type PhraseResultData } from '../components/PhraseResult';
import { requestPhrase } from '../lib/api';
import { LANG_NAMES } from '../lib/languages';
import { describeApiError } from '../lib/messages';
import type { PhraseResponse, Profile, Register, SavedPhrase, TargetLang } from '../types';

const MAX_CHARS = 200;

interface Props {
  uid: string;
  profile: Profile;
  library: SavedPhrase[];
}

export default function PhraseScreen({ uid, profile, library }: Props): ReactNode {
  const [text, setText] = useState('');
  const [lang, setLang] = useState<TargetLang>(profile.defaultTargetLang);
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
      const res: PhraseResponse = await requestPhrase({ text: sourceText, targetLang: lang, register });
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
      <LangToggle value={lang} onChange={setLang} />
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
      </div>
      <button
        type="button"
        onClick={() => void generate(trimmed, profile.defaultRegister, false)}
        disabled={loading || trimmed.length === 0 || tooLong}
        className="min-h-12 w-full rounded-lg bg-primary px-4 font-medium text-on-primary disabled:bg-surface-sunk disabled:text-muted"
      >
        {loading ? 'Working...' : `Translate to ${LANG_NAMES[lang]}`}
      </button>

      {error && <ErrorNote>{error}</ErrorNote>}

      {result && (
        <PhraseResult
          uid={uid}
          result={result}
          profile={profile}
          saved={library.find((s) => s.cacheKey === result.cacheKey)}
          switching={switching}
          onSwitchRegister={(r) => void generate(result.phrase.sourceText, r, true)}
        />
      )}
    </section>
  );
}
