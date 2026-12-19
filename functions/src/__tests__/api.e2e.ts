// End-to-end test of POST /api/phrase in the local emulators. Run it from the repo root with
// `npm run test:api`. Auth, Firestore, Storage and the function run in emulators with the
// fake project id demo-phrase-wise and fake test emails. Only the Vertex and Cloud TTS calls
// are real (a few fractions of a cent), through the isolated phrase-api credentials.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey } from '../caps.js';
import { cacheKey, normaliseText, wordAudioKey, wordKey } from '../normalise.js';

const PROJECT = 'demo-phrase-wise';
const AUTH = 'http://127.0.0.1:9190';
const FIRESTORE = 'http://127.0.0.1:8290';
const API = 'http://127.0.0.1:5190/demo-phrase-wise/australia-southeast1/api/api/phrase';
const WORD_API = 'http://127.0.0.1:5190/demo-phrase-wise/australia-southeast1/api/api/word';
const WORD_AUDIO_API = 'http://127.0.0.1:5190/demo-phrase-wise/australia-southeast1/api/api/word/audio';
const HEALTH = 'http://127.0.0.1:5190/demo-phrase-wise/australia-southeast1/api/api/health';
const ALLOWED = 'allowed@example.test';
const COMPANY = 'someone@company.test';
const STRANGER = 'stranger@example.org';

interface TestUser {
  uid: string;
  token: string;
}

async function json(res: Response): Promise<Record<string, unknown>> {
  return (await res.json()) as Record<string, unknown>;
}

/** Create an Auth emulator user, mark the email verified, and return a fresh ID token. */
async function makeUser(email: string): Promise<TestUser> {
  const password = 'test-password-123';
  const signUp = await json(
    await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true })
    })
  );
  const uid = String(signUp.localId);
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ localId: uid, emailVerified: true })
  });
  const signIn = await json(
    await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true })
    })
  );
  return { uid, token: String(signIn.idToken) };
}

function post(token: string | null, body: unknown, raw = false): Promise<Response> {
  return fetch(API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: raw ? String(body) : JSON.stringify(body)
  });
}

/** Write a Firestore document through the emulator's admin access (bypasses rules). */
async function seed(path: string, fields: Record<string, string | number | boolean>): Promise<void> {
  const encoded: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    encoded[k] =
      typeof v === 'string'
        ? { stringValue: v }
        : typeof v === 'boolean'
          ? { booleanValue: v }
          : { integerValue: String(v) };
  }
  const res = await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: encoded })
  });
  assert.equal(res.status, 200, `seed ${path} failed`);
}

async function readCount(path: string, field = 'count'): Promise<number> {
  const res = await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, {
    headers: { Authorization: 'Bearer owner' }
  });
  if (res.status === 404) return 0;
  const d = (await res.json()) as { fields?: Record<string, { integerValue?: string }> };
  return Number(d.fields?.[field]?.integerValue ?? 0);
}

let allowed: TestUser;
let company: TestUser;
let stranger: TestUser;

before(async () => {
  allowed = await makeUser(ALLOWED);
  company = await makeUser(COMPANY);
  stranger = await makeUser(STRANGER);
});

after(() => {
  // Nothing to clean up: the emulators are discarded when the run ends.
});

describe('health', () => {
  it('answers without sign-in', async () => {
    const res = await fetch(HEALTH);
    assert.equal(res.status, 200);
    assert.deepEqual(await json(res), { ok: true });
  });
});

describe('sign-in and validation', () => {
  it('refuses a missing or garbage token with 401', async () => {
    assert.equal((await post(null, { text: 'Hi', targetLang: 'ru', register: 'formal' })).status, 401);
    assert.equal((await post('garbage', { text: 'Hi', targetLang: 'ru', register: 'formal' })).status, 401);
  });
  it('refuses bad input with 400 and a clear error code', async () => {
    const bad = [
      { text: '', targetLang: 'ru', register: 'formal' },
      { text: 'x'.repeat(201), targetLang: 'ru', register: 'formal' },
      { text: 'Hi', targetLang: 'fr', register: 'formal' },
      { text: 'Hi', targetLang: 'ru', register: 'casual' },
      {}
    ];
    for (const body of bad) {
      const res = await post(allowed.token, body);
      assert.equal(res.status, 400);
      assert.equal((await json(res)).error, 'invalid');
    }
    assert.equal((await post(allowed.token, '{not json', true)).status, 400);
  });
});

