import type { Request, Response } from 'express';
import { isAllowed, type AuthedRequest } from './auth.js';
import { checkCaps, dayKey, recordWordUse } from './caps.js';
import { LANGS, TEXT_MODEL, WORD_MAX_CHARS, WORD_PROMPT_VERSION, isTargetLang } from './config.js';
import { normaliseWord, stripStress, wordAudioKey, wordKey } from './normalise.js';
import {
  readPhrase,
  readWord,
  wordAudioExists,
  wordAudioPath,
  writeWord,
  writeWordAudio
} from './store.js';
import { synthesize } from './tts.js';
import { GenerationError } from './translate.js';
import type { ApiError, Scope, TargetLang, WordAudioResponse, WordResponse } from './types.js';
import { lookupWord } from './words.js';

function fail(res: Response, status: number, body: ApiError): void {
  res.status(status).json(body);
}

const KEY_PATTERN = /^[0-9a-f]{64}$/;

interface ParsedWordBody {
  text: string;
  lang: TargetLang;
  context: { cacheKey: string; scope: Scope } | null;
}

/** Shared by both routes. Returns an error message instead of a body when the request is not valid. */
function parseBody(body: unknown, allowContext: boolean): ParsedWordBody | string {
  const b = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  const text = typeof b.text === 'string' ? b.text.trim() : '';
  if (text.length === 0 || text.length > WORD_MAX_CHARS) return `Enter 1 to ${WORD_MAX_CHARS} characters.`;
  if (!isTargetLang(b.targetLang)) return 'Unknown language.';
  let context: ParsedWordBody['context'] = null;
  if (allowContext && b.context !== undefined && b.context !== null) {
    const c = typeof b.context === 'object' ? (b.context as Record<string, unknown>) : {};
    if (typeof c.cacheKey !== 'string' || !KEY_PATTERN.test(c.cacheKey)) return 'Unknown phrase.';
    if (c.scope !== 'shared' && c.scope !== 'private') return 'Unknown phrase.';
    context = { cacheKey: c.cacheKey, scope: c.scope };
  }
  return { text, lang: b.targetLang, context };
}

function logFailure(key: string, err: unknown): void {
  // The class of error and the key only. Never the text, the phrase or the email.
  console.error('word failed', {
    key,
    error: err instanceof Error ? err.name : 'unknown',
    generation: err instanceof GenerationError
  });
}

function handleError(res: Response, key: string, err: unknown): void {
  logFailure(key, err);
  if (err instanceof GenerationError) {
    return fail(res, 502, {
      error: 'generation_failed',
      message: 'Could not look that word up. Please try again.'
    });
  }
  fail(res, 500, { error: 'server', message: 'Something went wrong.' });
}

function capBody(capScope: 'user' | 'global', day: string): ApiError {
  return {
    error: 'cap',
    message:
      capScope === 'user'
        ? 'You have reached your daily limit for word lookups.'
        : 'The app has reached its daily limit for word lookups.',
    capScope,
    capKind: 'word',
    day
  };
}

/**
 * POST /api/word. A word already looked up (in the same phrase) goes to any signed-in user and is
 * never counted. A new lookup needs an allow-listed email and room under both word caps.
 */
export async function wordHandler(req: Request, res: Response): Promise<void> {
  const { uid, email, emailVerified } = (req as AuthedRequest).user;
  const parsed = parseBody(req.body, true);
  if (typeof parsed === 'string') return fail(res, 400, { error: 'invalid', message: parsed });
  const { text, lang } = parsed;

  const normalisedText = normaliseWord(text);
  if (normalisedText === '') return fail(res, 400, { error: 'invalid', message: 'Enter a word.' });

  let key = '';
  try {
    // The sentence is read here, never taken from the client. A private phrase is only read under
    // the caller's own uid, so nobody can use another learner's phrase as context. A phrase that is
    // missing or in another language is ignored: the word on its own is still worth looking up.
    let contextKey: string | null = null;
    let contextSentence: string | null = null;
    if (parsed.context) {
      const phrase = await readPhrase(
        parsed.context.scope,
        parsed.context.scope === 'private' ? uid : null,
        parsed.context.cacheKey
      );
      if (phrase && phrase.targetLang === lang) {
        contextKey = parsed.context.cacheKey;
        contextSentence = phrase.translationPlain;
      }
    }

    key = wordKey({ targetLang: lang, normalisedText, contextKey });
    const hit = await readWord(key);
    if (hit) return void res.json({ key, cached: true, result: hit } satisfies WordResponse);

    if (!isAllowed(email, emailVerified)) {
      return fail(res, 403, { error: 'not_allowed', message: 'This account cannot look up new words.' });
    }
    const day = dayKey(new Date());
    const caps = await checkCaps(uid, day, 'word');
    if (!caps.ok) return fail(res, 429, capBody(caps.capScope, day));

    const looked = await lookupWord(text, lang, contextSentence);
    const result = await writeWord(key, looked, {
      targetLang: lang,
      normalisedText,
      contextKey,
      textModel: TEXT_MODEL,
      promptVersion: WORD_PROMPT_VERSION
    });
    await recordWordUse(uid, day);
    res.json({ key, cached: false, result } satisfies WordResponse);
  } catch (err: unknown) {
    handleError(res, key, err);
  }
}

/**
 * POST /api/word/audio. The clip is made when someone taps the speaker, then kept: the path is
 * the key, so every later tap, by anyone, plays the same file for free.
 */
export async function wordAudioHandler(req: Request, res: Response): Promise<void> {
  const { uid, email, emailVerified } = (req as AuthedRequest).user;
  const parsed = parseBody(req.body, false);
  if (typeof parsed === 'string') return fail(res, 400, { error: 'invalid', message: parsed });
  const { text, lang } = parsed;

  const plain = normaliseWord(text);
  if (plain === '') return fail(res, 400, { error: 'invalid', message: 'Enter a word.' });

  const audioKey = wordAudioKey({ targetLang: lang, normalisedPlain: plain });
  const audioPath = wordAudioPath(audioKey);
  try {
    if (await wordAudioExists(audioPath)) {
      return void res.json({ audioPath, cached: true } satisfies WordAudioResponse);
    }
    if (!isAllowed(email, emailVerified)) {
      return fail(res, 403, { error: 'not_allowed', message: 'This account cannot make new word audio.' });
    }
    const day = dayKey(new Date());
    const caps = await checkCaps(uid, day, 'word');
    if (!caps.ok) return fail(res, 429, capBody(caps.capScope, day));

    // Plain text only: an accent mark can trip up speech. Other scripts are left as typed, so what is
    // spoken is exactly what is shown, minus any punctuation around it.
    const spoken = (LANGS[lang].stress ? stripStress(text) : text).replace(/^[\p{P}\p{S}\s]+|[\p{P}\p{S}\s]+$/gu, '');
    const mp3 = await synthesize(spoken, lang);
    await writeWordAudio(audioPath, mp3);
    await recordWordUse(uid, day);
    res.json({ audioPath, cached: false } satisfies WordAudioResponse);
  } catch (err: unknown) {
    handleError(res, audioKey, err);
  }
}
