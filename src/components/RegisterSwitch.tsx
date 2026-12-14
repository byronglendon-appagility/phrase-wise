import type { ReactNode } from 'react';
import type { Register } from '../types';

interface Props {
  register: Register;
  busy: boolean;
  onSwitch: (next: Register) => void;
}

/** Asks for the other register. That is a separate phrase, so it can count as a new generation. */
export default function RegisterSwitch({ register, busy, onSwitch }: Props): ReactNode {
  const other: Register = register === 'formal' ? 'informal' : 'formal';
  return (
    <button
      type="button"
      onClick={() => onSwitch(other)}
      disabled={busy}
      className="min-h-11 rounded-lg border border-line-strong px-4 text-sm disabled:opacity-60"
    >
      {busy ? 'Working...' : `Show the ${other} version`}
    </button>
  );
}
