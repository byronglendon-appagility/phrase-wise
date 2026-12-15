import type { SavedPhrase } from '../types';

export type SessionLength = 5 | 10 | 20 | 'all';

/** Fisher-Yates shuffle. The random source is passed in so tests can control it. */
export function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

const millis = (s: SavedPhrase): number => s.lastPractisedAt?.toMillis() ?? 0;

/**
 * The phrases for one practice session. Only phrases marked Practising are candidates, and the
 * session takes them in this order of need: (1) the last review was "Not yet", (2) never
 * practised, (3) everything else, least recently practised first. The chosen set is then shuffled,
 * so the order inside a session varies but the choice of phrases does not depend on luck.
 */
export function buildQueue(library: readonly SavedPhrase[], length: SessionLength, random: () => number): SavedPhrase[] {
  const candidates = library.filter((s) => s.status === 'practising');
  const tier = (s: SavedPhrase): number => (s.lastResult === 'not_yet' ? 0 : s.lastPractisedAt === null ? 1 : 2);
  const ordered = [...candidates].sort((a, b) => tier(a) - tier(b) || millis(a) - millis(b));
  const chosen = length === 'all' ? ordered : ordered.slice(0, length);
  return shuffled(chosen, random);
}
