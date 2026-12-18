import { LANGUAGES } from './languages.ts';
import type { Profile, SpeakerGender, TargetLang } from '../types';

/** Used until the learner chooses. It is also the form the starter phrases are made in. */
export const DEFAULT_SPEAKER: SpeakerGender = 'female';

/** The speaker gender to send with a phrase request, or undefined for a language that does not use one. */
export function speakerFor(lang: TargetLang, profile: Pick<Profile, 'speakerGender'>): SpeakerGender | undefined {
  if (!LANGUAGES[lang].gendered) return undefined;
  return profile.speakerGender ?? DEFAULT_SPEAKER;
}

/** True when this language needs to know who is speaking and the learner has not said yet. */
export function needsSpeakerChoice(lang: TargetLang, profile: Pick<Profile, 'speakerGender'>): boolean {
  return LANGUAGES[lang].gendered && profile.speakerGender === null;
}