describe('allow-list', () => {
  it('refuses to generate for a signed-in user who is not on the list (403)', async () => {
    const res = await post(stranger.token, { text: 'Where is the pharmacy?', targetLang: 'de', register: 'formal' });
    assert.equal(res.status, 403);
    assert.equal((await json(res)).error, 'not_allowed');
  });
  it('serves a cached shared phrase to any signed-in user, even one not on the list', async () => {
    const text = 'Where is the toilet?';
    const key = cacheKey({ targetLang: 'de', normalisedText: normaliseText(text), register: 'formal' });
    await seed(`phrases/${key}`, {
      sourceText: text,
      translation: 'Wo ist die Toilette?',
      scope: 'shared',
      audioPath: `audio/shared/${key}.mp3`
    });
    const res = await post(stranger.token, { text, targetLang: 'de', register: 'formal' });
    assert.equal(res.status, 200);
    const body = await json(res);
    assert.equal(body.cached, true);
    assert.equal(body.scope, 'shared');
    assert.equal(body.cacheKey, key);
  });
});

describe('generation, caching and caps (uses the real Vertex and TTS APIs once)', () => {
  const text = 'Thank you';
  const day = dayKey(new Date());
  let firstKey = '';

  it('generates a new phrase for an allowed user, privately, and counts it', async () => {
    const res = await post(allowed.token, { text, targetLang: 'ru', register: 'formal' });
    assert.equal(res.status, 200, JSON.stringify(await res.clone().json()));
    const body = await json(res);
    assert.equal(body.cached, false);
    assert.equal(body.scope, 'private');
    firstKey = String(body.cacheKey);
    const phrase = body.phrase as Record<string, unknown>;
    assert.match(String(phrase.translation), /[А-Яа-яЁё]/u);
    assert.equal(phrase.translationPlain, String(phrase.translation).normalize('NFD').replace(/́/gu, '').normalize('NFC'));
    assert.equal(phrase.audioFormat, 'mp3');
    assert.equal(phrase.textModel, 'gemini-3.8-flash');
    assert.equal(phrase.ttsModel, 'gemini-2.5-flash-tts');
    assert.equal(String(phrase.audioPath), `audio/${allowed.uid}/${firstKey}.mp3`);
    assert.equal(await readCount(`users/${allowed.uid}/usage/${day}`), 1);
    assert.equal(await readCount(`usage/${day}`), 1);
  });

  it('returns the same phrase from cache, for other spellings too, without counting again', async () => {
    for (const variant of ['Thank you', 'thank you.', 'THANK YOU!', '  thank   you ']) {
      const res = await post(allowed.token, { text: variant, targetLang: 'ru', register: 'formal' });
      assert.equal(res.status, 200);
      const body = await json(res);
      assert.equal(body.cached, true, `"${variant}" should hit the cache`);
      assert.equal(body.cacheKey, firstKey);
    }
    assert.equal(await readCount(`users/${allowed.uid}/usage/${day}`), 1);
    assert.equal(await readCount(`usage/${day}`), 1);
  });

  it('keeps a typed phrase private: another allowed user does not see it as cached', async () => {
    // company.test is on the allow-list. Reaching the cap check proves it was a cache miss.
    await seed(`users/${company.uid}/usage/${day}`, { count: 40 });
    const res = await post(company.token, { text, targetLang: 'ru', register: 'formal' });
    assert.equal(res.status, 429);
    assert.equal((await json(res)).capScope, 'user');
  });

  it('refuses at the per-user cap with 429, and still serves cached phrases', async () => {
    await seed(`users/${allowed.uid}/usage/${day}`, { count: 40 });
    const fresh = await post(allowed.token, { text: 'Good evening', targetLang: 'ru', register: 'formal' });
    assert.equal(fresh.status, 429);
    const body = await json(fresh);
    assert.equal(body.error, 'cap');
    assert.equal(body.capScope, 'user');
    assert.equal(body.day, day);
    const cached = await post(allowed.token, { text, targetLang: 'ru', register: 'formal' });
    assert.equal(cached.status, 200);
    assert.equal((await json(cached)).cached, true);
  });

  it('refuses at the global cap with 429 for everyone', async () => {
    await seed(`usage/${day}`, { count: 100 });
    await seed(`users/${allowed.uid}/usage/${day}`, { count: 0 });
    const res = await post(allowed.token, { text: 'Good night', targetLang: 'de', register: 'formal' });
    assert.equal(res.status, 429);
    assert.equal((await json(res)).capScope, 'global');
  });
});

