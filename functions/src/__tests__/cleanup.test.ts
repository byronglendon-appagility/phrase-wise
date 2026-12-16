import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { legacyProfileFieldsPresent, planCleanup, type LegacyDoc } from '../migrate/cleanup.js';

const doc = (collection: 'saved' | 'reviews', id: string, targetLang: unknown): LegacyDoc => ({ collection, id, targetLang });
const copies = (...keys: string[]) => (c: string, lang: string, id: string): boolean => keys.includes(`${c}/${lang}/${id}`);

describe('legacy cleanup plan', () => {
  it('marks a document with a copy at its new path as deletable', () => {
    const plan = planCleanup([doc('saved', 'a', 'ru')], copies('saved/ru/a'));
    assert.deepEqual(plan.deletable, [{ collection: 'saved', id: 'a', lang: 'ru' }]);
    assert.deepEqual(plan.blocked, []);
  });

  it('blocks a document that has no copy, and never lists it as deletable', () => {
    const plan = planCleanup([doc('reviews', 'r1', 'de')], copies());
    assert.deepEqual(plan.deletable, []);
    assert.deepEqual(plan.blocked, [{ collection: 'reviews', id: 'r1', reason: 'no-copy' }]);
  });

  it('looks for the copy under the document’s own language', () => {
    const plan = planCleanup([doc('saved', 'a', 'ru')], copies('saved/de/a'));
    assert.equal(plan.deletable.length, 0);
    assert.equal(plan.blocked[0]?.reason, 'no-copy');
  });

  it('blocks an unsupported or missing targetLang without asking about a copy', () => {
    let asked = 0;
    const plan = planCleanup([doc('saved', 'x', 'xx'), doc('reviews', 'y', undefined)], () => {
      asked += 1;
      return true;
    });
    assert.equal(asked, 0);
    assert.deepEqual(
      plan.blocked.map((b) => b.reason),
      ['unsupported-language', 'unsupported-language']
    );
  });

  it('keeps deletable and blocked documents apart in mixed input', () => {
    const plan = planCleanup(
      [doc('saved', 'a', 'ru'), doc('saved', 'b', 'de'), doc('reviews', 'r', 'ru')],
      copies('saved/ru/a', 'reviews/ru/r')
    );
    assert.deepEqual(plan.deletable.map((d) => d.id), ['a', 'r']);
    assert.deepEqual(plan.blocked.map((b) => b.id), ['b']);
  });
});

describe('legacy profile fields', () => {
  it('lists only the legacy names that are present', () => {
    assert.deepEqual(
      legacyProfileFieldsPresent({ learnerName: 'x', slowRate: 0.8, defaultRegister: 'formal', show: {} }),
      ['defaultRegister', 'show']
    );
  });
  it('returns nothing for a clean or missing profile', () => {
    assert.deepEqual(legacyProfileFieldsPresent({ learnerName: 'x', slowRate: 0.8, activeLang: 'ru' }), []);
    assert.deepEqual(legacyProfileFieldsPresent(null), []);
  });
});
