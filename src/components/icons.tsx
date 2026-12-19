import type { ReactNode } from 'react';

// Small inline icons. All are decorative (aria-hidden): the button or text beside each one carries the meaning.

function Svg({ children, className = 'size-6' }: { children: ReactNode; className?: string }): ReactNode {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

/** A warning triangle. Decorative: the message beside it says what is wrong. */
export function WarningIcon(): ReactNode {
  return (
    <Svg className="mt-0.5 size-5 flex-none">
      <path d="M12 3.5 2.5 20h19L12 3.5Z" />
      <path d="M12 10v4.5" />
      <path d="M12 17.5h.01" />
    </Svg>
  );
}

export function SayIcon(): ReactNode {
  return (
    <Svg>
      <path d="M4 5h16v11H10l-6 4V5Z" />
    </Svg>
  );
}

export function LibraryIcon(): ReactNode {
  return (
    <Svg>
      <rect x="4" y="4" width="16" height="5" rx="1.5" />
      <rect x="4" y="10" width="16" height="5" rx="1.5" />
      <rect x="4" y="16" width="16" height="4" rx="1.5" />
    </Svg>
  );
}

export function PracticeIcon(): ReactNode {
  return (
    <Svg>
      <circle cx="12" cy="12" r="9" />
      <path d="M10 8.5v7l5.5-3.5L10 8.5Z" />
    </Svg>
  );
}

/** A toothed cog. It must not look like a sun (a circle with rays), which testers read as a light/dark toggle. */
export function GearIcon(): ReactNode {
  return (
    <Svg>
      <path d="M9.17 5.16L10.84 4.69L11.06 2.04L12.94 2.04L13.16 4.69L14.83 5.16L16.35 6.01L18.37 4.29L19.71 5.63L17.99 7.65L18.84 9.17L19.31 10.84L21.96 11.06L21.96 12.94L19.31 13.16L18.84 14.83L17.99 16.35L19.71 18.37L18.37 19.71L16.35 17.99L14.83 18.84L13.16 19.31L12.94 21.96L11.06 21.96L10.84 19.31L9.17 18.84L7.65 17.99L5.63 19.71L4.29 18.37L6.01 16.35L5.16 14.83L4.69 13.16L2.04 12.94L2.04 11.06L4.69 10.84L5.16 9.17L6.01 7.65L4.29 5.63L5.63 4.29L7.65 6.01Z" />
      <circle cx="12" cy="12" r="3.2" />
    </Svg>
  );
}

export function ChevronDownIcon(): ReactNode {
  return (
    <Svg className="size-4">
      <path d="m6 9 6 6 6-6" />
    </Svg>
  );
}

export function BackIcon(): ReactNode {
  return (
    <Svg>
      <path d="M15 5l-7 7 7 7" />
    </Svg>
  );
}

export function PlayIcon(): ReactNode {
  return (
    <Svg>
      <path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor" />
    </Svg>
  );
}

export function MoreIcon(): ReactNode {
  return (
    <Svg>
      <circle cx="5" cy="12" r="1.5" fill="currentColor" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" />
    </Svg>
  );
}

export function CheckIcon(): ReactNode {
  return (
    <Svg className="size-5">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Svg>
  );
}

export function SpeakerIcon(): ReactNode {
  return (
    <Svg className="size-5">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z" fill="currentColor" />
      <path d="M15.5 9a4 4 0 0 1 0 6" />
      <path d="M17.8 6.5a7.5 7.5 0 0 1 0 11" />
    </Svg>
  );
}

export function CopyIcon(): ReactNode {
  return (
    <Svg className="size-5">
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
    </Svg>
  );
}

export function ClearIcon(): ReactNode {
  return (
    <Svg className="size-5">
      <path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  );
}

export function ChevronLeftIcon(): ReactNode {
  return (
    <Svg className="size-5">
      <path d="m15 6-6 6 6 6" />
    </Svg>
  );
}

export function ChevronRightIcon(): ReactNode {
  return (
    <Svg className="size-5">
      <path d="m9 6 6 6-6 6" />
    </Svg>
  );
}
