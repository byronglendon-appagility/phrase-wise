import { useEffect, useRef, type ReactNode } from 'react';
import { dropLayer, pushLayer } from '../lib/backStack';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Extra controls beside Close, such as a ⋯ menu. */
  actions?: ReactNode;
  children: ReactNode;
}

/** A panel that slides up from the bottom. Android Back closes it (it holds a back-stack layer while open). */
export default function BottomSheet({ open, onClose, title, actions, children }: Props): ReactNode {
  const panel = useRef<HTMLDivElement>(null);
  const layer = useRef<number | null>(null);
  // The latest onClose, so the effect below does not have to re-run (and re-push a layer) when the parent re-renders.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.focus();
    layer.current = pushLayer(() => {
      // Back already consumed the history entry, so there is nothing to drop.
      layer.current = null;
      closeRef.current();
    });
    return () => {
      if (layer.current !== null) {
        dropLayer(layer.current);
        layer.current = null;
      }
      opener?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        // React events bubble through portals, so without this an Escape in a sheet opened on top of
        // another sheet (a word lookup over the phrase sheet) would close both.
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="absolute inset-0 bg-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="absolute inset-x-0 bottom-0 mx-auto max-h-[90%] max-w-2xl overflow-y-auto rounded-t-2xl bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] outline-none"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <div className="flex shrink-0 items-center">
            {actions}
            <button type="button" onClick={onClose} className="min-h-11 px-2 text-sm text-primary underline">
              Close
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
