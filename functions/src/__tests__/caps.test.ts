import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey } from '../caps.js';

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
