// Security rules tests (acceptance criterion 12). Run with `npm run test:rules`, which starts
// the Firestore and Storage emulators. The project id starts with "demo-" so nothing can touch
// the real project.
import { after, before, beforeEach, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment
} from '@firebase/rules-unit-testing';
import { Timestamp, deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { getBytes, ref, uploadString } from 'firebase/storage';
// The rules-testing library builds its Storage context from the compat SDK, which must be loaded.
import 'firebase/compat/storage';

let env: RulesTestEnvironment;

const KEY = 'a'.repeat(64);

const profile = () => ({
  learnerName: 'Test',
  defaultTargetLang: 'ru',
  defaultRegister: 'formal',
  slowRate: 0.8,
  show: { cyrillic: true, transliteration: true, respelling: true },
  updatedAt: Timestamp.now()
});

const saved = () => ({
  cacheKey: KEY,
  scope: 'private',
  targetLang: 'ru',
  register: 'formal',
  snapshot: { sourceText: 'Thank you', translation: 'Спаси́бо', transliteration: 'Spasibo', respelling: 'spuh-SEE-buh' },
  audioPath: `audio/u1/${KEY}.mp3`,
  status: 'practising',
  note: '',
  savedAt: Timestamp.now(),
  lastPractisedAt: null
});

const review = () => ({
  cacheKey: KEY,
  targetLang: 'ru',
  result: 'got_it',
  mode: 'flashcard',
  at: Timestamp.now()
});

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-phrase-wise',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    storage: { rules: readFileSync('storage.rules', 'utf8') }
  });
});

after(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.clearStorage();
  // Seed server-written data, as the Admin SDK would.
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, `phrases/${KEY}`), { translation: 'x' });
    await setDoc(doc(db, `users/u1/phrases/${KEY}`), { translation: 'x' });
    await setDoc(doc(db, 'users/u1/usage/2026-12-06'), { count: 1 });
    await setDoc(doc(db, 'usage/2026-12-06'), { count: 1 });
    await uploadString(ref(ctx.storage(), `audio/shared/${KEY}.mp3`), 'audio');
    await uploadString(ref(ctx.storage(), `audio/u1/${KEY}.mp3`), 'audio');
  });
});

describe('firestore: shared phrases and server-only paths', () => {
  it('lets a signed-in user read shared phrases', async () => {
    await assertSucceeds(getDoc(doc(env.authenticatedContext('u2').firestore(), `phrases/${KEY}`)));
  });
  it('refuses a signed-out read of shared phrases', async () => {
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), `phrases/${KEY}`)));
  });
  it('refuses a client write to shared phrases', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, 'phrases/new'), { translation: 'y' }));
    await assertFails(updateDoc(doc(db, `phrases/${KEY}`), { translation: 'y' }));
    await assertFails(deleteDoc(doc(db, `phrases/${KEY}`)));
  });
  it('lets the owner read but not write their private phrases', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertSucceeds(getDoc(doc(db, `users/u1/phrases/${KEY}`)));
    await assertFails(setDoc(doc(db, 'users/u1/phrases/new'), { translation: 'y' }));
    await assertFails(updateDoc(doc(db, `users/u1/phrases/${KEY}`), { translation: 'y' }));
  });
  it('refuses another user reading private phrases', async () => {
    await assertFails(getDoc(doc(env.authenticatedContext('u2').firestore(), `users/u1/phrases/${KEY}`)));
  });
  it('refuses all client access to usage counters', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(getDoc(doc(db, 'users/u1/usage/2026-12-06')));
    await assertFails(setDoc(doc(db, 'users/u1/usage/2026-12-06'), { count: 0 }));
    await assertFails(getDoc(doc(db, 'usage/2026-12-06')));
    await assertFails(setDoc(doc(db, 'usage/2026-12-06'), { count: 0 }));
  });
});

