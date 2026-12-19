import type { KeyValueStore } from './install';
import type { WordResponse } from '../types';

export interface TextPart {
  text: string;
  word: boolean;
}

// A word is a run of letters and combining marks. The Russian stress accent (U+0301) and the Hindi vowel
// signs are marks, so each stays on its own word. \w and \b are ASCII-only and would cut Cyrillic and
// Devanagari in pieces. Zero-width joiners sit inside some Devanagari words. An inner hyphen or
// apostrophe keeps a word whole (по-русски, Mutter-Kind).
const WORD = /[\p{L}\p{M}‌‍]+(?:[-'’][\p{L}\p{M}‌‍]+)*/gu;

/** Cut text into words and the punctuation and spaces between them. Joining the parts gives the text back exactly. */
export function splitWords(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(WORD)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index), word: false });
    parts.push({ text: m[0], word: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), word: false });
  return parts;
}

/** The words of a text, in order. */
export function wordsOf(text: string): string[] {
  return splitWords(text)
    .filter((p) => p.word)
    .map((p) => p.text);
}

/** Without the Russian stress accent. What the learner edits, and what goes to the server. */
export function plainWord(word: string): string {
  return word.normalize('NFD').replace(/́/gu, '').normalize('NFC');
}

/** The key of one lookup in the session cache. The server keeps its own cache; this one saves the round trip. */
export function lookupKey(lang: string, text: string, contextKey: string | undefined): string {
  return `${lang}|${plainWord(text).trim().toLowerCase()}|${contextKey ?? ''}`;
}

const session = new Map<string, WordResponse>();

export function cachedWord(key: string): WordResponse | undefined {
  return session.get(key);
}

export function rememberWord(key: string, value: WordResponse): void {
  session.set(key, value);
}

export const WORD_HINT_KEY = 'word-hint-seen';

/** True once the learner has opened a lookup, so the "tap any word" hint is shown until then. */
export function hintSeen(store: KeyValueStore): boolean {
  try {
    return store.getItem(WORD_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function markHintSeen(store: KeyValueStore): void {
  try {
    store.setItem(WORD_HINT_KEY, '1');
  } catch {
    // Storage is blocked: the hint simply shows again next time.
  }
}
