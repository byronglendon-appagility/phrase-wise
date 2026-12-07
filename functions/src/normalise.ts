import { createHash } from 'node:crypto';
import {
  AUDIO_FORMAT,
  PROMPT_VERSION,
  SOURCE_LANG,
  TEXT_MODEL,
  TTS_MODEL,
  VOICE
} from './config.js';
import type { Register, TargetLang } from './types.js';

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
 * Cache key: SHA-256 of nine parts. Any change to the models, voice, prompt version or
 * audio format makes new keys (Docs/data-model.md).
 */
export function cacheKey(p: {
  targetLang: TargetLang;
  normalisedText: string;
  register: Register;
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
