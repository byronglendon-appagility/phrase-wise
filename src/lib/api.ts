import { auth } from './firebase';
import type { ApiError, PhraseRequest, PhraseResponse } from '../types';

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

/** Ask the server for a phrase. Cached phrases are free; new ones count against the daily caps. */
export async function requestPhrase(req: PhraseRequest): Promise<PhraseResponse> {
  const user = auth.currentUser;
  if (!user) {
    throw new ApiRequestError(401, { error: 'unauthenticated', message: 'Please sign in.' });
  }
  const token = await user.getIdToken();

  let res: Response;
  try {
    res = await fetch('/api/phrase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(req)
    });
  } catch {
    // fetch only rejects when there is no network.
    throw new ApiRequestError(0, null);
  }

  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiRequestError(res.status, isApiError(body) ? body : null);
  }
  return body as PhraseResponse;
}
