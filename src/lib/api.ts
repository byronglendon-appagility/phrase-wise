import { auth } from './firebase';
import type {
  ApiError,
  PhraseRequest,
  PhraseResponse,
  WordAudioRequest,
  WordAudioResponse,
  WordRequest,
  WordResponse
} from '../types';

/** Carries the HTTP status (0 means the request never reached the server) and the API error body. */
export class ApiRequestError extends Error {
  readonly status: number;
  readonly detail: ApiError | null;

  constructor(status: number, detail: ApiError | null) {
    super(detail?.message ?? `Request failed (${status})`);
    this.status = status;
    this.detail = detail;
  }
}

function isApiError(v: unknown): v is ApiError {
  return (
    typeof v === 'object' &&
    v !== null &&
    'error' in v &&
    typeof v.error === 'string' &&
    'message' in v &&
    typeof v.message === 'string'
  );
}

/**
 * POST JSON to the API with the signed-in user's token. An aborted request is rethrown as it is,
 * so a lookup the learner has moved on from never reads as being offline.
 */
async function postJson<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new ApiRequestError(401, { error: 'unauthenticated', message: 'Please sign in.' });
  }
  const token = await user.getIdToken();

  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      signal
    });
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    // fetch only rejects when there is no network.
    throw new ApiRequestError(0, null);
  }

  const parsed: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiRequestError(res.status, isApiError(parsed) ? parsed : null);
  }
  return parsed as T;
}

/** Ask the server for a phrase. Cached phrases are free; new ones count against the daily caps. */
export function requestPhrase(req: PhraseRequest): Promise<PhraseResponse> {
  return postJson<PhraseResponse>('/api/phrase', req);
}

/** Look a word up. A word already looked up in the same phrase is free; a new one counts against the word caps. */
export function requestWord(req: WordRequest, signal?: AbortSignal): Promise<WordResponse> {
  return postJson<WordResponse>('/api/word', req, signal);
}

/** Get the path of a word's clip, which the server makes the first time anyone taps the speaker. */
export function requestWordAudio(req: WordAudioRequest): Promise<WordAudioResponse> {
  return postJson<WordAudioResponse>('/api/word/audio', req);
}
