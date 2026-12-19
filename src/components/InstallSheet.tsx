import type { ReactNode } from 'react';
import { installSteps, type InstallBrowser } from '../lib/install';
import BottomSheet from './BottomSheet';

interface Props {
  open: boolean;
  onClose: () => void;
  browser: InstallBrowser;
}

/** Step-by-step install instructions for browsers that do not offer a one-tap install. */
export default function InstallSheet({ open, onClose, browser }: Props): ReactNode {
  return (
    <BottomSheet open={open} onClose={onClose} title="Install the app">
      <ol className="list-decimal space-y-2 pl-5 text-sm">
        {installSteps(browser).map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </BottomSheet>
  );
}
