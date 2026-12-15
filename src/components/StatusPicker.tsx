import type { ReactNode } from 'react';
import type { SavedStatus } from '../types';

interface Props {
  status: SavedStatus;
  onChange: (next: SavedStatus) => void;
}

const OPTIONS: { value: SavedStatus; label: string }[] = [
  { value: 'practising', label: 'Practising' },
  { value: 'learned', label: 'Learned' },
  { value: 'parked', label: 'Parked' }
];

export default function StatusPicker({ status, onChange }: Props): ReactNode {
  return (
    <div role="radiogroup" aria-label="Status" className="flex gap-2">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={status === o.value}
          onClick={() => onChange(o.value)}
          className={
            status === o.value
              ? 'min-h-11 flex-1 rounded-lg border border-primary bg-primary-soft px-2 text-sm font-medium text-primary'
              : 'min-h-11 flex-1 rounded-lg border border-line-strong px-2 text-sm'
          }
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
