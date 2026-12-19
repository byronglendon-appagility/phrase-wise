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

// The only profile shape the rules accept.
const newProfile = () => ({ learnerName: 'Test', slowRate: 0.8, activeLang: 'de', updatedAt: Timestamp.now() });

// The fields the old app wrote, refused since the cleanup release.
const legacyProfile = () => ({
  learnerName: 'Test',
  defaultTargetLang: 'ru',
  defaultRegister: 'formal',
  slowRate: 0.8,
  show: { cyrillic: true, transliteration: true, respelling: true },
  updatedAt: Timestamp.now()
});

const langSettings = () => ({
  register: 'formal',
  display: { nativeScript: true, romanisation: true, pronunciation: true },
  startedAt: Timestamp.now(),
  lastPractisedAt: null,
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
    await setDoc(doc(db, `words/${KEY}`), { meaning: 'x' });
    await uploadString(ref(ctx.storage(), `audio/words/${KEY}.mp3`), 'audio');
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
  it('refuses all client access to word lookups (they go through /api/word)', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(getDoc(doc(db, `words/${KEY}`)));
    await assertFails(setDoc(doc(db, 'words/new'), { meaning: 'y' }));
    await assertFails(updateDoc(doc(db, `words/${KEY}`), { meaning: 'y' }));
    await assertFails(deleteDoc(doc(db, `words/${KEY}`)));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), `words/${KEY}`)));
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
    await assertSucceeds(setDoc(doc(db, 'users/u1'), newProfile()));
    await assertSucceeds(getDoc(doc(db, 'users/u1')));
  });
  it('refuses writing or reading another user profile', async () => {
    const db = env.authenticatedContext('u2').firestore();
    await assertFails(setDoc(doc(db, 'users/u1'), newProfile()));
    await assertFails(getDoc(doc(db, 'users/u1')));
  });
  it('accepts a normal speed from 0.7 to 1.0, on create and on update, and a profile without one', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertSucceeds(setDoc(doc(db, 'users/u1'), newProfile()));
    await assertSucceeds(setDoc(doc(db, 'users/u1'), { ...newProfile(), normalRate: 0.9 }));
    await assertSucceeds(setDoc(doc(db, 'users/u1'), { ...newProfile(), normalRate: 0.7 }));
    await assertSucceeds(setDoc(doc(db, 'users/u1'), { ...newProfile(), normalRate: 1.0 }));
    await assertSucceeds(updateDoc(doc(db, 'users/u1'), { normalRate: 0.85, updatedAt: Timestamp.now() }));
  });
  it('refuses a normal speed that is too slow, too fast or not a number', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), normalRate: 0.6 }));
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), normalRate: 1.1 }));
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), normalRate: '0.9' }));
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), normalRate: null }));
  });
  it('refuses an oversized name, an extra field and a bad slow rate', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), learnerName: 'x'.repeat(41) }));
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), extra: 1 }));
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), slowRate: 0.2 }));
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), slowRate: 1.5 }));
  });
});

describe('firestore: saved phrases', () => {
  it('lets the owner save, update and delete a valid phrase', async () => {
    const db = env.authenticatedContext('u1').firestore();
    const d = doc(db, `users/u1/langs/ru/saved/${KEY}`);
    await assertSucceeds(setDoc(d, saved()));
    await assertSucceeds(setDoc(d, { ...saved(), status: 'learned', note: 'remember the stress' }));
    await assertSucceeds(deleteDoc(d));
  });
  it('refuses a note over 1000 characters, a bad status and a mismatched key', async () => {
    const db = env.authenticatedContext('u1').firestore();
    const d = doc(db, `users/u1/langs/ru/saved/${KEY}`);
    await assertFails(setDoc(d, { ...saved(), note: 'x'.repeat(1001) }));
    await assertFails(setDoc(d, { ...saved(), status: 'mastered' }));
    await assertFails(setDoc(d, { ...saved(), cacheKey: 'b'.repeat(64) }));
  });
  it('refuses another user reading or writing the library', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), `users/u1/langs/ru/saved/${KEY}`), saved());
    });
    const db = env.authenticatedContext('u2').firestore();
    await assertFails(getDoc(doc(db, `users/u1/langs/ru/saved/${KEY}`)));
    await assertFails(setDoc(doc(db, `users/u1/langs/ru/saved/${KEY}`), saved()));
  });
});

