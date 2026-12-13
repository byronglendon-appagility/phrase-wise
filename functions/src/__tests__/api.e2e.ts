// End-to-end test of POST /api/phrase in the local emulators. Run it from the repo root with
// `npm run test:api`. Auth, Firestore, Storage and the function run in emulators with the
// fake project id demo-phrase-wise and fake test emails. Only the Vertex and Cloud TTS calls
// are real (a few fractions of a cent), through the isolated phrase-api credentials.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey } from '../caps.js';
import { cacheKey, normaliseText } from '../normalise.js';

const PROJECT = 'demo-phrase-wise';
const AUTH = 'http://127.0.0.1:9190';
const FIRESTORE = 'http://127.0.0.1:8290';
const API = 'http://127.0.0.1:5190/demo-phrase-wise/australia-southeast1/api/api/phrase';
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

async function readCount(path: string): Promise<number> {
  const res = await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, {
    headers: { Authorization: 'Bearer owner' }
  });
  if (res.status === 404) return 0;
  const d = (await res.json()) as { fields?: { count?: { integerValue?: string } } };
  return Number(d.fields?.count?.integerValue ?? 0);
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
