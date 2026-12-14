import { useState, type ReactNode } from 'react';
import type { Profile, Register, TargetLang } from '../types';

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
}

interface Props {
  content: CardContent;
  show: Profile['show'];
  note?: string;
  /** Show the machine-translation notice. Only on a freshly made result, not on saved cards. */
  disclaimer?: boolean;
  children?: ReactNode;
}

/** Put the stressed Russian vowel (the letter before a combining acute accent) in the stress colour. */
function withStress(text: string): ReactNode[] {
  return text.split(/(\P{M}́)/u).map((part, i) =>
    part.endsWith('́') ? (
      <span key={i} className="text-stress">
        {part}
      </span>
    ) : (
      part
    )
  );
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

export default function PhraseCard({ content, show, note, disclaimer = false, children }: Props): ReactNode {
  // Per-card toggles start from the profile defaults and do not change them.
  const [showTranslation, setShowTranslation] = useState(
    content.targetLang === 'de' || show.cyrillic
  );
  const [showTranslit, setShowTranslit] = useState(show.transliteration);
  const [showRespelling, setShowRespelling] = useState(show.respelling);

  const isRussian = content.targetLang === 'ru';

  return (
    <article className="space-y-3 rounded-xl border border-line bg-surface p-4">
      <p className="text-muted">{content.sourceText}</p>

      {showTranslation && (
        <p lang={content.targetLang} className="text-2xl font-medium leading-snug">
          {withStress(content.translation)}
        </p>
      )}
      {isRussian && showTranslit && content.transliteration && (
        <p className="text-lg">{content.transliteration}</p>
      )}
      {showRespelling && content.respelling && (
        <p className="text-lg text-muted">Say it: {withCapitals(content.respelling)}</p>
      )}

      <div className="flex flex-wrap gap-2 text-sm">
        <span className="rounded-full border border-line px-3 py-1 capitalize">{content.register}</span>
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
        {isRussian && (
          <button type="button" className="min-h-11 underline" onClick={() => setShowTranslation((v) => !v)}>
            {showTranslation ? 'Hide' : 'Show'} Russian
          </button>
        )}
        {isRussian && (
          <button type="button" className="min-h-11 underline" onClick={() => setShowTranslit((v) => !v)}>
            {showTranslit ? 'Hide' : 'Show'} Latin letters
          </button>
        )}
        <button type="button" className="min-h-11 underline" onClick={() => setShowRespelling((v) => !v)}>
          {showRespelling ? 'Hide' : 'Show'} pronunciation help
        </button>
      </div>

      {disclaimer && <p className="text-xs text-muted">Machine-generated translation. Check important phrases.</p>}
    </article>
  );
}
