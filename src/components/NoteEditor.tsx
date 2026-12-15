import { useState, type ReactNode } from 'react';

interface Props {
  note: string;
  onSave: (next: string) => Promise<void>;
}

const MAX_NOTE = 1000;

/** An "Add a note" button that opens the box. The note saves when you leave the box. */
export default function NoteEditor({ note, onSave }: Props): ReactNode {
  const [open, setOpen] = useState(note !== '');
  const [value, setValue] = useState(note);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');

  async function save(): Promise<void> {
    const next = value.trim();
    if (next === note) return;
    setState('saving');
    try {
      await onSave(next);
      setState('saved');
    } catch {
      setState('failed');
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 text-sm text-primary underline">
        Add a note
      </button>
    );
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
        autoFocus={note === ''}
        onChange={(e) => {
          setValue(e.target.value);
          setState('idle');
        }}
        onBlur={() => void save()}
        className="w-full rounded-lg border border-line-strong bg-surface p-3"
      />
      <p role="status" className="min-h-5 text-sm">
        {state === 'saving' && <span className="text-muted">Saving...</span>}
        {state === 'saved' && <span className="text-success">Saved</span>}
        {state === 'failed' && <span className="text-error">Could not save. Try again.</span>}
      </p>
    </div>
  );
}
