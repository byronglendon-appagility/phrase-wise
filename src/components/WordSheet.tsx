import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { requestWord, requestWordAudio } from '../lib/api';
import { playClip, stopClip } from '../lib/audio';
import { LANGUAGES } from '../lib/languages';
import { describeWordError } from '../lib/messages';
import { cachedWord, lookupKey, plainWord, rememberWord } from '../lib/words';
import type { TargetLang, WordContext, WordResult } from '../types';
import BottomSheet from './BottomSheet';
import ErrorNote from './ErrorNote';
import { ChevronLeftIcon, ChevronRightIcon, ClearIcon, CopyIcon, SpeakerIcon } from './icons';
import StressText from './StressText';

interface Props {
  onClose: () => void;
  lang: TargetLang;
  /** The phrase's words (stress included) and the position of the one tapped. */
  words: string[];
  index: number;
  /** The phrase the words came from, so the lookup can say what a word means there. */
  context: WordContext | undefined;
  /** How fast the word's clip plays: the learner's Normal speed. */
  rate: number;
}

type Lookup =
  | { status: 'idle' }
  | { status: 'loading'; result: WordResult | null }
  | { status: 'done'; result: WordResult }
  | { status: 'error'; message: string };

/** Wait this long after the last keystroke before looking up what was typed. */
const TYPING_DELAY_MS = 800;
/**
 * Wait this long after an arrow press, so pressing ‹ or › several times in a row only looks up the word
 * the learner stops on. A request that is cancelled in the browser still finishes, and counts, on the server.
 */
const STEP_DELAY_MS = 250;
const MAX_CHARS = 60;

// Clip paths found this session, so a second tap on the speaker does not ask the server again.
const clipPaths = new Map<string, string>();

/**
 * A translate sheet for one word: an editable box on top, the meaning below, and arrows to step through the
 * phrase's words. It is only mounted while open, so every opening starts fresh.
 */
