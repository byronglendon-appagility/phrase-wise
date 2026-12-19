import type { Register, SpeakerGender, TargetLang } from './types.js';

// Everything that can change the output of a generation lives here, and every part that
// does is included in the cache key (see normalise.ts). Change a value here and new keys
// are made, so old and new clips can never mix.
export const PROJECT_ID = 'phrase-wise';
export const SOURCE_LANG = 'en';

/** What the server needs to know about one language. Add a language here and in the places listed in PROJECT.md. */
export interface LangConfig {
  ttsCode: string;
  name: string;
  /** The pronoun the prompt names for each register: вы and ты, Sie and du, आप and तुम. */
  formal: string;
  informal: string;
  /** Russian only: an accent mark on the stressed vowel. */
  stress: boolean;
  /** Asks the model for a Latin-letter form of the translation. */
  romanised: boolean;
  /** Verbs or adjectives change with the speaker's gender, so the gender is part of the cache key. */
  gendered: boolean;
  /** Named in the round-trip transcription prompt so the transcript comes back in the right script. */
  scriptName: string | null;
}

export const LANGS: Record<TargetLang, LangConfig> = {
  ru: { ttsCode: 'ru-RU', name: 'Russian', formal: 'вы', informal: 'ты', stress: true, romanised: true, gendered: false, scriptName: 'Cyrillic' },
  de: { ttsCode: 'de-DE', name: 'German', formal: 'Sie', informal: 'du', stress: false, romanised: false, gendered: false, scriptName: null },
  hi: { ttsCode: 'hi-IN', name: 'Hindi', formal: 'आप', informal: 'तुम', stress: false, romanised: true, gendered: true, scriptName: 'Devanagari' }
};

export const TEXT_MODEL = 'gemini-3.8-flash';
export const VERTEX_LOCATION = 'global';
export const TTS_MODEL = 'gemini-2.5-flash-tts';
export const VOICE = 'Kore';
export const AUDIO_FORMAT = 'mp3' as const;
export const TTS_STYLE_PROMPT = 'Say clearly in a natural voice';
export const PROMPT_VERSION = 1;

// Cost limits. One generation is one phrase in one language in one register.
export const MAX_CHARS = 200;
export const USER_DAILY_CAP = 40;
export const GLOBAL_DAILY_CAP = 100;
export const CAP_TIMEZONE = 'Pacific/Auckland';

// Word lookups and word clips (see words.ts). A new clip counts as one lookup. Cache hits never count.
export const WORD_PROMPT_VERSION = 1;
export const WORD_MAX_CHARS = 60;
export const USER_DAILY_WORD_CAP = 200;
export const GLOBAL_DAILY_WORD_CAP = 500;

// Thinking is off: it roughly triples the text cost and changed no translation in testing.
// A unit test asserts this value.
export const TEXT_GEN_CONFIG = {
  temperature: 0.2,
  thinkingConfig: { thinkingBudget: 0 }
} as const;

export const REGISTERS: readonly Register[] = ['formal', 'informal'];
export const SPEAKER_GENDERS: readonly SpeakerGender[] = ['female', 'male'];
/** Used when a request names no gender. It is also what the starter list is made in. */
export const DEFAULT_SPEAKER_GENDER: SpeakerGender = 'female';

export function isTargetLang(v: unknown): v is TargetLang {
  return v === 'ru' || v === 'de' || v === 'hi';
}

export function isRegister(v: unknown): v is Register {
  return v === 'formal' || v === 'informal';
}

export function isSpeakerGender(v: unknown): v is SpeakerGender {
  return v === 'female' || v === 'male';
}
