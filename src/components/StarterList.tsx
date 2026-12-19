import { useMemo, useState, type ReactNode } from 'react';
import ErrorNote from '../components/ErrorNote';
import { CheckIcon } from '../components/icons';
import PhraseResult, { type PhraseResultData } from '../components/PhraseResult';
import starterData from '../data/starter-phrases.json';
import { requestPhrase } from '../lib/api';
import { LANGUAGES } from '../lib/languages';
import { describeApiError } from '../lib/messages';
import { getPhrase } from '../lib/phrases';
import { profileValues, updateProfile } from '../lib/profile';
import { playbackRates } from '../lib/rates';
import { speakerFor } from '../lib/speaker';
import type {
  DisplaySettings,
  PhraseResponse,
  Profile,
  Register,
  SavedPhrase,
  SpeakerGender,
  StarterPhrase,
  TargetLang
} from '../types';

const STARTERS = starterData as StarterPhrase[];
type LevelFilter = 'all' | 'A1' | 'A2' | 'B1';

/** The shared phrase to open for this row: the male form for a gendered language when the learner is male. */
function starterKey(row: StarterPhrase, lang: TargetLang, gender: SpeakerGender | undefined): string | null {
  return gender === 'male' ? (row.maleKeys?.[lang] ?? null) : row.keys[lang];
}

/** The name phrase is stored with a {name} placeholder. Show the person's name, or "..." until they set one. */
function labelFor(row: StarterPhrase, lang: TargetLang, learnerName: string): string {
  const text = row.text[lang];
  return row.isNamePhrase ? text.replace('{name}', learnerName || '...') : text;
}

interface Props {
  uid: string;
  lang: TargetLang;
  profile: Profile;
  display: DisplaySettings;
  library: SavedPhrase[];
}

