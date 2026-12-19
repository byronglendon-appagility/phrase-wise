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