describe('firestore: reviews', () => {
  it('lets the owner append a review and read it', async () => {
    const db = env.authenticatedContext('u1').firestore();
    const d = doc(db, 'users/u1/langs/ru/reviews/r1');
    await assertSucceeds(setDoc(d, review()));
    await assertSucceeds(getDoc(d));
  });
  it('refuses updating or deleting a review', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/u1/langs/ru/reviews/r1'), review());
    });
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(updateDoc(doc(db, 'users/u1/langs/ru/reviews/r1'), { result: 'not_yet' }));
    await assertFails(deleteDoc(doc(db, 'users/u1/langs/ru/reviews/r1')));
  });
  it('refuses a bad result and another user reading', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, 'users/u1/langs/ru/reviews/r2'), { ...review(), result: 'maybe' }));
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/u1/langs/ru/reviews/r1'), review());
    });
    await assertFails(getDoc(doc(env.authenticatedContext('u2').firestore(), 'users/u1/langs/ru/reviews/r1')));
  });
});

describe('storage', () => {
  it('lets a signed-in user read word clips, and nobody else', async () => {
    await assertSucceeds(getBytes(ref(env.authenticatedContext('u2').storage(), `audio/words/${KEY}.mp3`)));
    await assertFails(getBytes(ref(env.unauthenticatedContext().storage(), `audio/words/${KEY}.mp3`)));
  });
  it('refuses a client write of a word clip', async () => {
    await assertFails(uploadString(ref(env.authenticatedContext('u1').storage(), 'audio/words/new.mp3'), 'x'));
  });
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

describe('firestore: profile (current shape only)', () => {
  it('lets the owner write the current profile, with or without an active language', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertSucceeds(setDoc(doc(db, 'users/u1'), newProfile()));
    const { activeLang: _unused, ...without } = newProfile();
    void _unused;
    await assertSucceeds(setDoc(doc(db, 'users/u1'), without));
  });
  it('refuses an unsupported active language and a missing required field', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), activeLang: 'xx' }));
    const { slowRate: _unused, ...without } = newProfile();
    void _unused;
    await assertFails(setDoc(doc(db, 'users/u1'), without));
  });
  it('accepts a speaker gender of female or male, and a profile without one', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertSucceeds(setDoc(doc(db, 'users/u1'), { ...newProfile(), speakerGender: 'female' }));
    await assertSucceeds(setDoc(doc(db, 'users/u1'), { ...newProfile(), speakerGender: 'male' }));
    await assertSucceeds(setDoc(doc(db, 'users/u1'), newProfile()));
  });
  it('refuses any other speaker gender', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), speakerGender: 'other' }));
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), speakerGender: 1 }));
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), speakerGender: null }));
  });
  it('accepts Hindi as the active language', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertSucceeds(setDoc(doc(db, 'users/u1'), { ...newProfile(), activeLang: 'hi' }));
  });
  it('refuses a profile that carries a field the old app wrote', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, 'users/u1'), legacyProfile()));
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), defaultTargetLang: 'ru' }));
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), defaultRegister: 'formal' }));
    await assertFails(setDoc(doc(db, 'users/u1'), { ...newProfile(), show: { cyrillic: true, transliteration: true, respelling: true } }));
  });
});

describe('firestore: Hindi data', () => {
  it('lets the owner keep Hindi settings, a saved phrase and a review under langs/hi', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertSucceeds(setDoc(doc(db, 'users/u1/langs/hi'), langSettings()));
    await assertSucceeds(
      setDoc(doc(db, `users/u1/langs/hi/saved/${KEY}`), {
        ...saved(),
        targetLang: 'hi',
        snapshot: { sourceText: 'Thank you', translation: 'धन्यवाद', transliteration: 'dhanyavaad', respelling: 'dhun-yuh-VAAD' }
      })
    );
    await assertSucceeds(setDoc(doc(db, 'users/u1/langs/hi/reviews/r1'), { ...review(), targetLang: 'hi' }));
  });
  it('still refuses a Hindi phrase saved under another language', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, `users/u1/langs/ru/saved/${KEY}`), { ...saved(), targetLang: 'hi' }));
  });
});

