import { useSyncExternalStore, type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

function subscribeOnline(onChange: () => void): () => void {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/** Two thin notices at the top of the app: no connection, and a new version waiting. */
export default function Banners(): ReactNode {
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker
  } = useRegisterSW();

  return (
    <>
      {!online && (
        <p role="status" className="bg-surface p-2 text-center text-sm text-muted">
          You are offline. Saved phrases still play. New phrases need a connection.
        </p>
      )}
      {needRefresh && (
        <div role="status" className="flex items-center justify-center gap-3 bg-primary p-2 text-sm text-on-primary">
          <span>A new version is ready.</span>
          <button
            type="button"
            onClick={() => void updateServiceWorker(true)}
            className="min-h-11 rounded-lg border border-on-primary px-4 font-medium"
          >
            Reload
          </button>
        </div>
      )}
    </>
  );
}