function postTo(url: string, token: string | null, body: unknown): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body)
  });
}

describe('POST /api/word and /api/word/audio (one real lookup and one real clip)', () => {
  const day = dayKey(new Date());
  const phraseText = 'Could you help me, please?';
  const phraseKey = cacheKey({ targetLang: 'ru', normalisedText: normaliseText(phraseText), register: 'formal' });
  const plainKey = wordKey({ targetLang: 'ru', normalisedText: 'помочь', contextKey: null });
  const inPhraseKey = wordKey({ targetLang: 'ru', normalisedText: 'помочь', contextKey: phraseKey });
  const context = { cacheKey: phraseKey, scope: 'shared' };

  const resetUsage = async (): Promise<void> => {
    await seed(`users/${allowed.uid}/usage/${day}`, { count: 0, words: 0 });
    await seed(`usage/${day}`, { count: 0, words: 0 });
  };

  before(async () => {
    await seed(`phrases/${phraseKey}`, {
      sourceText: phraseText,
      translation: 'Вы не могли́ бы мне помо́чь, пожа́луйста?',
      translationPlain: 'Вы не могли бы мне помочь, пожалуйста?',
      targetLang: 'ru',
      scope: 'shared',
      audioPath: `audio/shared/${phraseKey}.mp3`
    });
    // A word already looked up on its own, as the server would have stored it.
    await seed(`words/${plainKey}`, {
      word: 'помо́чь',
      wordPlain: 'помочь',
      meaning: 'to help',
      targetLang: 'ru'
    });
    await resetUsage();
  });

  it('refuses a missing token with 401', async () => {
    assert.equal((await postTo(WORD_API, null, { text: 'помочь', targetLang: 'ru' })).status, 401);
    assert.equal((await postTo(WORD_AUDIO_API, 'garbage', { text: 'помочь', targetLang: 'ru' })).status, 401);
  });

  it('refuses bad input with 400', async () => {
    const bad = [
      {},
      { text: '', targetLang: 'ru' },
      { text: 'x'.repeat(61), targetLang: 'ru' },
      { text: 'помочь', targetLang: 'fr' },
      { text: ',.', targetLang: 'ru' },
      { text: 'помочь', targetLang: 'ru', context: { cacheKey: 'nope', scope: 'shared' } },
      { text: 'помочь', targetLang: 'ru', context: { cacheKey: phraseKey, scope: 'other' } }
    ];
    for (const body of bad) {
      const res = await postTo(WORD_API, allowed.token, body);
      assert.equal(res.status, 400, JSON.stringify(body));
      assert.equal((await json(res)).error, 'invalid');
    }
    // The clip route takes no context, so only the text and language can make a clip request invalid.
    for (const body of [{}, { text: '', targetLang: 'ru' }, { text: 'x'.repeat(61), targetLang: 'ru' }, { text: ',.', targetLang: 'ru' }]) {
      assert.equal((await postTo(WORD_AUDIO_API, allowed.token, body)).status, 400, JSON.stringify(body));
    }
  });

  it('serves a word already looked up to any signed-in user, without counting it', async () => {
    const res = await postTo(WORD_API, stranger.token, { text: 'Помо́чь,', targetLang: 'ru' });
    assert.equal(res.status, 200);
    const body = await json(res);
    assert.equal(body.cached, true);
    assert.equal(body.key, plainKey);
    assert.equal((body.result as Record<string, unknown>).meaning, 'to help');
    assert.equal(await readCount(`usage/${day}`, 'words'), 0);
  });

  it('refuses a new word for an account that is not on the list (403)', async () => {
    const res = await postTo(WORD_API, stranger.token, { text: 'пожалуйста', targetLang: 'ru' });
    assert.equal(res.status, 403);
    assert.equal((await json(res)).error, 'not_allowed');
  });

  it('ignores a phrase that does not exist and looks the word up on its own', async () => {
    const res = await postTo(WORD_API, allowed.token, {
      text: 'помочь',
      targetLang: 'ru',
      context: { cacheKey: 'f'.repeat(64), scope: 'shared' }
    });
    assert.equal(res.status, 200);
    assert.equal((await json(res)).key, plainKey);
  });

  it("never uses another learner's private phrase as context", async () => {
    const privateKey = 'e'.repeat(64);
    await seed(`users/${allowed.uid}/phrases/${privateKey}`, {
      translationPlain: 'Секретная фраза',
      targetLang: 'ru',
      scope: 'private'
    });
    const res = await postTo(WORD_API, stranger.token, {
      text: 'помочь',
      targetLang: 'ru',
      context: { cacheKey: privateKey, scope: 'private' }
    });
    assert.equal(res.status, 200);
    // The stranger's own (empty) private area was read, so the context was dropped.
    assert.equal((await json(res)).key, plainKey);
  });

  it('makes a new lookup in the phrase for an allowed user, and counts it as a word, not a phrase', async () => {
    const phrasesBefore = await readCount(`users/${allowed.uid}/usage/${day}`);
    const res = await postTo(WORD_API, allowed.token, { text: 'помо́чь', targetLang: 'ru', context });
    assert.equal(res.status, 200, JSON.stringify(await res.clone().json()));
    const body = await json(res);
    assert.equal(body.cached, false);
    assert.equal(body.key, inPhraseKey);
    const r = body.result as Record<string, unknown>;
    assert.match(String(r.meaning), /help/i);
    assert.equal(r.wordPlain, 'помочь');
    assert.equal(typeof r.inContext, 'string');
    assert.equal(await readCount(`users/${allowed.uid}/usage/${day}`, 'words'), 1);
    assert.equal(await readCount(`usage/${day}`, 'words'), 1);
    assert.equal(await readCount(`users/${allowed.uid}/usage/${day}`), phrasesBefore);
  });

  it('returns the same lookup from cache for another spelling, without counting again', async () => {
    for (const text of ['помо́чь', 'ПОМОЧЬ', ' помочь, ']) {
      const res = await postTo(WORD_API, stranger.token, { text, targetLang: 'ru', context });
      assert.equal(res.status, 200);
      const body = await json(res);
      assert.equal(body.cached, true);
      assert.equal(body.key, inPhraseKey);
    }
    assert.equal(await readCount(`usage/${day}`, 'words'), 1);
  });

  it('makes a word clip once, then serves it from storage for everyone', async () => {
    const audioKey = wordAudioKey({ targetLang: 'ru', normalisedPlain: 'вокзал' });
    const expected = `audio/words/${audioKey}.mp3`;
    assert.equal((await postTo(WORD_AUDIO_API, stranger.token, { text: 'вокзал', targetLang: 'ru' })).status, 403);
    const first = await postTo(WORD_AUDIO_API, allowed.token, { text: 'вокза́л', targetLang: 'ru' });
    assert.equal(first.status, 200, JSON.stringify(await first.clone().json()));
    assert.deepEqual(await json(first), { audioPath: expected, cached: false });
    assert.equal(await readCount(`users/${allowed.uid}/usage/${day}`, 'words'), 2);
    for (const token of [allowed.token, stranger.token]) {
      const again = await postTo(WORD_AUDIO_API, token, { text: 'Вокзал.', targetLang: 'ru' });
      assert.deepEqual(await json(again), { audioPath: expected, cached: true });
    }
    assert.equal(await readCount(`users/${allowed.uid}/usage/${day}`, 'words'), 2);
  });

  it('refuses a new word at the per-user word cap with 429, and still serves cached words', async () => {
    await seed(`users/${allowed.uid}/usage/${day}`, { count: 0, words: 200 });
    const fresh = await postTo(WORD_API, allowed.token, { text: 'здравствуйте', targetLang: 'ru' });
    assert.equal(fresh.status, 429);
    const body = await json(fresh);
    assert.equal(body.error, 'cap');
    assert.equal(body.capScope, 'user');
    assert.equal(body.capKind, 'word');
    assert.equal(body.day, day);
    const clip = await postTo(WORD_AUDIO_API, allowed.token, { text: 'здравствуйте', targetLang: 'ru' });
    assert.equal(clip.status, 429);
    const cached = await postTo(WORD_API, allowed.token, { text: 'помочь', targetLang: 'ru' });
    assert.equal(cached.status, 200);
    assert.equal((await json(cached)).cached, true);
  });

  it('refuses at the global word cap with 429 for everyone', async () => {
    await seed(`users/${allowed.uid}/usage/${day}`, { count: 0, words: 0 });
    await seed(`usage/${day}`, { count: 0, words: 500 });
    const res = await postTo(WORD_API, allowed.token, { text: 'здравствуйте', targetLang: 'ru' });
    assert.equal(res.status, 429);
    const body = await json(res);
    assert.equal(body.capScope, 'global');
    assert.equal(body.capKind, 'word');
  });
});
