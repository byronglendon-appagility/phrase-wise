// Unit tests for the auto-save decision (src/lib/autoSave.ts). Run with `npm run test:autosave`.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { shouldAutoSave } from '../src/lib/autoSave.ts';

describe('auto-save decision', () => {
  it('saves a new phrase once the library has loaded', () => {
    assert.equal(shouldAutoSave({ libraryReady: true, alreadySaved: false, alreadyTried: false }), true);
  });
  it('waits while the library is still loading, so it cannot overwrite a saved phrase', () => {
    assert.equal(shouldAutoSave({ libraryReady: false, alreadySaved: false, alreadyTried: false }), false);
  });
  it('never touches a phrase that is already saved', () => {
    assert.equal(shouldAutoSave({ libraryReady: true, alreadySaved: true, alreadyTried: false }), false);
  });
  it('does not save again after the learner removed it', () => {
    assert.equal(shouldAutoSave({ libraryReady: true, alreadySaved: false, alreadyTried: true }), false);
  });
});
