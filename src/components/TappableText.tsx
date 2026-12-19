import type { ReactNode } from 'react';
import { splitWords } from '../lib/words';
import StressText from './StressText';

interface Props {
  text: string;
  /** Called with the position of the tapped word among the text's words (not among all its parts). */
  onWord: (index: number) => void;
}

/**
 * A translation whose words open a lookup. The buttons are plain inline text (no padding or margin), so
 * lines wrap exactly as they did before. The stress colour comes from StressText, as it always has.
 */
export default function TappableText({ text, onWord }: Props): ReactNode {
  let wordIndex = 0;
  return (
    <>
      {splitWords(text).map((part, i) => {
        if (!part.word) return part.text;
        const index = wordIndex++;
        return (
          <button
            key={i}
            type="button"
            aria-haspopup="dialog"
            onClick={() => onWord(index)}
            className="inline cursor-pointer rounded-sm text-left hover:bg-primary-soft"
          >
            <StressText text={part.text} />
          </button>
        );
      })}
    </>
  );
}
