import { useEffect, useRef, useState, type ReactNode } from 'react';
import { playClip, stopClip } from '../lib/audio';
import type { PlaybackRates } from '../lib/rates';
import { WarningIcon } from './icons';

interface Props {
  audioPath: string;
  rates: PlaybackRates;
  /** Increment to start normal-speed playback from outside (for example on first tap in a list). */
  autoPlayToken?: number;
}

type Playing = 'normal' | 'slow' | null;

export default function AudioControls({ audioPath, rates, autoPlayToken }: Props): ReactNode {
  const [playing, setPlaying] = useState<Playing>(null);
  const [failed, setFailed] = useState(false);
  // So a failed clip can be retried at the speed that was asked for.
  const [lastKind, setLastKind] = useState<'normal' | 'slow'>('normal');
  const mounted = useRef(true);
  // Only the newest tap may reset the buttons: an older clip that was replaced finishes quietly.
  const latest = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopClip();
    };
  }, []);

  async function play(kind: 'normal' | 'slow'): Promise<void> {
    const mine = ++latest.current;
    setFailed(false);
    setLastKind(kind);
    setPlaying(kind);
    try {
      await playClip(audioPath, kind === 'slow' ? rates.slow : rates.normal);
    } catch {
      if (mounted.current && mine === latest.current) setFailed(true);
    } finally {
      if (mounted.current && mine === latest.current) setPlaying(null);
    }
  }

  const lastToken = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (autoPlayToken !== undefined && autoPlayToken !== lastToken.current) {
      lastToken.current = autoPlayToken;
      void play('normal');
    }
  }, [autoPlayToken]);

  return (
    <div className="space-y-2">
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => void play('normal')}
          className="min-h-11 flex-1 rounded-lg bg-primary px-4 font-medium text-on-primary"
        >
          {playing === 'normal' ? 'Playing...' : 'Play'}
        </button>
        <button
          type="button"
          onClick={() => void play('slow')}
          className="min-h-11 flex-1 rounded-lg border border-primary px-4 font-medium text-primary"
        >
          {playing === 'slow' ? 'Playing...' : `Slow (${rates.slow.toFixed(2)}x)`}
        </button>
      </div>
      {failed && (
        <button
          type="button"
          onClick={() => void play(lastKind)}
          className="flex min-h-11 w-full items-start gap-2 rounded-lg bg-error-soft p-3 text-left text-error"
        >
          <WarningIcon />
          <span>Couldn't play that. Tap to retry.</span>
        </button>
      )}
    </div>
  );
}
