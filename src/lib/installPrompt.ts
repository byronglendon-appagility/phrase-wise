import { useSyncExternalStore } from 'react';
import { isInstalledApp } from './backStack';
import { detectInstallBrowser, type InstallBrowser, type KeyValueStore } from './install';

/** The browser's one-shot install event (Chrome on Android and desktop). Not in TypeScript's DOM types. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallState {
  event: BeforeInstallPromptEvent | null;
  installed: boolean;
}

// The event fires once, early, maybe before any screen exists, so it is caught at start-up and kept here.
let state: InstallState = { event: null, installed: false };
const listeners = new Set<() => void>();

function setState(next: InstallState): void {
  state = next;
  listeners.forEach((l) => l());
}

export function captureInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Stop the browser's own mini-bar; the app's buttons start the dialog instead.
    e.preventDefault();
    setState({ ...state, event: e as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => setState({ event: null, installed: true }));
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

const BROWSER: InstallBrowser = detectInstallBrowser(navigator.userAgent);

export interface InstallInfo {
  /** The app is already installed or running installed. */
  installed: boolean;
  /** The browser has offered a one-tap install, so the button can open its dialog. */
  canPrompt: boolean;
  browser: InstallBrowser;
  /** Opens the browser's install dialog. Must be called from a tap. Does nothing without an event. */
  install: () => Promise<void>;
}

async function install(): Promise<void> {
  const event = state.event;
  if (!event) return;
  try {
    await event.prompt();
    await event.userChoice;
  } catch {
    // The dialog could not open; the steps sheet is still available.
  }
  // The event can be used once either way.
  setState({ ...state, event: null });
}

export function useInstall(): InstallInfo {
  const snapshot = useSyncExternalStore(subscribe, () => state);
  return {
    installed: snapshot.installed || isInstalledApp(),
    canPrompt: snapshot.event !== null,
    browser: BROWSER,
    install
  };
}

const noStore: KeyValueStore = { getItem: () => null, setItem: () => undefined };

/** The device's local storage, or a store that remembers nothing when the browser blocks it. */
export function deviceStore(): KeyValueStore {
  try {
    return window.localStorage;
  } catch {
    return noStore;
  }
}
