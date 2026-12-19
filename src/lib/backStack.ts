// A stack of "layers" mapped onto the browser history, so the phone's Back button steps back
// one screen at a time instead of closing the installed app. Going deeper pushes a layer and a
// history entry; Back pops the top layer. This is the same push/pop idea as Ionic's navigation
// stack, without the framework.

/** The slice of window.history the stack uses. A test passes a fake. */
export interface HistoryLike {
  readonly state: unknown;
  pushState(state: unknown, unused: string): void;
  replaceState(state: unknown, unused: string): void;
  go(delta: number): void;
}

export interface BackStack {
  /** Add a layer and a history entry. `onBack` runs when the user presses Back on this layer. Returns the layer id. */
  push(onBack: () => void): number;
  /** The app closed this layer itself. Remove it, and any layers above it, and their history entries. Unknown ids are ignored. */
  drop(id: number): void;
  /** Call from the window's popstate event. */
  handlePop(state: unknown): void;
  /** Mark the current entry as the root (depth 0). Call once at startup. */
  init(): void;
  /**
   * Put a guard under every other layer, so Back from the root warns before it leaves. The first Back
   * calls `onWarn` and stays; a second Back within `windowMs` leaves. Returns a function that removes the guard.
   */
  guardRoot(onWarn: () => void, windowMs: number): () => void;
}

interface Layer {
  id: number;
  onBack: () => void;
}

/** Every entry the stack creates carries its depth, so a stray entry can be told apart from a real one. */
function depthOf(state: unknown): number {
  if (typeof state === 'object' && state !== null && 'depth' in state) {
    const depth = (state as { depth: unknown }).depth;
    if (typeof depth === 'number' && Number.isInteger(depth) && depth >= 0) return depth;
  }
  return 0;
}

export function createBackStack(history: HistoryLike): BackStack {
  const layers: Layer[] = [];
  let nextId = 1;
  // The History API has no "remove this entry" call. Closing a layer from the UI has to walk the
  // history back with go(), and the popstate that causes must not be mistaken for a Back press.
  let ignoredPops = 0;
  // go() is asynchronous. A pushState issued while one is still travelling would land in the wrong
  // place, so pushes wait until the move has landed.
  const deferred: Layer[] = [];

  function pushNow(layer: Layer): void {
    layers.push(layer);
    history.pushState({ depth: layers.length }, '');
  }

  const api: BackStack = {
    init(): void {
      // No URL argument, so the address bar is unchanged.
      history.replaceState({ depth: 0 }, '');
    },

    push(onBack: () => void): number {
      const layer: Layer = { id: nextId++, onBack };
      if (ignoredPops > 0) deferred.push(layer);
      else pushNow(layer);
      return layer.id;
    },

    drop(id: number): void {
      // A layer still waiting for its push was never in the history, so cancelling it (and any
      // waiting above it) needs no history move.
      const waiting = deferred.findIndex((l) => l.id === id);
      if (waiting !== -1) {
        deferred.splice(waiting);
        return;
      }
      const index = layers.findIndex((l) => l.id === id);
      // Ignoring unknown ids makes a double drop harmless, e.g. a screen unmounting after its
      // parent already dropped the layer it sat on.
      if (index === -1) return;
      const count = layers.length - index;
      layers.splice(index);
      // One go(-count) fires one popstate, however many entries it crosses.
      ignoredPops += 1;
      history.go(-count);
    },

    handlePop(state: unknown): void {
      if (ignoredPops > 0) {
        ignoredPops -= 1;
        if (ignoredPops === 0) {
          for (const layer of deferred.splice(0)) pushNow(layer);
        }
        return;
      }
      const target = depthOf(state);
      if (target < layers.length) {
        // The user pressed Back: unwind from the top down to the entry they landed on.
        while (layers.length > target) layers.pop()?.onBack();
      } else if (target > layers.length) {
        // A forward move, or an entry left over from before a reload. The app no longer has a
        // layer for it, so step back to where the stack says we are.
        ignoredPops += 1;
        history.go(layers.length - target);
      }
    },

    guardRoot(onWarn: () => void, windowMs: number): () => void {
      let windowOpen = false;
      let disposed = false;
      let current: number | null = null;
      let windowTimer: ReturnType<typeof setTimeout> | undefined;
      let rearmTimer: ReturnType<typeof setTimeout> | undefined;

      function arm(): void {
        current = api.push(onGuardBack);
      }

      function onGuardBack(): void {
        current = null;
        if (disposed) return;
        if (windowOpen) {
          // The second Back: leave. We are on the app's first history entry, so one more step back exits.
          clearTimeout(windowTimer);
          windowOpen = false;
          history.go(-1);
          return;
        }
        windowOpen = true;
        windowTimer = setTimeout(() => {
          windowOpen = false;
        }, windowMs);
        onWarn();
        // Not now: this runs inside the loop that unwinds the stack, which would pop the new guard straight away.
        rearmTimer = setTimeout(() => {
          if (!disposed) arm();
        }, 0);
      }

      arm();
      return () => {
        disposed = true;
        clearTimeout(windowTimer);
        clearTimeout(rearmTimer);
        if (current !== null) api.drop(current);
        current = null;
      };
    }
  };
  return api;
}

let stack: BackStack | null = null;

// Created on first use rather than at import, so this file can be imported where there is no window.
function browserStack(): BackStack {
  stack ??= createBackStack(window.history);
  return stack;
}

function onPop(event: PopStateEvent): void {
  browserStack().handlePop(event.state);
}

/** True in the installed app (home-screen icon), where Back would close the app. False in a normal browser tab. */
export function isInstalledApp(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** How long after the warning a second Back still leaves. */
const EXIT_WINDOW_MS = 3000;

/**
 * In the installed app, make the first Back from the bottom screen warn instead of closing the app.
 * Does nothing in a browser tab, where Back should just go to the previous page. Returns a function
 * that removes the guard, or null when none was installed.
 */
export function armExitGuard(onWarn: () => void): (() => void) | null {
  if (!isInstalledApp()) return null;
  return browserStack().guardRoot(onWarn, EXIT_WINDOW_MS);
}

/** Call once at startup, outside React (StrictMode runs effects twice). */
export function initBackStack(): void {
  browserStack().init();
  window.addEventListener('popstate', onPop);
}

export function pushLayer(onBack: () => void): number {
  return browserStack().push(onBack);
}

export function dropLayer(id: number): void {
  browserStack().drop(id);
}

// Editing this file in dev re-runs it, which would add a second listener.
import.meta.hot?.dispose(() => window.removeEventListener('popstate', onPop));
