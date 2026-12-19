import { useEffect, useRef, useState, type ReactNode } from 'react';
import AudioControls from '../components/AudioControls';
import ErrorNote from '../components/ErrorNote';
import LangBadge from '../components/LangBadge';
import PhraseCard from '../components/PhraseCard';
import { playClip, stopClip } from '../lib/audio';
import { dropLayer, pushLayer } from '../lib/backStack';
import { languageName } from '../lib/languages';
import { buildQueue, type SessionLength } from '../lib/practiceQueue';
import { recordReview } from '../lib/reviews';
import type { PlaybackRates } from '../lib/rates';
import type { DisplaySettings, ReviewResult, SavedPhrase, TargetLang } from '../types';

type Mode = 'flashcard' | 'practice';
type Step = 'listen' | 'say' | 'again';

interface Props {
  uid: string;
  /** The active language. The library passed in is already only this language's phrases. */
  lang: TargetLang;
  rates: PlaybackRates;
  display: DisplaySettings;
  library: SavedPhrase[];
  /** Tells the shell whether a session is running, so switching language can ask first. */
  onSessionChange: (running: boolean) => void;
}

const LENGTHS: { value: SessionLength; label: string }[] = [
  { value: 5, label: '5' },
  { value: 10, label: '10' },
  { value: 20, label: '20' },
  { value: 'all', label: 'All' }
];

const STEP_TEXT: Record<Step, string> = {
  listen: 'Listen...',
  say: 'Now say it out loud...',
  again: 'Listen again...'
};

export default function PracticeScreen({ uid, lang, rates, display, library, onSessionChange }: Props): ReactNode {
  const [mode, setMode] = useState<Mode>('flashcard');
  const [length, setLength] = useState<SessionLength>(10);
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

  const name = languageName(lang);
  const practising = library.filter((s) => s.status === 'practising');
  const counts = {
    practising: practising.length,
    learned: library.filter((s) => s.status === 'learned').length,
    parked: library.filter((s) => s.status === 'parked').length
  };
  const current = queue?.[index];

  // The shell asks this before it switches language.
  useEffect(() => {
    onSessionChange(queue !== null);
  }, [queue, onSessionChange]);
  useEffect(() => () => onSessionChange(false), [onSessionChange]);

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
        const length = await playClip(current.audioPath, rates.normal);
        if (cancelled) return;
        setStep('say');
        await pause((Number.isFinite(length) ? length : 3) * 1.5 * 1000 + 1000);
        if (cancelled) return;
        setStep('again');
        await playClip(current.audioPath, rates.normal);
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
    setQueue(buildQueue(library, length, Math.random));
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
    recordReview(uid, lang, { cacheKey: current.cacheKey, result, mode }).catch(
      (err: unknown) => console.error('Could not record the review', err)
    );
    setRevealed(false);
    setIndex((i) => i + 1);
  }

  if (queue === null) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold">Practise {name}</h1>
        <p className="text-muted">
          {counts.practising} Practising · {counts.learned} Learned · {counts.parked} Parked
        </p>
        {practising.length === 0 ? (
          <p className="text-muted">
            Nothing to practise in {name} yet. Save phrases from the Say tab, and keep their status on Practising.
          </p>
        ) : (
          <>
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
                      ? 'w-full rounded-xl border-2 border-primary bg-primary-soft p-4 text-left'
                      : 'w-full rounded-xl border border-line-strong bg-surface p-4 text-left'
                  }
                >
                  <span className="block font-medium">{label}</span>
                  <span className="block text-sm text-muted">{help}</span>
                </button>
              ))}
            </div>
            <div role="radiogroup" aria-label="Session length" className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">Phrases</span>
              {LENGTHS.map((l) => (
                <button
                  key={l.label}
                  type="button"
                  role="radio"
                  aria-checked={length === l.value}
                  onClick={() => setLength(l.value)}
                  className={
                    length === l.value
                      ? 'min-h-11 min-w-11 rounded-lg border border-primary bg-primary-soft px-3 font-medium text-primary'
                      : 'min-h-11 min-w-11 rounded-lg border border-line-strong px-3'
                  }
                >
                  {l.label}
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
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Practise {name}</h1>
          <span className="text-sm text-muted">
            {index + 1} / {queue.length}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Session progress"
          aria-valuemin={0}
          aria-valuemax={queue.length}
          aria-valuenow={index}
          className="h-1.5 overflow-hidden rounded-full bg-surface-sunk"
        >
          <div className="h-full bg-primary" style={{ width: `${(index / queue.length) * 100}%` }} />
        </div>
      </div>

      {!revealed && (
        <div className="space-y-4 rounded-xl border border-line bg-surface p-4">
          <p className="flex items-center gap-2 text-sm text-muted">
            <LangBadge lang={lang} />
            {mode === 'flashcard' ? `Say it in ${name}` : `Listen, then repeat in ${name}`}
          </p>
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
            display={display}
            note={current.note || undefined}
            lookupContext={{ cacheKey: current.cacheKey, scope: current.scope }}
            playbackRate={rates.normal}
          >
            <AudioControls
              audioPath={current.audioPath}
              rates={rates}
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
