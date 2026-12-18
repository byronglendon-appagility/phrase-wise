import { useState, type ReactNode } from 'react';
import ErrorNote from './ErrorNote';
import { LANGUAGES } from '../lib/languages';
import { profileValues, updateProfile } from '../lib/profile';
import { needsSpeakerChoice } from '../lib/speaker';
import type { Profile, SpeakerGender, TargetLang } from '../types';

interface Props {
  uid: string;
  lang: TargetLang;
  profile: Profile;
}

/**
 * Asked once, on Say, for a language whose verbs and adjectives change with the speaker's gender.
 * It never blocks a lookup: until the learner answers, phrases are made in the female form.
 */
export default function SpeakerCard({ uid, lang, profile }: Props): ReactNode {
  const [failed, setFailed] = useState(false);
  if (!needsSpeakerChoice(lang, profile)) return null;

  async function choose(speakerGender: SpeakerGender): Promise<void> {
    setFailed(false);
    try {
      await updateProfile(uid, { ...profileValues(profile), speakerGender });
    } catch {
      setFailed(true);
    }
  }

  return (
    <div role="group" aria-labelledby="speaker-card-title" className="space-y-3 rounded-lg border border-line-strong bg-surface p-4">
      <p id="speaker-card-title" className="font-medium">
        {LANGUAGES[lang].englishName} changes some words depending on who is speaking. Who is speaking?
      </p>
      <p className="text-sm text-muted">You can change this later in Settings. Until then phrases use the female form.</p>
      {failed && <ErrorNote>That did not save. Please try again.</ErrorNote>}
      <div className="flex gap-2">
        {(['female', 'male'] as const satisfies readonly SpeakerGender[]).map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => void choose(g)}
            className="min-h-11 flex-1 rounded-lg border border-line-strong px-4 font-medium capitalize"
          >
            {g}
          </button>
        ))}
      </div>
    </div>
  );
}
