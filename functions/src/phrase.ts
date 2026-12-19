import type { Request, Response } from 'express';
import { isAllowed, type AuthedRequest } from './auth.js';
import { checkCaps, dayKey, recordGeneration } from './caps.js';
import { DEFAULT_SPEAKER_GENDER, LANGS, MAX_CHARS, isRegister, isSpeakerGender, isTargetLang } from './config.js';
import { generatePhrase } from './generate.js';
import { cacheKey, normaliseText } from './normalise.js';
import { readPhrase } from './store.js';
import { GenerationError } from './translate.js';
import type { ApiError, PhraseResponse } from './types.js';

function fail(res: Response, status: number, body: ApiError): void {
  res.status(status).json(body);
}

/**
 * POST /api/phrase. Cached phrases go to any signed-in user and are never counted.
 * A new generation needs an allow-listed email and room under both daily caps.
 */
export async function phraseHandler(req: Request, res: Response): Promise<void> {
  const { uid, email, emailVerified } = (req as AuthedRequest).user;
  const body: unknown = req.body;
  const b = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};

  const text = typeof b.text === 'string' ? b.text.trim() : '';
  if (text.length === 0 || text.length > MAX_CHARS) {
    return fail(res, 400, { error: 'invalid', message: `Enter 1 to ${MAX_CHARS} characters.` });
  }
  if (!isTargetLang(b.targetLang) || !isRegister(b.register)) {
    return fail(res, 400, { error: 'invalid', message: 'Unknown language or register.' });
  }
  const lang = b.targetLang;
  const register = b.register;
  // A missing gender means the default, so an older copy of the app keeps working. A present but
  // unknown value is a mistake, not a default.
  if (b.speakerGender !== undefined && b.speakerGender !== null && !isSpeakerGender(b.speakerGender)) {
    return fail(res, 400, { error: 'invalid', message: 'Unknown speaker.' });
  }
  const speakerGender = LANGS[lang].gendered
    ? isSpeakerGender(b.speakerGender)
      ? b.speakerGender
      : DEFAULT_SPEAKER_GENDER
    : undefined;

  const normalisedText = normaliseText(text);
  const key = cacheKey({ targetLang: lang, normalisedText, register, speakerGender });

  try {
    const own = await readPhrase('private', uid, key);
    if (own) return void res.json(response(key, 'private', true, own));
    const shared = await readPhrase('shared', null, key);
    if (shared) return void res.json(response(key, 'shared', true, shared));

    if (!isAllowed(email, emailVerified)) {
      return fail(res, 403, {
        error: 'not_allowed',
        message: 'This account cannot generate new phrases.'
      });
    }
    const day = dayKey(new Date());
    const caps = await checkCaps(uid, day);
    if (!caps.ok) {
      return fail(res, 429, {
        error: 'cap',
        message:
          caps.capScope === 'user'
            ? 'You have reached your daily limit for new phrases.'
            : 'The app has reached its daily limit for new phrases.',
        capScope: caps.capScope,
        capKind: 'phrase',
        day
      });
    }

    const phrase = await generatePhrase({
      text,
      lang,
      register,
      scope: 'private',
      uid,
      key,
      speakerGender: speakerGender ?? null
    });
    await recordGeneration(uid, day);
    res.json(response(key, 'private', false, phrase));
  } catch (err: unknown) {
    // Log the class of error and the key only. Never the text or the email.
    console.error('phrase failed', {
      key,
      error: err instanceof Error ? err.name : 'unknown',
      generation: err instanceof GenerationError
    });
    if (err instanceof GenerationError) {
      return fail(res, 502, {
        error: 'generation_failed',
        message: 'Could not make that phrase. Please try again.'
      });
    }
    fail(res, 500, { error: 'server', message: 'Something went wrong.' });
  }
}

function response(
  cacheKeyValue: string,
  scope: 'shared' | 'private',
  cached: boolean,
  phrase: PhraseResponse['phrase']
): PhraseResponse {
  return { cacheKey: cacheKeyValue, scope, cached, phrase };
}