describe('firestore: per-language settings', () => {
  it('lets the owner create and update a language document but not delete it', async () => {
    const db = env.authenticatedContext('u1').firestore();
    const d = doc(db, 'users/u1/langs/ru');
    await assertSucceeds(setDoc(d, langSettings()));
    await assertSucceeds(setDoc(d, { ...langSettings(), register: 'informal', lastPractisedAt: Timestamp.now() }));
    await assertFails(deleteDoc(d));
  });
  it('refuses an unsupported language, a bad register, an extra field and a bad display value', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, 'users/u1/langs/xx'), langSettings()));
    await assertFails(setDoc(doc(db, 'users/u1/langs/ru'), { ...langSettings(), register: 'casual' }));
    await assertFails(setDoc(doc(db, 'users/u1/langs/ru'), { ...langSettings(), extra: 1 }));
    await assertFails(setDoc(doc(db, 'users/u1/langs/ru'), { ...langSettings(), display: { nativeScript: true } }));
  });
  it('refuses another user reading or writing it', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/u1/langs/ru'), langSettings());
    });
    const db = env.authenticatedContext('u2').firestore();
    await assertFails(getDoc(doc(db, 'users/u1/langs/ru')));
    await assertFails(setDoc(doc(db, 'users/u1/langs/ru'), langSettings()));
  });
});

describe('firestore: per-language saved phrases', () => {
  it('lets the owner save, update (including lastResult) and delete under the matching language', async () => {
    const db = env.authenticatedContext('u1').firestore();
    const d = doc(db, `users/u1/langs/ru/saved/${KEY}`);
    await assertSucceeds(setDoc(d, { ...saved(), lastResult: null }));
    await assertSucceeds(setDoc(d, { ...saved(), lastResult: 'not_yet', lastPractisedAt: Timestamp.now() }));
    await assertSucceeds(setDoc(d, saved())); // a document without lastResult is legal
    await assertSucceeds(deleteDoc(d));
  });
  it('refuses a phrase whose targetLang does not match the path, and an unsupported language path', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, `users/u1/langs/de/saved/${KEY}`), saved())); // saved() is Russian
    await assertSucceeds(setDoc(doc(db, `users/u1/langs/de/saved/${KEY}`), { ...saved(), targetLang: 'de' }));
    await assertFails(setDoc(doc(db, `users/u1/langs/xx/saved/${KEY}`), { ...saved(), targetLang: 'xx' }));
  });
  it('refuses a bad lastResult, a bad status and a mismatched key', async () => {
    const db = env.authenticatedContext('u1').firestore();
    const d = doc(db, `users/u1/langs/ru/saved/${KEY}`);
    await assertFails(setDoc(d, { ...saved(), lastResult: 'maybe' }));
    await assertFails(setDoc(d, { ...saved(), status: 'mastered' }));
    await assertFails(setDoc(d, { ...saved(), cacheKey: 'b'.repeat(64) }));
  });
  it('refuses another user reading or writing the library', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), `users/u1/langs/ru/saved/${KEY}`), saved());
    });
    const db = env.authenticatedContext('u2').firestore();
    await assertFails(getDoc(doc(db, `users/u1/langs/ru/saved/${KEY}`)));
    await assertFails(setDoc(doc(db, `users/u1/langs/ru/saved/${KEY}`), saved()));
  });
  it('refuses the old flat library: create, read and delete', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), `users/u1/saved/${KEY}`), saved());
    });
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, `users/u1/saved/${'b'.repeat(64)}`), { ...saved(), cacheKey: 'b'.repeat(64) }));
    await assertFails(getDoc(doc(db, `users/u1/saved/${KEY}`)));
    await assertFails(deleteDoc(doc(db, `users/u1/saved/${KEY}`)));
  });
});

describe('firestore: per-language reviews', () => {
  it('lets the owner append and read a review under the matching language', async () => {
    const db = env.authenticatedContext('u1').firestore();
    const d = doc(db, 'users/u1/langs/ru/reviews/r1');
    await assertSucceeds(setDoc(d, review()));
    await assertSucceeds(getDoc(d));
  });
  it('refuses a review whose targetLang does not match the path', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, 'users/u1/langs/de/reviews/r1'), review())); // review() is Russian
  });
  it('refuses updating or deleting a review, and another user reading', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/u1/langs/ru/reviews/r1'), review());
    });
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(updateDoc(doc(db, 'users/u1/langs/ru/reviews/r1'), { result: 'not_yet' }));
    await assertFails(deleteDoc(doc(db, 'users/u1/langs/ru/reviews/r1')));
    await assertFails(getDoc(doc(env.authenticatedContext('u2').firestore(), 'users/u1/langs/ru/reviews/r1')));
  });
  it('refuses the old flat history: create and read', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/u1/reviews/r1'), review());
    });
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(setDoc(doc(db, 'users/u1/reviews/r9'), review()));
    await assertFails(getDoc(doc(db, 'users/u1/reviews/r1')));
  });
});
