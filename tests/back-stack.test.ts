// Unit tests for the back stack (src/lib/backStack.ts). Run with `npm run test:nav`.
// A fake history stands in for window.history. Like the browser, go() only moves the cursor:
// the test delivers the popstate itself, so it controls when the move "lands".
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createBackStack, type BackStack, type HistoryLike } from '../src/lib/backStack.ts';

interface FakeHistory extends HistoryLike {
  entries: unknown[];
  cursor: number;
  /** Deliver the popstate for a move that has happened. */
  land(): void;
}

function fakeHistory(onPop: (state: unknown) => void): FakeHistory {
  const h: FakeHistory = {
    entries: [null],
    cursor: 0,
    get state(): unknown {
      return h.entries[h.cursor];
    },
    pushState(state: unknown): void {
      // Pushing drops any forward entries, as the browser does.
      h.entries = [...h.entries.slice(0, h.cursor + 1), state];
      h.cursor = h.entries.length - 1;
    },
    replaceState(state: unknown): void {
      h.entries[h.cursor] = state;
    },
    go(delta: number): void {
      h.cursor = Math.max(0, Math.min(h.entries.length - 1, h.cursor + delta));
    },
    land(): void {
      onPop(h.entries[h.cursor]);
    }
  };
  return h;
}

describe('back stack', () => {
  let history: FakeHistory;
  let stack: BackStack;
  let backs: string[];

  beforeEach(() => {
    backs = [];
    stack = createBackStack({
      get state() {
        return history.state;
      },
      pushState: (s, u) => history.pushState(s, u),
      replaceState: (s, u) => history.replaceState(s, u),
      go: (d) => history.go(d)
    });
    history = fakeHistory((state) => stack.handlePop(state));
    stack.init();
  });

  it('init marks the current entry as the root without adding one', () => {
    assert.equal(history.entries.length, 1);
    assert.deepEqual(history.entries[0], { depth: 0 });
  });

  it('Back on a pushed layer runs its onBack once', () => {
    stack.push(() => backs.push('a'));
    assert.equal(history.cursor, 1);
    history.go(-1); // the user presses Back
    history.land();
    assert.deepEqual(backs, ['a']);
  });

  it('Back twice unwinds the top layer first, then the one below', () => {
    stack.push(() => backs.push('tab'));
    stack.push(() => backs.push('session'));
    history.go(-1);
    history.land();
    history.go(-1);
    history.land();
    assert.deepEqual(backs, ['session', 'tab']);
  });

  it('dropping the only layer returns to the root and does not run onBack', () => {
    const id = stack.push(() => backs.push('a'));
    stack.drop(id);
    history.land(); // the popstate the drop caused
    assert.equal(history.cursor, 0);
    assert.deepEqual(backs, []);
  });

  it('dropping a lower layer also drops the layer above it, with one ignored popstate', () => {
    const tab = stack.push(() => backs.push('tab'));
    stack.push(() => backs.push('session'));
    stack.drop(tab);
    history.land();
    assert.equal(history.cursor, 0);
    assert.deepEqual(backs, []);
    // A later Back press is a real one again: nothing is left to pop, and nothing moves.
    history.land();
    assert.deepEqual(backs, []);
  });

  it('dropping an unknown or already dropped id does not move the history', () => {
    const id = stack.push(() => backs.push('a'));
    stack.drop(id);
    history.land();
    const cursor = history.cursor;
    stack.drop(id);
    stack.drop(999);
    assert.equal(history.cursor, cursor);
  });

  it('a push made while a drop is still travelling waits until it lands', () => {
    const id = stack.push(() => backs.push('first'));
    stack.drop(id); // go(-1) is now "in flight"
    stack.push(() => backs.push('second'));
    assert.equal(history.entries.length, 2, 'no entry was pushed yet');
    history.land(); // the drop lands, the deferred push runs
    assert.equal(history.cursor, 1);
    assert.deepEqual(history.entries[1], { depth: 1 });
    history.go(-1);
    history.land();
    assert.deepEqual(backs, ['second']);
  });

  it('dropping a layer that is still waiting for its push cancels it without moving the history', () => {
    const first = stack.push(() => backs.push('first'));
    stack.drop(first); // go(-1) in flight
    const second = stack.push(() => backs.push('second')); // deferred
    stack.drop(second); // cancelled before it ever reached the history
    history.land();
    assert.equal(history.cursor, 0);
    // Only the first layer's (now forward) entry exists; the cancelled one never added another.
    assert.equal(history.entries.length, 2, 'the cancelled layer left no entry');
    assert.deepEqual(backs, []);
  });

  it('a forward move to a layer the stack no longer has is undone', () => {
    const id = stack.push(() => backs.push('a'));
    stack.drop(id);
    history.land();
    assert.equal(history.cursor, 0);
    history.go(1); // the browser's Forward button
    history.land();
    assert.equal(history.cursor, 0, 'stepped back to the root');
    assert.deepEqual(backs, []);
  });
});