/** The starter phrases for the active language, shown under the Say input. Tap a row to open it. */
export default function StarterList({ uid, lang, profile, display, library }: Props): ReactNode {
  const [level, setLevel] = useState<LevelFilter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [result, setResult] = useState<PhraseResultData | null>(null);
  const [playToken, setPlayToken] = useState(0);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState('');
  const [nameInput, setNameInput] = useState('');
  const gender = speakerFor(lang, profile);

  // Hidden rows (slang) stay out of the list. Group the rest by topic, in file order.
  const groups = useMemo(() => {
    const byTopic = new Map<string, StarterPhrase[]>();
    for (const s of STARTERS) {
      if (s.hidden) continue;
      if (!s.langs.includes(lang)) continue;
      if (level !== 'all' && s.level !== level) continue;
      const list = byTopic.get(s.topic) ?? [];
      list.push(s);
      byTopic.set(s.topic, list);
    }
    return [...byTopic.entries()];
  }, [level, lang]);

  function closeRow(): void {
    setOpenId(null);
    setResult(null);
    setError('');
  }

  /** The name phrase is private to this person, so it is generated on first tap, not pre-made. */
  async function openNamePhrase(row: StarterPhrase, name: string): Promise<void> {
    setLoadingId(row.id);
    setError('');
    try {
      const res: PhraseResponse = await requestPhrase({
        text: `My name is ${name}`,
        targetLang: lang,
        register: 'formal',
        speakerGender: gender
      });
      setResult({ cacheKey: res.cacheKey, scope: res.scope, phrase: res.phrase });
      setOpenId(row.id);
      setPlayToken((t) => t + 1);
    } catch (err: unknown) {
      setError(describeApiError(err));
    } finally {
      setLoadingId(null);
    }
  }

  async function onRowTap(row: StarterPhrase): Promise<void> {
    if (openId === row.id) {
      closeRow();
      return;
    }
    setResult(null);
    setError('');
    setOpenId(row.id);
    if (row.isNamePhrase) {
      if (profile.learnerName) await openNamePhrase(row, profile.learnerName);
      return;
    }
    const key = starterKey(row, lang, gender);
    if (!key) return;
    setLoadingId(row.id);
    try {
      const phrase = await getPhrase('shared', uid, key);
      if (!phrase && gender === 'male' && LANGUAGES[lang].gendered) {
        // The male forms are not pre-made yet, so make this one now, as if it had been typed. It is then
        // shared, so the next male learner gets it for free. It counts toward this learner's daily limit.
        try {
          const res = await requestPhrase({ text: row.text[lang], targetLang: lang, register: 'formal', speakerGender: 'male' });
          setResult({ cacheKey: res.cacheKey, scope: res.scope, phrase: res.phrase });
          setPlayToken((t) => t + 1);
        } catch (err: unknown) {
          setError(describeApiError(err));
        }
      } else if (!phrase) {
        setError('That phrase is not available yet.');
      } else {
        setResult({ cacheKey: key, scope: 'shared', phrase });
        setPlayToken((t) => t + 1);
      }
    } catch {
      setError('Could not load that phrase. Check your connection and try again.');
    } finally {
      setLoadingId(null);
    }
  }

  async function onSaveName(row: StarterPhrase): Promise<void> {
    const name = nameInput.trim().slice(0, 40);
    if (!name) return;
    try {
      await updateProfile(uid, { ...profileValues(profile), learnerName: name });
    } catch {
      // The name still works for this request even if saving the setting failed.
    }
    await openNamePhrase(row, name);
  }

  async function onSwitch(next: Register): Promise<void> {
    if (!result) return;
    setSwitching(true);
    setError('');
    try {
      const res = await requestPhrase({
        text: result.phrase.sourceText,
        targetLang: lang,
        register: next,
        speakerGender: gender
      });
      setResult({ cacheKey: res.cacheKey, scope: res.scope, phrase: res.phrase });
      setPlayToken((t) => t + 1);
    } catch (err: unknown) {
      setError(describeApiError(err));
    } finally {
      setSwitching(false);
    }
  }

  /** A starter row is saved when its phrase is in the library. The name phrase is private, so it never matches. */
  function isSaved(row: StarterPhrase): boolean {
    const key = starterKey(row, lang, gender);
    return key !== null && library.some((s) => s.cacheKey === key);
  }

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Starter phrases</h2>
      <div role="radiogroup" aria-label="Level" className="flex gap-2 text-sm">
        {(['all', 'A1', 'A2', 'B1'] as const).map((l) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={level === l}
            onClick={() => setLevel(l)}
            className={
              level === l
                ? 'min-h-11 rounded-lg border border-primary bg-primary-soft px-4 font-medium text-primary'
                : 'min-h-11 rounded-lg border border-line-strong px-4'
            }
          >
            {l === 'all' ? 'All levels' : l}
          </button>
        ))}
      </div>

      {groups.map(([topic, rows]) => (
        <div key={topic} className="space-y-2">
          <h3 className="flex justify-between text-sm font-semibold uppercase tracking-wide text-muted">
            <span>{topic}</span>
            <span className="normal-case tracking-normal">
              {rows.filter((r) => isSaved(r)).length} / {rows.length} saved
            </span>
          </h3>
          <ul className="space-y-2">
            {rows.map((row) => (
              <li key={row.id} className="rounded-xl border border-line bg-surface">
                <button
                  type="button"
                  onClick={() => void onRowTap(row)}
                  aria-expanded={openId === row.id}
                  className="flex min-h-12 w-full items-center justify-between gap-2 px-4 text-left"
                >
                  <span>
                    {labelFor(row, lang, profile.learnerName)}
                    {loadingId === row.id && <span className="ml-2 text-sm text-muted">Loading...</span>}
                  </span>
                  {isSaved(row) && (
                    <span className="text-success">
                      <CheckIcon />
                      <span className="sr-only">Saved</span>
                    </span>
                  )}
                </button>
                {openId === row.id && (
                  <div className="space-y-3 border-t border-line p-3">
                    {row.isNamePhrase && !profile.learnerName && !result && (
                      <div className="space-y-2">
                        <label htmlFor={`name-${row.id}`} className="block text-sm text-muted">
                          What name should we use?
                        </label>
                        <input
                          id={`name-${row.id}`}
                          value={nameInput}
                          maxLength={40}
                          onChange={(e) => setNameInput(e.target.value)}
                          className="w-full rounded-lg border border-line-strong bg-surface p-3"
                        />
                        <button
                          type="button"
                          onClick={() => void onSaveName(row)}
                          disabled={nameInput.trim() === '' || loadingId === row.id}
                          className="min-h-11 rounded-lg bg-primary px-4 font-medium text-on-primary disabled:bg-surface-sunk disabled:text-muted"
                        >
                          Make this phrase
                        </button>
                      </div>
                    )}
                    {error && <ErrorNote>{error}</ErrorNote>}
                    {result && (
                      <PhraseResult
                        uid={uid}
                        result={result}
                        rates={playbackRates(profile)}
                        display={display}
                        saved={library.find((s) => s.cacheKey === result.cacheKey)}
                        switching={switching}
                        onSwitchRegister={(r) => void onSwitch(r)}
                        autoPlayToken={playToken}
                      />
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
