import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import type { Review } from '../types';

/** Append a review to the history and mark the saved phrase as practised, in one write. */
export function recordReview(uid: string, r: Omit<Review, 'at'>): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(collection(db, 'users', uid, 'reviews')), { ...r, at: serverTimestamp() });
  batch.update(doc(db, 'users', uid, 'saved', r.cacheKey), { lastPractisedAt: serverTimestamp() });
  return batch.commit();
}
