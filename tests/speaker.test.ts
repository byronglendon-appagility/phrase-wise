// Unit tests for the speaker-gender helpers (src/lib/speaker.ts). Run with `npm run test:speaker`.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SPEAKER, needsSpeakerChoice, speakerFor } from '../src/lib/speaker.ts';

describe('speakerFor', () => {
  it('sends nothing for languages that do not use a speaker gender', () => {
    assert.equal(speakerFor('ru', { speakerGender: 'male' }), undefined);
    assert.equal(speakerFor('de', { speakerGender: null }), undefined);
  });
  it('sends the learner\'s choice for Hindi', () => {
    assert.equal(speakerFor('hi', { speakerGender: 'male' }), 'male');
    assert.equal(speakerFor('hi', { speakerGender: 'female' }), 'female');
  });
  it('falls back to female before the learner has chosen', () => {
    assert.equal(DEFAULT_SPEAKER, 'female');
    assert.equal(speakerFor('hi', { speakerGender: null }), 'female');
  });
});

describe('needsSpeakerChoice', () => {
  it('is true only for a gendered language with no choice yet', () => {
    assert.equal(needsSpeakerChoice('hi', { speakerGender: null }), true);
    assert.equal(needsSpeakerChoice('hi', { speakerGender: 'female' }), false);
    assert.equal(needsSpeakerChoice('hi', { speakerGender: 'male' }), false);
    assert.equal(needsSpeakerChoice('ru', { speakerGender: null }), false);
    assert.equal(needsSpeakerChoice('de', { speakerGender: null }), false);
  });
});
