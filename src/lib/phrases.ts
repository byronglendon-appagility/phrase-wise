import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase';
import type { PhraseDoc, Scope } from '../types';

/** Read one generated phrase. Shared phrases are readable by any signed-in user, private ones by their owner. */
export async function getPhrase(scope: Scope, uid: string, key: string): Promise<PhraseDoc | null> {
  const ref = scope === 'shared' ? doc(db, 'phrases', key) : doc(db, 'users', uid, 'phrases', key);
  const snap = await getDoc(ref);
  return snap.exists() ? (snap.data() as PhraseDoc) : null;
}
