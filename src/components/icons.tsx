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

export function GearIcon(): ReactNode {
  return (
    <Svg>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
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
