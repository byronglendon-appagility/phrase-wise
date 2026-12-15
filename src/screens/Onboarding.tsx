import { useState, type ReactNode } from 'react';
import ErrorNote from '../components/ErrorNote';
import LangBadge from '../components/LangBadge';
import LanguageGrid from '../components/LanguageGrid';
import { LANGUAGES } from '../lib/languages';
import { setActiveLang, startLanguage } from '../lib/langs';
import type { Profile, TargetLang } from '../types';

interface Props {
  uid: string;
  profile: Profile;
  /** The languages this brand offers. */
  offered: readonly TargetLang[];
  /** Set once a language has been chosen: shows that language's line instead of the picker. */
  chosen: TargetLang | null;
  onChosen: (lang: TargetLang) => void;
  onContinue: () => void;
}

/** First run: "Which language are you learning?", then one line in that language. */
export default function Onboarding({ uid, profile, offered, chosen, onChosen, onContinue }: Props): ReactNode {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function pick(lang: TargetLang): Promise<void> {
    setBusy(true);
    setFailed(false);
    try {
      await startLanguage(uid, lang);
      await setActiveLang(uid, profile, lang);
      onChosen(lang);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (chosen) {
    const info = LANGUAGES[chosen];
    return (
      <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-6 p-6">
        <LangBadge lang={chosen} />
        <div className="space-y-1">
          <p lang={info.bcp47} className="text-3xl font-semibold leading-tight">
            {info.story.native}
          </p>
          <p className="text-muted">{info.story.english}</p>
        </div>
        <button type="button" onClick={onContinue} className="min-h-12 w-full rounded-lg bg-primary px-4 font-medium text-on-primary">
          Not yet
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">Which language are you learning?</h1>
      {failed && <ErrorNote>That did not save. Please try again.</ErrorNote>}
      <LanguageGrid languages={offered} onPick={(l) => void pick(l)} disabled={busy} />
    </main>
  );
}
