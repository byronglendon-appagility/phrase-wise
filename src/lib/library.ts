import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe
} from 'firebase/firestore';
import { cacheClip } from './audio';
import { db } from './firebase';
import type { PhraseData, SavedPhrase, Scope, TargetLang } from '../types';

// Each language has its own library path, so a screen can only ever read one language's phrases.
function savedRef(uid: string, lang: TargetLang, key: string) {
  return doc(db, 'users', uid, 'langs', lang, 'saved', key);
}

/** Save a phrase to the library. A small snapshot is kept so the text still shows offline. */
export function savePhrase(uid: string, key: string, scope: Scope, p: PhraseData): Promise<void> {
  // The library is the phrase's own language, which is also the language of the path.
  // Keep the clip for offline play without making the save wait for it. If this fails, the
  // library screen tries again the next time it loads.
  void cacheClip(p.audioPath).catch(() => undefined);
  return setDoc(savedRef(uid, p.targetLang, key), {
    cacheKey: key,
    scope,
    targetLang: p.targetLang,
    register: p.register,
    snapshot: {
      sourceText: p.sourceText,
      translation: p.translation,
      transliteration: p.transliteration,
      respelling: p.respelling
    },
    audioPath: p.audioPath,
    status: 'practising',
    note: '',
    savedAt: serverTimestamp(),
    lastPractisedAt: null,
    lastResult: null
  });
}

export function updateSaved(
  uid: string,
  lang: TargetLang,
  key: string,
  patch: Partial<Pick<SavedPhrase, 'status' | 'note'>>
): Promise<void> {
  return updateDoc(savedRef(uid, lang, key), patch);
}

export function removeSaved(uid: string, lang: TargetLang, key: string): Promise<void> {
  return deleteDoc(savedRef(uid, lang, key));
}

/** Put a removed phrase back exactly as it was (the Undo after Remove), keeping its original save date. */
export function restoreSaved(uid: string, item: SavedPhrase): Promise<void> {
  return setDoc(savedRef(uid, item.targetLang, item.cacheKey), item);
}

/** Live library, newest first. Renders from the local cache when offline. */
export function watchLibrary(
  uid: string,
  lang: TargetLang,
  cb: (items: SavedPhrase[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'users', uid, 'langs', lang, 'saved'), orderBy('savedAt', 'desc'));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => d.data({ serverTimestamps: 'estimate' }) as SavedPhrase)), onError);
}
