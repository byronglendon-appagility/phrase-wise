import { useState, type ReactNode } from 'react';
import { deviceStore } from '../lib/installPrompt';
import { LANGUAGES } from '../lib/languages';
import { hintSeen, markHintSeen, wordsOf } from '../lib/words';
import type { DisplaySettings, Register, TargetLang, WordContext } from '../types';
import TappableText from './TappableText';
import WordSheet from './WordSheet';

/** What a card needs to show. A full generated phrase and a saved snapshot both fit this. */
export interface CardContent {
  sourceText: string;
  translation: string;
  transliteration: string | null;
  respelling: string;
  targetLang: TargetLang;
  register: Register;
  registerMatters?: boolean;
  germanSounds?: string[];
  /** The model's own remark (idiom, slang, who the word changes for). Absent on saved snapshots. */
  note?: string | null;
}

interface Props {
  content: CardContent;
  /** What to show by default for this language (the learner's per-language settings). */
  display: DisplaySettings;
  note?: string;
  /** Show the machine-translation notice. Only on a freshly made result, not on saved cards. */
  disclaimer?: boolean;
  /** The phrase this card shows, so a tapped word can be looked up in its sentence. Without it the lookup is the word alone. */
  lookupContext?: WordContext;
  /** The Normal speed a looked-up word's clip plays at. Defaults to the clip's own speed. */
  playbackRate?: number;
  children?: ReactNode;
}

/**
 * Respellings write the stressed syllable in capitals, so show those runs in the stress colour.
 * A capital that is followed by lowercase letters is a name ("Tester"), not a stressed syllable.
 */
function withCapitals(text: string): ReactNode[] {
  return text.split(/([A-Z]+(?![a-z]))/).map((part, i) =>
    /^[A-Z]+$/.test(part) ? (
      <span key={i} className="text-stress">
        {part}
      </span>
    ) : (
      part
    )
  );
}

export default function PhraseCard({
  content,
  display,
  note,
  disclaimer = false,
  lookupContext,
  playbackRate = 1,
  children
}: Props): ReactNode {
  const info = LANGUAGES[content.targetLang];
  // Per-card toggles start from the language's settings and do not change them. A Latin-script
  // language always shows its text, because there is no other form to fall back on.
  const [showTranslation, setShowTranslation] = useState(!info.hasNativeScript || display.nativeScript);
  const [showTranslit, setShowTranslit] = useState(display.romanisation);
  const [showRespelling, setShowRespelling] = useState(display.pronunciation);
  // The position of the word being looked up, or null when the lookup sheet is closed.
  const [lookupIndex, setLookupIndex] = useState<number | null>(null);
  // The "tap any word" line shows until the learner has opened a lookup once on this device.
  const [showHint, setShowHint] = useState(() => !hintSeen(deviceStore()));

  function openLookup(index: number): void {
    markHintSeen(deviceStore());
    setShowHint(false);
    setLookupIndex(index);
  }

  return (
    <article className="space-y-3 rounded-xl border border-line bg-surface p-4">
      <p className="text-muted">{content.sourceText}</p>

      {showTranslation && (
        <>
          <p lang={content.targetLang} className="text-2xl font-medium leading-snug">
            <TappableText text={content.translation} onWord={openLookup} />
          </p>
          {showHint && <p className="text-xs text-muted">Tap any word to look it up</p>}
        </>
      )}
      {info.hasRomanisation && showTranslit && content.transliteration && (
        <p className="text-lg">{content.transliteration}</p>
      )}
      {showRespelling && content.respelling && (
        <p className="text-lg text-muted">Say it: {withCapitals(content.respelling)}</p>
      )}

      {content.note && <p className="text-sm text-muted">{content.note}</p>}

      <div className="flex flex-wrap gap-2 text-sm">
        {(content.registerMatters || content.register === 'informal') && (
          <span className="rounded-full border border-line px-3 py-1 capitalize">{content.register}</span>
        )}
        {content.registerMatters && (
          <span className="rounded-full border border-line px-3 py-1">Register matters here</span>
        )}
        {content.germanSounds?.map((s) => (
          <span key={s} className="rounded-full border border-line px-3 py-1">
            Watch the {s} sound
          </span>
        ))}
      </div>

      {note && <p className="rounded-lg bg-surface-sunk p-3 text-sm">{note}</p>}

      {children}

      <div className="flex flex-wrap gap-2 text-sm text-muted">
        {info.hasNativeScript && (
          <button type="button" className="min-h-11 underline" onClick={() => setShowTranslation((v) => !v)}>
            {showTranslation ? 'Hide' : 'Show'} {info.englishName}
          </button>
        )}
        {info.hasRomanisation && (
          <button type="button" className="min-h-11 underline" onClick={() => setShowTranslit((v) => !v)}>
            {showTranslit ? 'Hide' : 'Show'} Latin letters
          </button>
        )}
        <button type="button" className="min-h-11 underline" onClick={() => setShowRespelling((v) => !v)}>
          {showRespelling ? 'Hide' : 'Show'} pronunciation help
        </button>
      </div>

      {disclaimer && <p className="text-xs text-muted">Machine-generated translation. Check important phrases.</p>}

      {lookupIndex !== null && (
        <WordSheet
          onClose={() => setLookupIndex(null)}
          lang={content.targetLang}
          words={wordsOf(content.translation)}
          index={lookupIndex}
          context={lookupContext}
          rate={playbackRate}
        />
      )}
    </article>
  );
}
