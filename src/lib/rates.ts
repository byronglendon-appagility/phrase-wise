// How fast the Play and Slow buttons play a clip. Playback speed only: no clip is regenerated, so
// changing these never touches the audio cache. No React or Firebase imports, so node can test it.

export const NORMAL_RATE_MIN = 0.7;
export const NORMAL_RATE_MAX = 1.0;
/** What a learner who has never chosen gets (the owner found 1.0x too fast for longer sentences). */
export const DEFAULT_NORMAL_RATE = 0.9;

export interface PlaybackRates {
  normal: number;
  /** Already capped at `normal`, so Slow is never faster than Play. */
  slow: number;
}

/** A stored value that is missing, not a number or out of range becomes a usable speed. */
export function readNormalRate(stored: unknown): number {
  if (typeof stored !== 'number' || !Number.isFinite(stored)) return DEFAULT_NORMAL_RATE;
  return Math.min(NORMAL_RATE_MAX, Math.max(NORMAL_RATE_MIN, stored));
}

/** The two speeds the player uses. Slow is the learner's own number unless Normal is set lower than it. */
export function playbackRates(p: { normalRate: number; slowRate: number }): PlaybackRates {
  return { normal: p.normalRate, slow: Math.min(p.slowRate, p.normalRate) };
}
