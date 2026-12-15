import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { planLearner, type LegacyReview, type LegacySaved, type Ts } from '../migrate/per-language.js';

const ts = (ms: number): Ts => ({ toMillis: () => ms });
const saved = (id: string, targetLang: unknown, ms: number | null): LegacySaved<Ts> => ({
  id,
  targetLang,
  savedAt: ms === null ? null : ts(ms),
  data: { cacheKey: id, targetLang }
});
const review = (id: string, targetLang: unknown, cacheKey: string, result: string, ms: number): LegacyReview<Ts> => ({
  id,
  targetLang,
  cacheKey,
  at: ts(ms),
  data: { cacheKey, targetLang, result }
});

describe('per-language migration plan', () => {
  it('splits saved phrases and reviews by language', () => {
    const plan = planLearner(null, [saved('a', 'ru', 1), saved('b', 'de', 2), saved('c', 'ru', 3)], [
      review('r1', 'ru', 'a', 'got_it', 10),
      review('r2', 'de', 'b', 'not_yet', 11)
    ]);
    assert.deepEqual(plan.saved.map((s) => `${s.lang}:${s.id}`).sort(), ['de:b', 'ru:a', 'ru:c']);
    assert.deepEqual(plan.reviews.map((r) => `${r.lang}:${r.id}`).sort(), ['de:r2', 'ru:r1']);
    assert.deepEqual(plan.langDocs.map((l) => l.lang), ['de', 'ru']);
  });

  it('takes lastResult from the latest review of the same phrase in the same language', () => {
    const plan = planLearner(null, [saved('a', 'ru', 1), saved('b', 'ru', 1)], [
      review('r1', 'ru', 'a', 'not_yet', 10),
      review('r2', 'ru', 'a', 'got_it', 20),
      review('r3', 'de', 'b', 'not_yet', 30) // another language: must not count for the Russian 'b'
    ]);
    const byId = new Map(plan.saved.map((s) => [s.id, s.data.lastResult]));
    assert.equal(byId.get('a'), 'got_it');
    assert.equal(byId.get('b'), null);
  });

  it('keeps a lastResult that is already stored', () => {
    const s = saved('a', 'ru', 1);
    s.data.lastResult = 'not_yet';
    const plan = planLearner(null, [s], [review('r1', 'ru', 'a', 'got_it', 10)]);
    assert.equal(plan.saved[0]?.data.lastResult, 'not_yet');
  });

  it('reports documents with an unsupported language and does not copy them', () => {
    const plan = planLearner(null, [saved('a', 'xx', 1), saved('b', undefined, 1)], [review('r1', 'fr', 'a', 'got_it', 1)]);
    assert.equal(plan.saved.length, 0);
    assert.equal(plan.reviews.length, 0);
    assert.equal(plan.skipped.length, 3);
    assert.equal(plan.langDocs.length, 0);
  });

  it('builds language settings from the old profile', () => {
    const plan = planLearner(
      { defaultTargetLang: 'de', defaultRegister: 'informal', show: { cyrillic: false, transliteration: true, respelling: false } },
      [saved('a', 'ru', 5), saved('b', 'ru', 3)],
      [review('r1', 'ru', 'a', 'got_it', 40), review('r2', 'ru', 'b', 'got_it', 90)]
    );
    assert.deepEqual(plan.langDocs.map((l) => l.lang), ['de', 'ru']); // de from the old default, with no data
    const ru = plan.langDocs.find((l) => l.lang === 'ru');
    assert.equal(ru?.register, 'informal');
    assert.deepEqual(ru?.display, { nativeScript: false, romanisation: true, pronunciation: false });
    assert.equal(ru?.startedAt?.toMillis(), 3);
    assert.equal(ru?.lastPractisedAt?.toMillis(), 90);
    assert.equal(plan.langDocs.find((l) => l.lang === 'de')?.startedAt, null);
    assert.equal(plan.activeLang, 'de');
  });

  it('does not change an active language that is already set', () => {
    const plan = planLearner({ defaultTargetLang: 'ru', activeLang: 'de' }, [saved('a', 'ru', 1)], []);
    assert.equal(plan.activeLang, null);
  });

  it('falls back to the first language with data when the profile has no default', () => {
    assert.equal(planLearner(null, [saved('a', 'de', 1)], []).activeLang, 'de');
    assert.equal(planLearner(null, [], []).activeLang, null);
  });
});
