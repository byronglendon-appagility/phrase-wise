import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import type { Review, TargetLang } from '../types';

/**
 * Append a review to the language's history and, in the same write, record on the saved phrase and
 * on the language when it was last practised and how it went (so Practise and Library never have to
 * read the history).
 */
export function recordReview(uid: string, lang: TargetLang, r: Omit<Review, 'at' | 'targetLang'>): Promise<void> {
  const batch = writeBatch(db);
  const langPath = ['users', uid, 'langs', lang] as const;
  batch.set(doc(collection(db, ...langPath, 'reviews')), { ...r, targetLang: lang, at: serverTimestamp() });
  batch.update(doc(db, ...langPath, 'saved', r.cacheKey), { lastPractisedAt: serverTimestamp(), lastResult: r.result });
  batch.update(doc(db, ...langPath), { lastPractisedAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return batch.commit();
}
