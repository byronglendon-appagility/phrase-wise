import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sameWords } from '../roundtrip.js';

describe('sameWords', () => {
  it('ignores case, punctuation and spacing', () => {
    assert.equal(sameWords('Danke schön!', 'danke   schön'), true);
  });
  it('ignores the Russian stress mark', () => {
    assert.equal(sameWords('Спасибо', 'Спаси\u0301бо'), true);
  });
  it('keeps Russian words apart', () => {
    assert.equal(sameWords('Спасибо', 'Пожалуйста'), false);
  });
  it('matches Hindi that differs only in spacing and punctuation', () => {
    assert.equal(sameWords('आप कैसे हैं?', 'आप  कैसे हैं'), true);
  });
  it('does not match Hindi that differs in a vowel sign', () => {
    // कैसे (kaise) against कैसा (kaisa): same letters apart from the final vowel sign.
    assert.equal(sameWords('आप कैसे हैं', 'आप कैसा हैं'), false);
    assert.equal(sameWords('थका हूँ', 'थकी हूँ'), false);
  });
  it('does not match empty text', () => {
    assert.equal(sameWords('', ''), false);
    assert.equal(sameWords('   ', 'x'), false);
  });
});
