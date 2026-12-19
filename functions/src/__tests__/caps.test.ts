import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { capVerdict, dayKey } from '../caps.js';
import { GLOBAL_DAILY_CAP, GLOBAL_DAILY_WORD_CAP, USER_DAILY_CAP, USER_DAILY_WORD_CAP } from '../config.js';

describe('dayKey (Pacific/Auckland calendar day)', () => {
  it('rolls over at Auckland midnight, not UTC midnight', () => {
    // December is NZ summer time (UTC+13). 10:59 UTC on 5 Dec is 23:59 on 5 Dec in Auckland.
    assert.equal(dayKey(new Date('2026-12-05T10:59:00Z')), '2026-12-05');
    assert.equal(dayKey(new Date('2026-12-05T11:01:00Z')), '2026-12-06');
  });
  it('follows the daylight saving change (UTC+12 in winter)', () => {
    // July is NZ winter time (UTC+12). 11:59 UTC on 5 Jul is 23:59 on 5 Jul in Auckland.
    assert.equal(dayKey(new Date('2026-07-05T11:59:00Z')), '2026-07-05');
    assert.equal(dayKey(new Date('2026-07-05T12:01:00Z')), '2026-07-06');
  });
  it('uses the YYYY-MM-DD shape', () => {
    assert.match(dayKey(new Date()), /^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('capVerdict', () => {
  it('lets a phrase through under both phrase limits', () => {
    assert.deepEqual(capVerdict(USER_DAILY_CAP - 1, GLOBAL_DAILY_CAP - 1, 'phrase'), { ok: true });
  });
  it('uses the phrase limits for phrases and the word limits for words', () => {
    // 100 phrase generations is over the phrase user cap but far under the word cap.
    assert.deepEqual(capVerdict(USER_DAILY_CAP, 0, 'phrase'), { ok: false, capScope: 'user' });
    assert.deepEqual(capVerdict(USER_DAILY_CAP, 0, 'word'), { ok: true });
    assert.deepEqual(capVerdict(USER_DAILY_WORD_CAP, 0, 'word'), { ok: false, capScope: 'user' });
    assert.deepEqual(capVerdict(USER_DAILY_WORD_CAP, 0, 'phrase'), { ok: false, capScope: 'user' });
  });
  it('checks the global limit first', () => {
    assert.deepEqual(capVerdict(USER_DAILY_WORD_CAP, GLOBAL_DAILY_WORD_CAP, 'word'), { ok: false, capScope: 'global' });
    assert.deepEqual(capVerdict(0, GLOBAL_DAILY_CAP, 'phrase'), { ok: false, capScope: 'global' });
    assert.deepEqual(capVerdict(0, GLOBAL_DAILY_CAP, 'word'), { ok: true });
  });
  it('has the agreed word limits', () => {
    assert.equal(USER_DAILY_WORD_CAP, 200);
    assert.equal(GLOBAL_DAILY_WORD_CAP, 500);
  });
});
