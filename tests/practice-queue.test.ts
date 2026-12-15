// Unit tests for the practice queue (src/lib/practiceQueue.ts). Run with `npm run test:practice`.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { SavedPhrase } from '../src/types/index.ts';
import { buildQueue, shuffled } from '../src/lib/practiceQueue.ts';

const ts = (ms: number): SavedPhrase['savedAt'] => ({ toMillis: () => ms }) as SavedPhrase['savedAt'];

function phrase(id: string, over: Partial<SavedPhrase> = {}): SavedPhrase {
  return {
    cacheKey: id,
    scope: 'shared',
    targetLang: 'ru',
    register: 'formal',
    snapshot: { sourceText: id, translation: id, transliteration: null, respelling: '' },
    audioPath: `audio/${id}.mp3`,
    status: 'practising',
    note: '',
    savedAt: ts(1),
    lastPractisedAt: null,
    lastResult: null,
    ...over
  };
}

const noShuffle = (): number => 0.999999; // keeps every element where it is (j === i)
const ids = (items: SavedPhrase[]): string[] => items.map((s) => s.cacheKey);

describe('practice queue', () => {
  it('only uses phrases marked Practising', () => {
    const queue = buildQueue([phrase('a'), phrase('b', { status: 'learned' }), phrase('c', { status: 'parked' })], 'all', noShuffle);
    assert.deepEqual(ids(queue), ['a']);
  });

  it('puts "Not yet" first, then never practised, then least recently practised', () => {
    const library = [
      phrase('recent', { lastPractisedAt: ts(900), lastResult: 'got_it' }),
      phrase('never'),
      phrase('old', { lastPractisedAt: ts(100), lastResult: 'got_it' }),
      phrase('miss', { lastPractisedAt: ts(800), lastResult: 'not_yet' })
    ];
    assert.deepEqual(ids(buildQueue(library, 'all', noShuffle)), ['miss', 'never', 'old', 'recent']);
  });

  it('cuts to the session length before shuffling, so the neediest phrases are the ones chosen', () => {
    const library = [
      phrase('fresh', { lastPractisedAt: ts(9000), lastResult: 'got_it' }), // least needy: the one left out
      phrase('miss', { lastPractisedAt: ts(800), lastResult: 'not_yet' }),
      phrase('never1'),
      phrase('never2'),
      phrase('old', { lastPractisedAt: ts(100), lastResult: 'got_it' }),
      phrase('mid', { lastPractisedAt: ts(500), lastResult: 'got_it' })
    ];
    // Whatever the shuffle does, the same five are chosen and 'fresh' is not.
    for (const random of [() => 0, () => 0.5, noShuffle]) {
      assert.deepEqual(ids(buildQueue(library, 5, random)).sort(), ['mid', 'miss', 'never1', 'never2', 'old']);
    }
  });

  it('keeps only the first N of the ordered list', () => {
    const library = Array.from({ length: 30 }, (_, i) => phrase(`p${i}`, { lastPractisedAt: ts(1000 + i), lastResult: 'got_it' }));
    const queue = buildQueue(library, 10, noShuffle);
    assert.equal(queue.length, 10);
    // The ten least recently practised are p0..p9.
    assert.deepEqual(ids(queue).sort(), Array.from({ length: 10 }, (_, i) => `p${i}`).sort());
    assert.equal(buildQueue(library, 'all', noShuffle).length, 30);
  });

  it('returns an empty queue for an empty library', () => {
    assert.deepEqual(buildQueue([], 10, noShuffle), []);
  });

  it('the shuffle only reorders, never adds or drops', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    for (const random of [() => 0, () => 0.3, () => 0.7, noShuffle]) {
      assert.deepEqual([...shuffled(items, random)].sort(), items);
    }
  });
});
