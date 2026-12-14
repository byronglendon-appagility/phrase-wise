import { useEffect, useRef, useState, type ReactNode } from 'react';
import AudioControls from '../components/AudioControls';
import ErrorNote from '../components/ErrorNote';
import PhraseCard from '../components/PhraseCard';
import { playClip, stopClip } from '../lib/audio';
import { dropLayer, pushLayer } from '../lib/backStack';
import { recordReview } from '../lib/reviews';
import type { Profile, ReviewResult, SavedPhrase } from '../types';

type Mode = 'flashcard' | 'practice';
type Step = 'listen' | 'say' | 'again';

interface Props {
  uid: string;
  profile: Profile;
  library: SavedPhrase[];
}

function shuffled<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

const STEP_TEXT: Record<Step, string> = {
  listen: 'Listen...',
  say: 'Now say it out loud...',
  again: 'Listen again...'
};

export default function PracticeScreen({ uid, profile, library }: Props): ReactNode {
  const [mode, setMode] = useState<Mode>('flashcard');
  // The queue is fixed when a session starts, so saving or changing a phrase mid-session does not reshuffle it.
  const [queue, setQueue] = useState<SavedPhrase[] | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [step, setStep] = useState<Step>('listen');
  const [audioFailed, setAudioFailed] = useState(false);
  const [gotIt, setGotIt] = useState(0);
  const [notYet, setNotYet] = useState(0);
  // The back-stack layer for a running session, so Back ends the session instead of leaving the app.
  const sessionLayer = useRef<number | null>(null);

  // Switching to another tab unmounts this screen and loses the session, so its history entry must
  // go too. dropLayer ignores an id that was already dropped with a layer below it.
  useEffect(
    () => () => {
      if (sessionLayer.current !== null) dropLayer(sessionLayer.current);
    },
    []
  );

  const practising = library.filter((s) => s.status === 'practising');
  const current = queue?.[index];

  // Practice mode: play, leave a gap long enough to say it back (clip length x 1.5 + 1 s), play again.
  useEffect(() => {
    if (mode !== 'practice' || !current || revealed) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const pause = (ms: number): Promise<void> =>
      new Promise((resolve) => {
        timer = setTimeout(resolve, ms);
      });

    void (async () => {
      try {
        setAudioFailed(false);
        setStep('listen');
        const length = await playClip(current.audioPath, 1);
        if (cancelled) return;
        setStep('say');
        await pause((Number.isFinite(length) ? length : 3) * 1.5 * 1000 + 1000);
        if (cancelled) return;
        setStep('again');
        await playClip(current.audioPath, 1);
      } catch {
        if (!cancelled) setAudioFailed(true);
      }
      if (!cancelled) setRevealed(true);
    })();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      stopClip();
    };
  }, [mode, current, revealed]);

  function start(): void {
    setQueue(shuffled(practising));
    setIndex(0);
    setRevealed(false);
    setGotIt(0);
    setNotYet(0);
    // "Go again" calls this while the session layer already exists, so only push the first time.
    if (sessionLayer.current === null) sessionLayer.current = pushLayer(endSession);
  }

  /** What Back does: leave the session and show the start screen. */
  function endSession(): void {
    stopClip();
    setQueue(null);
    sessionLayer.current = null;
  }

  /** Stop practising / Finish: also take the session's history entry, so Back does not land on a screen that is gone. */
  function stopSession(): void {
    if (sessionLayer.current !== null) dropLayer(sessionLayer.current);
    endSession();
  }

  function answer(result: ReviewResult): void {
    if (!current) return;
    if (result === 'got_it') setGotIt((n) => n + 1);
    else setNotYet((n) => n + 1);
    // The history is a nice-to-have: a failed write must never block practising.
    recordReview(uid, { cacheKey: current.cacheKey, targetLang: current.targetLang, result, mode }).catch(
      (err: unknown) => console.error('Could not record the review', err)
    );
    setRevealed(false);
    setIndex((i) => i + 1);
  }

  if (queue === null) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold">Practise</h1>
        {practising.length === 0 ? (
          <p className="text-muted">
            Nothing to practise yet. Save phrases from the Phrase or Starter tabs, and keep their status on
            Practising.
          </p>
        ) : (
          <>
            <p className="text-muted">{practising.length} phrases marked as Practising.</p>
            <div role="radiogroup" aria-label="Mode" className="space-y-2">
              {(
                [
                  ['flashcard', 'Flashcards', 'See the English, think of the answer, then reveal it.'],
                  ['practice', 'Listen and say', 'Hear the phrase, say it back in the pause, hear it again.']
                ] as const
              ).map(([value, label, help]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={mode === value}
                  onClick={() => setMode(value)}
                  className={
                    mode === value
                      ? 'w-full rounded-xl border-2 border-primary bg-surface p-4 text-left'
                      : 'w-full rounded-xl border border-line-strong bg-surface p-4 text-left'
                  }
                >
                  <span className="block font-medium">{label}</span>
                  <span className="block text-sm text-muted">{help}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={start}
              className="min-h-12 w-full rounded-lg bg-primary px-4 font-medium text-on-primary"
            >
              Start
            </button>
          </>
        )}
      </section>
    );
  }

  if (!current) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold">All done</h1>
        <p>
          Got it: {gotIt}. Not yet: {notYet}.
        </p>
        <div className="flex gap-3">
          <button type="button" onClick={start} className="min-h-12 flex-1 rounded-lg bg-primary px-4 font-medium text-on-primary">
            Go again
          </button>
          <button type="button" onClick={stopSession} className="min-h-12 flex-1 rounded-lg border border-line-strong px-4">
            Finish
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Practise</h1>
        <span className="text-sm text-muted">
          {index + 1} of {queue.length}
        </span>
      </div>

      {!revealed && (
        <div className="space-y-4 rounded-xl border border-line bg-surface p-4">
          <p className="text-2xl">{current.snapshot.sourceText}</p>
          {mode === 'practice' && <p className="text-muted">{STEP_TEXT[step]}</p>}
          {mode === 'flashcard' && (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="min-h-12 w-full rounded-lg bg-primary px-4 font-medium text-on-primary"
            >
              Show answer
            </button>
          )}
        </div>
      )}

      {revealed && (
        <>
          <PhraseCard
            content={{
              sourceText: current.snapshot.sourceText,
              translation: current.snapshot.translation,
              transliteration: current.snapshot.transliteration,
              respelling: current.snapshot.respelling,
              targetLang: current.targetLang,
              register: current.register
            }}
            show={profile.show}
            note={current.note || undefined}
          >
            <AudioControls
              audioPath={current.audioPath}
              slowRate={profile.slowRate}
              autoPlayToken={mode === 'flashcard' ? index + 1 : undefined}
            />
            {audioFailed && <ErrorNote>The audio could not be played.</ErrorNote>}
          </PhraseCard>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => answer('not_yet')}
              className="min-h-12 flex-1 rounded-lg border border-line-strong px-4 font-medium"
            >
              Not yet
            </button>
            <button
              type="button"
              onClick={() => answer('got_it')}
              className="min-h-12 flex-1 rounded-lg bg-success px-4 font-medium text-on-success"
            >
              Got it
            </button>
          </div>
        </>
      )}

      <button type="button" onClick={stopSession} className="min-h-11 text-sm text-muted underline">
        Stop practising
      </button>
    </section>
  );
}
