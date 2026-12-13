import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isAllowed } from '../auth.js';

// Fake addresses only. The real allow-list lives in the gitignored functions/.env file.
const emails = ['person@example.test'];
const domains = ['company.test'];

describe('isAllowed', () => {
  it('allows a listed email and a listed domain, case-insensitively', () => {
    assert.equal(isAllowed('Person@Example.test', true, emails, domains), true);
    assert.equal(isAllowed('anyone@company.test', true, emails, domains), true);
  });
  it('refuses an unlisted email and a look-alike domain', () => {
    assert.equal(isAllowed('stranger@example.test', true, emails, domains), false);
    assert.equal(isAllowed('x@evil-company.test', true, emails, domains), false);
    assert.equal(isAllowed('x@company.test.evil', true, emails, domains), false);
  });
  it('refuses an unverified email even if it is listed', () => {
    assert.equal(isAllowed('person@example.test', false, emails, domains), false);
  });
  it('refuses everyone when both lists are empty', () => {
    assert.equal(isAllowed('person@example.test', true, [], []), false);
  });
});
