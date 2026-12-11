import { getBlob, ref } from 'firebase/storage';
import { storage } from './firebase';

let current: HTMLAudioElement | null = null;
let currentUrl: string | null = null;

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
 * Offline caching of clips is added with the offline phase.
 */
export async function playClip(audioPath: string, rate: number): Promise<number> {
  stopClip();
  const blob = await getBlob(ref(storage, audioPath));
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
