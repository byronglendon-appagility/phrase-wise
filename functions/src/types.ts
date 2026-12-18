// Request and response shapes of the API. Mirrors src/types/index.ts on the client.
// The data model is documented in Docs/data-model.md.

export type TargetLang = 'ru' | 'de' | 'hi';
export type Register = 'formal' | 'informal';
export type SpeakerGender = 'female' | 'male';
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
  /** Set for gendered languages (Hindi), null otherwise. Missing on phrases made before 2026-12-18. */
  speakerGender?: SpeakerGender | null;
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
  speakerGender?: SpeakerGender;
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
