import { useState, type ReactNode } from 'react';

interface Props {
  note: string;
  onSave: (next: string) => Promise<void>;
}

const MAX_NOTE = 1000;

export default function NoteEditor({ note, onSave }: Props): ReactNode {
  const [value, setValue] = useState(note);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');

  async function save(): Promise<void> {
    setState('saving');
    try {
      await onSave(value.trim());
      setState('saved');
    } catch {
      setState('failed');
    }
  }

  return (
    <div className="space-y-2">
      <label className="block text-sm text-muted" htmlFor="note">
        Your note
      </label>
      <textarea
        id="note"
        value={value}
        maxLength={MAX_NOTE}
        rows={3}
        onChange={(e) => {
          setValue(e.target.value);
          setState('idle');
        }}
        className="w-full rounded-lg border border-line-strong bg-surface p-3"
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => void save()}
          disabled={state === 'saving' || value.trim() === note}
          className="min-h-11 rounded-lg border border-primary px-4 text-primary disabled:opacity-60"
        >
          Save note
        </button>
        {state === 'saved' && <span className="text-sm text-success">Saved</span>}
        {state === 'failed' && <span className="text-sm text-error">Could not save. Try again.</span>}
      </div>
    </div>
  );
}
