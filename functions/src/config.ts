import type { Register, TargetLang } from './types.js';

// Everything that can change the output of a generation lives here, and every part that
// does is included in the cache key (see normalise.ts). Change a value here and new keys
// are made, so old and new clips can never mix.
export const PROJECT_ID = 'phrase-wise';
export const SOURCE_LANG = 'en';

export const LANGS: Record<TargetLang, { ttsCode: string; name: string }> = {
  ru: { ttsCode: 'ru-RU', name: 'Russian' },
  de: { ttsCode: 'de-DE', name: 'German' }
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

// Thinking is off: it roughly triples the text cost and changed no translation in testing.
// A unit test asserts this value.
export const TEXT_GEN_CONFIG = {
  temperature: 0.2,
  thinkingConfig: { thinkingBudget: 0 }
} as const;

export const REGISTERS: readonly Register[] = ['formal', 'informal'];

export function isTargetLang(v: unknown): v is TargetLang {
  return v === 'ru' || v === 'de';
}

export function isRegister(v: unknown): v is Register {
  return v === 'formal' || v === 'informal';
}
