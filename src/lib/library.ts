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
import { cacheClip, uncacheClip } from './audio';
import { db } from './firebase';
import type { ToastData } from '../components/Toast';
import type { PhraseData, SavedPhrase, SavedStatus, Scope, TargetLang } from '../types';

// Each language has its own library path, so a screen can only ever read one language's phrases.
function savedRef(uid: string, lang: TargetLang, key: string) {
  return doc(db, 'users', uid, 'langs', lang, 'saved', key);
}

/** Save a phrase to the library. A small snapshot is kept so the text still shows offline. */
export function savePhrase(
  uid: string,
  key: string,
  scope: Scope,
  p: PhraseData,
  status: SavedStatus = 'practising'
): Promise<void> {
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
    status,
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

/** How long the Undo stays on screen after a phrase is removed. */
const UNDO_MS = 5000;

/**
 * Remove a phrase and offer Undo. Shared by the Library and the Say result card so both behave the
 * same. The offline copy of the clip is only dropped once Undo is no longer possible.
 */
export async function removeWithUndo(
  uid: string,
  item: SavedPhrase,
  showToast: (toast: Omit<ToastData, 'id'>) => void,
  onError: (message: string) => void
): Promise<void> {
  await removeSaved(uid, item.targetLang, item.cacheKey);
  showToast({
    message: 'Removed from your library',
    ms: UNDO_MS,
    action: {
      label: 'Undo',
      run: () => {
        restoreSaved(uid, item).catch(() => onError('Could not put that phrase back. Please try again.'));
      }
    },
    onExpire: () => {
      void uncacheClip(item.audioPath).catch(() => undefined);
    }
  });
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
