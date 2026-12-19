// Helpers for offering "install the app". Pure on purpose (no DOM, no React) so node can test them.

export type InstallBrowser = 'chrome-android' | 'samsung' | 'ios' | 'other';

/**
 * Works out which browser's menu to describe. It only chooses which instructions to show, so a wrong
 * guess is harmless: anything unrecognised falls back to the generic steps.
 */
export function detectInstallBrowser(userAgent: string): InstallBrowser {
  if (/SamsungBrowser/i.test(userAgent)) return 'samsung';
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
  if (/Android/i.test(userAgent) && /Chrome\//i.test(userAgent) && !/EdgA|OPR|Firefox|SamsungBrowser/i.test(userAgent)) {
    return 'chrome-android';
  }
  return 'other';
}

export function installSteps(browser: InstallBrowser): string[] {
  switch (browser) {
    case 'chrome-android':
      return ['Tap the three-dot menu at the top right.', 'Tap Install app (or Add to Home screen).', 'Tap Install.'];
    case 'samsung':
      return ['Tap the menu (three lines) at the bottom right.', 'Tap Add page to, then Home screen.', 'Tap Add.'];
    case 'ios':
      return ['Tap the Share button (a square with an arrow).', 'Scroll down and tap Add to Home Screen.', 'Tap Add.'];
    case 'other':
      return [
        "Open your browser's menu.",
        'Look for Install app or Add to Home screen.',
        'If you do not see either, open this page in Chrome and try again.'
      ];
  }
}

/** Where "already asked" is remembered. One key on the device, because installing is per device. */
export const INSTALL_PROMPTED_KEY = 'install-prompted';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** False when storage cannot be read (private browsing), so the popup shows again rather than breaking. */
export function wasPrompted(store: KeyValueStore): boolean {
  try {
    return store.getItem(INSTALL_PROMPTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markPrompted(store: KeyValueStore): void {
  try {
    store.setItem(INSTALL_PROMPTED_KEY, '1');
  } catch {
    // Nothing to do: the popup may show again next visit.
  }
}

export function shouldShowInstallPopup(installed: boolean, prompted: boolean): boolean {
  return !installed && !prompted;
}
