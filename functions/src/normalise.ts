import { createHash } from 'node:crypto';
import {
  AUDIO_FORMAT,
  DEFAULT_SPEAKER_GENDER,
  LANGS,
  PROMPT_VERSION,
  SOURCE_LANG,
  TEXT_MODEL,
  TTS_MODEL,
  VOICE,
  WORD_PROMPT_VERSION
} from './config.js';
import type { Register, SpeakerGender, TargetLang } from './types.js';

/**
 * Normalise typed text so trivially different spellings share one cache entry:
 * Unicode NFC, trim, collapse whitespace, lowercase, and drop one trailing run of "." or "!".
 * A trailing "?" is kept: in Russian a yes/no question can use the same words as the
 * statement and differ only in intonation, so they must not share a clip.
 */
export function normaliseText(input: string): string {
  const collapsed = input.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
  return collapsed.replace(/[.!]+$/u, '').trim();
}

/**
 * Cache key: SHA-256 of nine parts, plus a tenth (the speaker's gender) for languages whose
 * verbs or adjectives change with it. Russian and German never get the tenth part, so their
 * keys are what they were before Hindi existed. Any change to the models, voice, prompt
 * version or audio format makes new keys (Docs/data-model.md).
 */
export function cacheKey(p: {
  targetLang: TargetLang;
  normalisedText: string;
  register: Register;
  speakerGender?: SpeakerGender;
}): string {
  const parts = [
    SOURCE_LANG,
    p.targetLang,
    p.normalisedText,
    p.register,
    String(PROMPT_VERSION),
    VOICE,
    TEXT_MODEL,
    TTS_MODEL,
    AUDIO_FORMAT
  ];
  if (LANGS[p.targetLang].gendered) parts.push(p.speakerGender ?? DEFAULT_SPEAKER_GENDER);
  return createHash('sha256').update(parts.join('|')).digest('hex');
}

/** Remove the combining acute accent (U+0301) used to mark Russian stress. Keeps й and ё. */
export function stripStress(s: string): string {
  return s.normalize('NFD').replace(/́/gu, '').normalize('NFC');
}

/** The sounds English lacks that are worth flagging in German: ü, ö and ch. */
export function germanSounds(s: string): string[] {
  const lower = s.toLowerCase();
  const found: string[] = [];
  if (lower.includes('ü')) found.push('ü');
  if (lower.includes('ö')) found.push('ö');
  if (lower.includes('ch')) found.push('ch');
  return found;
}

/**
 * Normalise a looked-up word: drop the stress accent (so a word with and without it is one entry),
 * then the phrase steps, then punctuation and spaces from both ends. Inner hyphens and
 * apostrophes stay.
 */
export function normaliseWord(input: string): string {
  return stripStress(input)
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/^[\p{P}\p{S}\s]+|[\p{P}\p{S}\s]+$/gu, '');
}

/**
 * Key of one word lookup: the word, and the phrase it was tapped from when there was one. Kept
 * apart from cacheKey on purpose, so phrase keys never change because of words.
 */
export function wordKey(p: { targetLang: TargetLang; normalisedText: string; contextKey: string | null }): string {
  const parts = ['word', p.targetLang, 'en', p.normalisedText, p.contextKey ?? '', String(WORD_PROMPT_VERSION), TEXT_MODEL];
  return createHash('sha256').update(parts.join('|')).digest('hex');
}

/** Key of one word's clip. No context part: one clip serves the word in every phrase. */
export function wordAudioKey(p: { targetLang: TargetLang; normalisedPlain: string }): string {
  const parts = ['word-audio', p.targetLang, p.normalisedPlain, VOICE, TTS_MODEL, AUDIO_FORMAT];
  return createHash('sha256').update(parts.join('|')).digest('hex');
}
