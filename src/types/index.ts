import type { Timestamp } from 'firebase/firestore';

// Mirrors functions/src/types.ts for the request and response shapes. Keep the two in step.
// The data model is documented in Docs/data-model.md.

export type TargetLang = 'ru' | 'de';
export type Register = 'formal' | 'informal';
export type Scope = 'shared' | 'private';
export type SavedStatus = 'practising' | 'learned' | 'parked';
export type ReviewResult = 'got_it' | 'not_yet';

/** A generated phrase without the server timestamp. Returned by the API. */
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

/** A phrase as stored in Firestore. */
export interface PhraseDoc extends PhraseData {
  createdAt: Timestamp;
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

export interface SavedPhrase {
  cacheKey: string;
  scope: Scope;
  targetLang: TargetLang;
  register: Register;
  snapshot: {
    sourceText: string;
    translation: string;
    transliteration: string | null;
    respelling: string;
  };
  audioPath: string;
  status: SavedStatus;
  note: string;
  savedAt: Timestamp;
  lastPractisedAt: Timestamp | null;
}

export interface Review {
  cacheKey: string;
  targetLang: TargetLang;
  result: ReviewResult;
  mode: 'flashcard' | 'practice';
  at: Timestamp;
}

export interface Profile {
  learnerName: string;
  defaultTargetLang: TargetLang;
  defaultRegister: Register;
  slowRate: number;
  show: { cyrillic: boolean; transliteration: boolean; respelling: boolean };
  updatedAt: Timestamp;
}

export interface StarterPhrase {
  id: string;
  topic: string;
  level: 'A1' | 'A2' | 'slang';
  hidden: boolean;
  isNamePhrase: boolean;
  text: Record<TargetLang, string>;
  /** Cache keys of the shared phrases. Null for the name phrase, which is private. */
  keys: Record<TargetLang, string | null>;
}
