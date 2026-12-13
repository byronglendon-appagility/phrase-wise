import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { CAP_TIMEZONE, GLOBAL_DAILY_CAP, USER_DAILY_CAP } from './config.js';

/** The calendar day in Pacific/Auckland as YYYY-MM-DD. Both counters reset at its midnight. */
export function dayKey(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: CAP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);
}

export type CapResult = { ok: true } | { ok: false; capScope: 'user' | 'global' };

/**
 * Check both caps before generating. A few requests in flight at once can overshoot by at
 * most the number in flight: the owner accepted this instead of a transaction marker.
 */
export async function checkCaps(uid: string, day: string): Promise<CapResult> {
  const db = getFirestore();
  const [userSnap, globalSnap] = await Promise.all([
    db.doc(`users/${uid}/usage/${day}`).get(),
    db.doc(`usage/${day}`).get()
  ]);
  const userCount = (userSnap.get('count') as number | undefined) ?? 0;
  const globalCount = (globalSnap.get('count') as number | undefined) ?? 0;
  if (globalCount >= GLOBAL_DAILY_CAP) return { ok: false, capScope: 'global' };
  if (userCount >= USER_DAILY_CAP) return { ok: false, capScope: 'user' };
  return { ok: true };
}

/** Count one successful generation against both caps, in one batch. */
export async function recordGeneration(uid: string, day: string): Promise<void> {
  const db = getFirestore();
  const batch = db.batch();
  const bump = { count: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp() };
  batch.set(db.doc(`users/${uid}/usage/${day}`), bump, { merge: true });
  batch.set(db.doc(`usage/${day}`), bump, { merge: true });
  await batch.commit();
}
