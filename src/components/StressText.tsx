import type { ReactNode } from 'react';

/** Put the stressed Russian vowel (the letter before a combining acute accent) in the stress colour. */
export default function StressText({ text }: { text: string }): ReactNode {
  return (
    <>
      {text.split(/(\P{M}́)/u).map((part, i) =>
        part.endsWith('́') ? (
          <span key={i} className="text-stress">
            {part}
          </span>
        ) : (
          part
        )
      )}
    </>
  );
}
