import { getBlob, ref } from 'firebase/storage';
import { storage } from './firebase';

let current: HTMLAudioElement | null = null;
let currentUrl: string | null = null;

// Saved clips live in Cache Storage so they play with no connection. They are stored by us,
// not by the service worker: the Storage SDK's signed-in, cross-origin downloads are not
// something a service worker can cache reliably.
const AUDIO_CACHE = 'phrasewise-audio-v1';
const cacheKeyFor = (audioPath: string): string => `/__audio/${audioPath}`;
const cachingNow = new Set<string>();

/** Keep a clip for offline play. Does nothing if it is already kept. Needs a connection once. */
export async function cacheClip(audioPath: string): Promise<void> {
  if (!('caches' in window) || cachingNow.has(audioPath)) return;
  cachingNow.add(audioPath);
  try {
    const cache = await caches.open(AUDIO_CACHE);
    if (await cache.match(cacheKeyFor(audioPath))) return;
    const blob = await getBlob(ref(storage, audioPath));
    await cache.put(cacheKeyFor(audioPath), new Response(blob, { headers: { 'Content-Type': 'audio/mpeg' } }));
  } finally {
    cachingNow.delete(audioPath);
  }
}

/** Forget a kept clip, for example when its phrase is removed from the library. */
export async function uncacheClip(audioPath: string): Promise<void> {
  if (!('caches' in window)) return;
  const cache = await caches.open(AUDIO_CACHE);
  await cache.delete(cacheKeyFor(audioPath));
}

/** Keep every saved clip that is missing, one at a time. A failure on one never stops the rest. */
export async function cacheMissingClips(audioPaths: string[]): Promise<void> {
  if (!navigator.onLine) return;
  for (const path of audioPaths) {
    try {
      await cacheClip(path);
    } catch {
      // Not fatal: the clip is tried again the next time the library loads.
    }
  }
}

/** The kept copy if there is one, otherwise a download. Saved phrases always hit the kept copy. */
async function getClipBlob(audioPath: string): Promise<Blob> {
  if ('caches' in window) {
    const kept = await (await caches.open(AUDIO_CACHE)).match(cacheKeyFor(audioPath));
    if (kept) return kept.blob();
  }
  return getBlob(ref(storage, audioPath));
}

/** Stop whatever is playing. Safe to call when nothing is. */
export function stopClip(): void {
  // Clear `current` before pausing so the pause handler below can tell a replaced clip from a paused one.
  const playing = current;
  current = null;
  playing?.pause();
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
    currentUrl = null;
  }
}

/**
 * Play a saved clip at the given speed with pitch preserved, and resolve with its length in
 * seconds when it ends. Slow playback is playback rate only: no new audio is generated.
 */
export async function playClip(audioPath: string, rate: number): Promise<number> {
  stopClip();
  const blob = await getClipBlob(audioPath);
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  audio.preservesPitch = true;
  audio.playbackRate = rate;
  current = audio;
  currentUrl = url;

  return new Promise<number>((resolve, reject) => {
    audio.onended = () => {
      if (current === audio) stopClip();
      resolve(audio.duration);
    };
    audio.onerror = () => {
      if (current === audio) stopClip();
      reject(new Error('The audio could not be played.'));
    };
    // A newer clip replaced this one: resolve quietly rather than hang.
    audio.onpause = () => {
      if (current !== audio) resolve(audio.duration);
    };
    audio.play().catch((err: unknown) => {
      if (current === audio) stopClip();
      reject(err instanceof Error ? err : new Error('The audio could not be played.'));
    });
  });
}
