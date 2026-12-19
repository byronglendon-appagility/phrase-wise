import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import type { PhraseData, Scope, TargetLang, WordResult } from './types.js';

type StoredPhrase = Omit<PhraseData, 'audioPath' | 'scope'>;

function docPath(scope: Scope, uid: string | null, key: string): string {
  return scope === 'shared' ? `phrases/${key}` : `users/${uid ?? ''}/phrases/${key}`;
}

export function audioPathFor(scope: Scope, uid: string | null, key: string): string {
  return scope === 'shared' ? `audio/shared/${key}.mp3` : `audio/${uid ?? ''}/${key}.mp3`;
}

export async function readPhrase(
  scope: Scope,
  uid: string | null,
  key: string
): Promise<PhraseData | null> {
  const snap = await getFirestore().doc(docPath(scope, uid, key)).get();
  if (!snap.exists) return null;
  const { createdAt: _createdAt, ...rest } = snap.data() as PhraseData & { createdAt: Timestamp };
  return rest;
}

/**
 * Write the clip, then the document. The document is created, never overwritten: if it
 * already exists (two requests raced), the existing one is returned and nothing is lost.
 * The clip path is the cache key, so a race cannot make a second file either.
 */
export async function writePhrase(
  scope: Scope,
  uid: string | null,
  key: string,
  data: StoredPhrase,
  mp3: Buffer
): Promise<PhraseData> {
  const audioPath = audioPathFor(scope, uid, key);
  await getStorage()
    .bucket()
    .file(audioPath)
    .save(mp3, {
      contentType: 'audio/mpeg',
      resumable: false,
      metadata: { cacheControl: 'public, max-age=31536000, immutable' }
    });

  const phrase: PhraseData = { ...data, scope, audioPath };
  try {
    await getFirestore()
      .doc(docPath(scope, uid, key))
      .create({ ...phrase, createdAt: Timestamp.now() });
    return phrase;
  } catch (err: unknown) {
    const existing = await readPhrase(scope, uid, key);
    if (existing) return existing;
    throw err;
  }
}

export function wordAudioPath(audioKey: string): string {
  return `audio/words/${audioKey}.mp3`;
}

export async function wordAudioExists(audioPath: string): Promise<boolean> {
  const [exists] = await getStorage().bucket().file(audioPath).exists();
  return exists;
}

/** Same save options as a phrase clip. The path is the key, so a race writes the same bytes to the same file. */
export async function writeWordAudio(audioPath: string, mp3: Buffer): Promise<void> {
  await getStorage()
    .bucket()
    .file(audioPath)
    .save(mp3, {
      contentType: 'audio/mpeg',
      resumable: false,
      metadata: { cacheControl: 'public, max-age=31536000, immutable' }
    });
}

/** What is stored beside a word's result. The context sentence is never stored, only its phrase key. */
export interface StoredWordMeta {
  targetLang: TargetLang;
  normalisedText: string;
  contextKey: string | null;
  textModel: string;
  promptVersion: number;
}

export async function readWord(key: string): Promise<WordResult | null> {
  const snap = await getFirestore().doc(`words/${key}`).get();
  if (!snap.exists) return null;
  const d = snap.data() as WordResult;
  return {
    word: d.word,
    wordPlain: d.wordPlain,
    transliteration: d.transliteration,
    meaning: d.meaning,
    lemma: d.lemma,
    lemmaMeaning: d.lemmaMeaning,
    grammar: d.grammar,
    inContext: d.inContext
  };
}

/** Created, never overwritten: if two requests raced, the first document wins and is returned. */
export async function writeWord(key: string, result: WordResult, meta: StoredWordMeta): Promise<WordResult> {
  try {
    await getFirestore()
      .doc(`words/${key}`)
      .create({ ...result, ...meta, createdAt: Timestamp.now() });
    return result;
  } catch (err: unknown) {
    const existing = await readWord(key);
    if (existing) return existing;
    throw err;
  }
}
