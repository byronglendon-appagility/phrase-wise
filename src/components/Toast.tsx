import { useEffect, type ReactNode } from 'react';

export interface ToastData {
  /** Changes with every toast, so a new one restarts the timer even when the text is the same. */
  id: number;
  message: string;
  action?: { label: string; run: () => void };
  /** Runs when the toast goes away without its action being used. */
  onExpire?: () => void;
  /** Milliseconds on screen. Default 3000. */
  ms?: number;
}

interface Props {
  toast: ToastData | null;
  onDismiss: () => void;
}

/** A short message above the tab bar. Announced to screen readers; goes away by itself. */
export default function Toast({ toast, onDismiss }: Props): ReactNode {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      toast.onExpire?.();
      onDismiss();
    }, toast.ms ?? 3000);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4">
      {toast && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg bg-ink px-4 py-2 text-surface shadow-lg">
          <span>{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.run();
                onDismiss();
              }}
              className="min-h-11 px-2 font-semibold underline"
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