export default function WordSheet({ onClose, lang, words, index: startIndex, context, rate }: Props): ReactNode {
  const info = LANGUAGES[lang];
  const [index, setIndex] = useState(startIndex);
  const phraseWord = plainWord(words[index] ?? '');
  const [text, setText] = useState(phraseWord);
  const [lookup, setLookup] = useState<Lookup>({ status: 'idle' });
  const [speaking, setSpeaking] = useState<'idle' | 'busy'>('idle');
  const [speakError, setSpeakError] = useState('');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const mounted = useRef(true);
  // Set once an arrow has been pressed. The first word, tapped in the phrase, is looked up at once.
  const stepped = useRef(false);

  // Edited means the box no longer holds the word that was tapped: the phrase no longer applies to it.
  const edited = text !== phraseWord;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopClip();
    };
  }, []);

  useEffect(() => {
    const query = text.trim();
    if (query === '') {
      setLookup({ status: 'idle' });
      return;
    }
    const ctx = edited ? undefined : context;
    const key = lookupKey(lang, query, ctx?.cacheKey);
    const hit = cachedWord(key);
    if (hit) {
      setLookup({ status: 'done', result: hit.result });
      return;
    }
    setLookup((prev) => ({
      status: 'loading',
      result: prev.status === 'done' ? prev.result : prev.status === 'loading' ? prev.result : null
    }));
    const controller = new AbortController();
    // A tapped word is looked up at once; typing and stepping wait for a pause.
    const timer = setTimeout(
      () => {
        requestWord({ text: query, targetLang: lang, context: ctx }, controller.signal)
          .then((res) => {
            rememberWord(key, res);
            setLookup({ status: 'done', result: res.result });
          })
          .catch((err: unknown) => {
            if (err instanceof DOMException && err.name === 'AbortError') return;
            setLookup({ status: 'error', message: describeWordError(err) });
          });
      },
      edited ? TYPING_DELAY_MS : stepped.current ? STEP_DELAY_MS : 0
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, lang, edited, context?.cacheKey, context?.scope]);

  function step(to: number): void {
    stepped.current = true;
    setIndex(to);
    setText(plainWord(words[to] ?? ''));
    setSpeakError('');
  }

  async function speak(result: WordResult): Promise<void> {
    setSpeakError('');
    setSpeaking('busy');
    try {
      const clipKey = `${lang}|${result.wordPlain.toLowerCase()}`;
      let path = clipPaths.get(clipKey);
      if (!path) {
        path = (await requestWordAudio({ text: result.wordPlain, targetLang: lang })).audioPath;
        clipPaths.set(clipKey, path);
      }
      await playClip(path, rate);
    } catch (err: unknown) {
      if (mounted.current) {
        setSpeakError(
          err instanceof Error && err.message === 'The audio could not be played.'
            ? "Couldn't play that word."
            : describeWordError(err)
        );
      }
    } finally {
      if (mounted.current) setSpeaking('idle');
    }
  }

  async function copy(result: WordResult): Promise<void> {
    try {
      await navigator.clipboard.writeText(result.meaning);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
    setTimeout(() => {
      if (mounted.current) setCopyState('idle');
    }, 2000);
  }

  const result = lookup.status === 'done' ? lookup.result : lookup.status === 'loading' ? lookup.result : null;
  const loading = lookup.status === 'loading';
  // The left panel only ever describes the word in the box. The right one may keep the last meaning, dimmed, while a new one loads.
  const current = lookup.status === 'done' ? lookup.result : null;

  return createPortal(
    <BottomSheet open onClose={onClose} title={`${info.englishName} to English`}>
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-line bg-surface p-4">
            <div className="flex items-start gap-2">
              <input
                type="text"
                value={text}
                lang={info.bcp47}
                maxLength={MAX_CHARS}
                onChange={(e) => setText(e.target.value)}
                aria-label={`${info.englishName} word to look up`}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                className="min-h-11 w-full min-w-0 bg-transparent text-2xl outline-none"
              />
              {text !== '' && (
                <button
                  type="button"
                  onClick={() => setText('')}
                  aria-label="Clear"
                  className="flex size-11 flex-none items-center justify-center rounded-lg text-muted"
                >
                  <ClearIcon />
                </button>
              )}
            </div>
            {current && text.trim() !== '' && (
              <div className="space-y-1">
                <p lang={info.bcp47} className="text-lg">
                  <StressText text={current.word} />
                </p>
                {current.transliteration && <p className="text-muted">{current.transliteration}</p>}
              </div>
            )}
            {current && (
              <button
                type="button"
                onClick={() => void speak(current)}
                disabled={speaking === 'busy'}
                className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-primary disabled:opacity-60"
              >
                <SpeakerIcon />
                <span>{speaking === 'busy' ? 'Playing...' : 'Listen'}</span>
              </button>
            )}
            {speakError && <ErrorNote>{speakError}</ErrorNote>}
          </div>

          <div aria-live="polite" className="space-y-2 rounded-xl bg-surface-sunk p-4">
            {lookup.status === 'idle' && <p className="text-muted">Type a word to look it up.</p>}
            {loading && !result && <p className="text-muted">Looking up...</p>}
            {lookup.status === 'error' && <ErrorNote>{lookup.message}</ErrorNote>}
            {result && lookup.status !== 'error' && text.trim() !== '' && (
              <>
                <p className={`text-2xl ${loading ? 'opacity-60' : ''}`}>{result.meaning}</p>
                {result.lemma && (
                  <p>
                    <span className="text-muted">Dictionary form: </span>
                    <span lang={info.bcp47}>
                      <StressText text={result.lemma} />
                    </span>
                    {result.lemmaMeaning && <span> · {result.lemmaMeaning}</span>}
                  </p>
                )}
                {result.grammar && <p className="text-sm text-muted">{result.grammar}</p>}
                {result.inContext && !edited && (
                  <p className="text-sm">
                    <span className="text-muted">In this phrase: </span>
                    {result.inContext}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void copy(result)}
                  className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-primary"
                >
                  <CopyIcon />
                  <span>{copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Could not copy' : 'Copy'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => step(index - 1)}
              disabled={index <= 0}
              aria-label="Previous word"
              className="flex size-11 items-center justify-center rounded-lg border border-line-strong disabled:opacity-40"
            >
              <ChevronLeftIcon />
            </button>
            <span className="min-w-14 text-center text-sm text-muted">
              {index + 1} of {words.length}
            </span>
            <button
              type="button"
              onClick={() => step(index + 1)}
              disabled={index >= words.length - 1}
              aria-label="Next word"
              className="flex size-11 items-center justify-center rounded-lg border border-line-strong disabled:opacity-40"
            >
              <ChevronRightIcon />
            </button>
          </div>
          <p className="text-right text-xs text-muted">Machine-generated. Check important words.</p>
        </div>
      </div>
    </BottomSheet>,
    document.body
  );
}
