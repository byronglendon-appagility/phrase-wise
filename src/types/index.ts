import type { Timestamp } from 'firebase/firestore';

// Mirrors functions/src/types.ts for the request and response shapes. Keep the two in step.
// The data model is documented in Docs/data-model.md.

export type TargetLang = 'ru' | 'de' | 'hi';
export type Register = 'formal' | 'informal';
/** Who is speaking. Only languages whose verbs or adjectives change with gender (Hindi) use it. */
export type SpeakerGender = 'female' | 'male';
export type Scope = 'shared' | 'private';
export type SavedStatus = 'practising' | 'learned' | 'parked';
export type ReviewResult = 'got_it' | 'not_yet';
export type SortOrder = 'newest' | 'az' | 'needs_work';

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
  /** Missing on phrases made before 2026-12-18. Null for languages that do not use it. */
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

/** A phrase as stored in Firestore. */
export interface PhraseDoc extends PhraseData {
  createdAt: Timestamp;
}

export interface PhraseRequest {
  text: string;
  targetLang: TargetLang;
  register: Register;
  /** Left out for languages that do not use it. The server treats a missing value as female. */
  speakerGender?: SpeakerGender;
}

export interface PhraseResponse {
  cacheKey: string;
  scope: Scope;
  cached: boolean;
  phrase: PhraseData;
}

/** The phrase a word was tapped from. The server reads the sentence itself, so the client never sends free text as context. */
export interface WordContext {
  cacheKey: string;
  scope: Scope;
}

export interface WordRequest {
  text: string;
  targetLang: TargetLang;
  context?: WordContext;
}

export interface WordResult {
  /** As looked up, with U+0301 on the stressed vowel for Russian. */
  word: string;
  wordPlain: string;
  transliteration: string | null;
  /** The word on its own: up to three short senses, separated by "; ". */
  meaning: string;
  /** Dictionary form when it differs from `word`, stress-marked for Russian. */
  lemma: string | null;
  lemmaMeaning: string | null;
  /** One short line, for example "past tense, plural; polite with вы". */
  grammar: string | null;
  /** What it does in the context phrase. Null without context. */
  inContext: string | null;
}

export interface WordResponse {
  key: string;
  cached: boolean;
  result: WordResult;
}

export interface WordAudioRequest {
  text: string;
  targetLang: TargetLang;
}

export interface WordAudioResponse {
  audioPath: string;
  cached: boolean;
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
  /** Which cap was hit. Missing on errors from older servers, which only had the phrase cap. */
  capKind?: 'phrase' | 'word';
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
  /** Result of the latest review. Missing on phrases saved before 2026-12-15, which reads as null. */
  lastResult?: ReviewResult | null;
}

export interface Review {
  cacheKey: string;
  targetLang: TargetLang;
  result: ReviewResult;
  mode: 'flashcard' | 'practice';
  at: Timestamp;
}

/** What a phrase card shows by default. Which of these apply depends on the language (see src/lib/languages.ts). */
export interface DisplaySettings {
  nativeScript: boolean;
  romanisation: boolean;
  pronunciation: boolean;
}

/** One learner's settings for one language: users/{uid}/langs/{lang}. Its existence means the language was added. */
export interface LangSettings {
  register: Register;
  display: DisplaySettings;
  startedAt: Timestamp;
  lastPractisedAt: Timestamp | null;
  updatedAt: Timestamp;
}

/** The learner's global settings: users/{uid}. activeLang is null until a language has been chosen. */
export interface Profile {
  learnerName: string;
  slowRate: number;
  /** The speed every Play button uses. Absent in the database means 0.9 (src/lib/rates.ts). */
  normalRate: number;
  activeLang: TargetLang | null;
  /** Null until the learner chooses. The app uses female and asks once (src/lib/speaker.ts). */
  speakerGender: SpeakerGender | null;
  updatedAt: Timestamp;
}

export interface StarterPhrase {
  id: string;
  topic: string;
  level: 'A1' | 'A2' | 'B1' | 'slang';
  hidden: boolean;
  isNamePhrase: boolean;
  /** The languages the row is offered in (a row can be left out of a language with `exclude` in the CSV). */
  langs: TargetLang[];
  text: Record<TargetLang, string>;
  /** Cache keys of the shared phrases. Null for the name phrase, which is private. For a gendered language this is the female form. */
  keys: Record<TargetLang, string | null>;
  /** The male form's key, for gendered languages only. */
  maleKeys?: Partial<Record<TargetLang, string | null>>;
}
