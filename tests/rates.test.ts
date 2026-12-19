import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NORMAL_RATE,
  NORMAL_RATE_MAX,
  NORMAL_RATE_MIN,
  playbackRates,
  readNormalRate
} from '../src/lib/rates.ts';

describe('readNormalRate', () => {
  it('gives 0.9 when nothing usable is stored (every existing learner)', () => {
    assert.equal(DEFAULT_NORMAL_RATE, 0.9);
    for (const v of [undefined, null, '0.8', Number.NaN, Number.POSITIVE_INFINITY, {}]) {
      assert.equal(readNormalRate(v), 0.9);
    }
  });
  it('keeps a stored value that is in range', () => {
    assert.equal(readNormalRate(0.85), 0.85);
    assert.equal(readNormalRate(1), 1);
    assert.equal(readNormalRate(NORMAL_RATE_MIN), NORMAL_RATE_MIN);
  });
  it('clamps a value that is out of range', () => {
    assert.equal(readNormalRate(0.2), NORMAL_RATE_MIN);
    assert.equal(readNormalRate(3), NORMAL_RATE_MAX);
  });
});

describe('playbackRates', () => {
  it('uses the two speeds as set when Normal is the faster one', () => {
    assert.deepEqual(playbackRates({ normalRate: 0.9, slowRate: 0.8 }), { normal: 0.9, slow: 0.8 });
  });
  it('never lets Slow be faster than Normal', () => {
    assert.deepEqual(playbackRates({ normalRate: 0.75, slowRate: 0.8 }), { normal: 0.75, slow: 0.75 });
    assert.deepEqual(playbackRates({ normalRate: 0.7, slowRate: 1 }), { normal: 0.7, slow: 0.7 });
  });
  it('plays exactly as before at 1.0x', () => {
    assert.deepEqual(playbackRates({ normalRate: 1, slowRate: 0.8 }), { normal: 1, slow: 0.8 });
  });
});