describe('firestore: profile', () => {
  it('lets the owner write a valid profile and read it back', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertSucceeds(setDoc(doc(db, 'users/u1'), profile()));
    await assertSucceeds(getDoc(doc(db, 'users/u1')));
  });
  it('refuses writing or reading another user profile', async () => {
    const db = env.authenticatedContext('u2').firestore();
    await assertFails(setDoc(doc(db, 'users/u1'), profile()));
    await assertFails(getDoc(doc(db, 'users/u1')));
  });
  it('refuses an oversized name, an extra field and a bad slow rate', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, 'users/u1'), { ...profile(), learnerName: 'x'.repeat(41) }));
    await assertFails(setDoc(doc(db, 'users/u1'), { ...profile(), extra: 1 }));
    await assertFails(setDoc(doc(db, 'users/u1'), { ...profile(), slowRate: 0.2 }));
    await assertFails(setDoc(doc(db, 'users/u1'), { ...profile(), slowRate: 1.5 }));
  });
});

describe('firestore: saved phrases', () => {
  it('lets the owner save, update and delete a valid phrase', async () => {
    const db = env.authenticatedContext('u1').firestore();
    const d = doc(db, `users/u1/saved/${KEY}`);
    await assertSucceeds(setDoc(d, saved()));
    await assertSucceeds(setDoc(d, { ...saved(), status: 'learned', note: 'remember the stress' }));
    await assertSucceeds(deleteDoc(d));
  });
  it('refuses a note over 1000 characters, a bad status and a mismatched key', async () => {
    const db = env.authenticatedContext('u1').firestore();
    const d = doc(db, `users/u1/saved/${KEY}`);
    await assertFails(setDoc(d, { ...saved(), note: 'x'.repeat(1001) }));
    await assertFails(setDoc(d, { ...saved(), status: 'mastered' }));
    await assertFails(setDoc(d, { ...saved(), cacheKey: 'b'.repeat(64) }));
  });
  it('refuses another user reading or writing the library', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), `users/u1/saved/${KEY}`), saved());
    });
    const db = env.authenticatedContext('u2').firestore();
    await assertFails(getDoc(doc(db, `users/u1/saved/${KEY}`)));
    await assertFails(setDoc(doc(db, `users/u1/saved/${KEY}`), saved()));
  });
});

describe('firestore: reviews', () => {
  it('lets the owner append a review and read it', async () => {
    const db = env.authenticatedContext('u1').firestore();
    const d = doc(db, 'users/u1/reviews/r1');
    await assertSucceeds(setDoc(d, review()));
    await assertSucceeds(getDoc(d));
  });
  it('refuses updating or deleting a review', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/u1/reviews/r1'), review());
    });
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(updateDoc(doc(db, 'users/u1/reviews/r1'), { result: 'not_yet' }));
    await assertFails(deleteDoc(doc(db, 'users/u1/reviews/r1')));
  });
  it('refuses a bad result and another user reading', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, 'users/u1/reviews/r2'), { ...review(), result: 'maybe' }));
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/u1/reviews/r1'), review());
    });
    await assertFails(getDoc(doc(env.authenticatedContext('u2').firestore(), 'users/u1/reviews/r1')));
  });
});

describe('storage', () => {
  it('lets a signed-in user read shared audio, and refuses a signed-out read', async () => {
    await assertSucceeds(getBytes(ref(env.authenticatedContext('u2').storage(), `audio/shared/${KEY}.mp3`)));
    await assertFails(getBytes(ref(env.unauthenticatedContext().storage(), `audio/shared/${KEY}.mp3`)));
  });
  it('lets the owner read their audio and refuses another user', async () => {
    await assertSucceeds(getBytes(ref(env.authenticatedContext('u1').storage(), `audio/u1/${KEY}.mp3`)));
    await assertFails(getBytes(ref(env.authenticatedContext('u2').storage(), `audio/u1/${KEY}.mp3`)));
  });
  it('refuses every client write, including to the own audio folder', async () => {
    const storage = env.authenticatedContext('u1').storage();
    await assertFails(uploadString(ref(storage, 'audio/shared/new.mp3'), 'x'));
    await assertFails(uploadString(ref(storage, 'audio/u1/new.mp3'), 'x'));
    await assertFails(uploadString(ref(storage, 'elsewhere/new.txt'), 'x'));
  });
});
