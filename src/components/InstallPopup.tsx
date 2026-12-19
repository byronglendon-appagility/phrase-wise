import { useState, type ReactNode } from 'react';
import { brand } from '../lib/brand';
import { markPrompted, shouldShowInstallPopup, wasPrompted } from '../lib/install';
import { deviceStore, useInstall } from '../lib/installPrompt';
import InstallSheet from './InstallSheet';

/**
 * Offered once per device after sign-in, on Say. Installing or tapping Not now ends it for good on this
 * device; ignoring it shows it again next visit. Settings keeps an install row either way.
 */
export default function InstallPopup(): ReactNode {
  const { installed, canPrompt, browser, install } = useInstall();
  const [prompted, setPrompted] = useState(() => wasPrompted(deviceStore()));
  const [stepsOpen, setStepsOpen] = useState(false);

  // Desktop browsers with no install event have nothing useful to say here; Settings still has the row.
  const hasAnswer = canPrompt || browser !== 'other';
  if (!hasAnswer || !shouldShowInstallPopup(installed, prompted)) return null;

  function answered(): void {
    markPrompted(deviceStore());
    setPrompted(true);
  }

  async function onInstall(): Promise<void> {
    if (canPrompt) {
      await install();
      answered();
    } else {
      // Keep the card until the steps are read, so closing the sheet does not lose the way back.
      setStepsOpen(true);
    }
  }

  return (
    <>
      <div role="group" aria-labelledby="install-popup-title" className="space-y-3 rounded-lg border border-line-strong bg-surface p-4">
        <p id="install-popup-title" className="font-medium">
          Add {brand.appName} to your home screen
        </p>
        <p className="text-sm text-muted">It opens like an app, with its own icon.</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void onInstall()}
            className="min-h-11 flex-1 rounded-lg bg-primary px-4 font-medium text-on-primary"
          >
            Install
          </button>
          <button type="button" onClick={answered} className="min-h-11 flex-1 rounded-lg border border-line-strong px-4 font-medium">
            Not now
          </button>
        </div>
      </div>
      <InstallSheet
        open={stepsOpen}
        onClose={() => {
          setStepsOpen(false);
          answered();
        }}
        browser={browser}
      />
    </>
  );
}
