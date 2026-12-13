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
import type { PhraseData, SavedPhrase, Scope } from '../types';

function savedRef(uid: string, key: string) {
  return doc(db, 'users', uid, 'saved', key);
}

/** Save a phrase to the library. A small snapshot is kept so the text still shows offline. */
export function savePhrase(uid: string, key: string, scope: Scope, p: PhraseData): Promise<void> {
  // Keep the clip for offline play without making the save wait for it. If this fails, the
  // library screen tries again the next time it loads.
  void cacheClip(p.audioPath).catch(() => undefined);
  return setDoc(savedRef(uid, key), {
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
    lastPractisedAt: null
  });
}

export function updateSaved(
  uid: string,
  key: string,
  patch: Partial<Pick<SavedPhrase, 'status' | 'note'>>
): Promise<void> {
  return updateDoc(savedRef(uid, key), patch);
}

export function removeSaved(uid: string, key: string): Promise<void> {
  return deleteDoc(savedRef(uid, key));
}

/** Live library, newest first. Renders from the local cache when offline. */
export function watchLibrary(
  uid: string,
  cb: (items: SavedPhrase[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'users', uid, 'saved'), orderBy('savedAt', 'desc'));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => d.data({ serverTimestamps: 'estimate' }) as SavedPhrase)), onError);
}
