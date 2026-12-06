// Request and response shapes of the API. Mirrors src/types/index.ts on the client.
// The data model is documented in Docs/data-model.md.

export type TargetLang = 'ru' | 'de';
export type Register = 'formal' | 'informal';
export type Scope = 'shared' | 'private';

/** A generated phrase without the server timestamp. */
export interface PhraseData {
  sourceText: string;
  normalisedText: string;
  sourceLang: 'en';
  targetLang: TargetLang;
  register: Register;
  translation: string;
  translationPlain: string;
  transliteration: string | null;
  respelling: string;
  registerMatters: boolean;
  germanSounds: string[];
  note: string | null;
  slang: boolean;
  audioPath: string;
  audioFormat: 'mp3';
  textModel: string;
  ttsModel: string;
  voice: string;
  promptVersion: number;
  scope: Scope;
  roundTrip?: { passed: boolean; heard: string; attempts: number };
}

export interface PhraseRequest {
  text: string;
  targetLang: TargetLang;
  register: Register;
}

export interface PhraseResponse {
  cacheKey: string;
  scope: Scope;
  cached: boolean;
  phrase: PhraseData;
}

export type ApiErrorCode =
  | 'invalid'
  | 'unauthenticated'
  | 'not_allowed'
  | 'cap'
  | 'generation_failed'
  | 'server';

export interface ApiError {
  error: ApiErrorCode;
  message: string;
  capScope?: 'user' | 'global';
  day?: string;
}
