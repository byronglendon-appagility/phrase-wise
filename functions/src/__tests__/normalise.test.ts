import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cacheKey, germanSounds, normaliseText, stripStress } from '../normalise.js';
import { GOLDEN_KEYS } from './golden.js';

describe('normaliseText', () => {
  it('trims, collapses spaces, lowercases and drops a trailing . or !', () => {
    assert.equal(normaliseText('  Thank   you. '), 'thank you');
    assert.equal(normaliseText('Thank you!'), 'thank you');
    assert.equal(normaliseText('Thank you!!.'), 'thank you');
    assert.equal(normaliseText('THANK YOU'), 'thank you');
  });
  it('keeps a trailing ? so a question and a statement stay separate', () => {
    assert.equal(normaliseText('Do you speak English?'), 'do you speak english?');
    assert.notEqual(normaliseText('Do you speak English?'), normaliseText('Do you speak English'));
  });
  it('normalises Unicode to NFC', () => {
    assert.equal(normaliseText('Café'), normaliseText('Café'));
  });
});

describe('cacheKey', () => {
  const base = { targetLang: 'ru', normalisedText: 'thank you', register: 'formal' } as const;
  it('is stable for the same input', () => {
    assert.equal(cacheKey(base), cacheKey({ ...base }));
    assert.match(cacheKey(base), /^[0-9a-f]{64}$/);
  });
  it('changes with language, text and register', () => {
    assert.notEqual(cacheKey(base), cacheKey({ ...base, targetLang: 'de' }));
    assert.notEqual(cacheKey(base), cacheKey({ ...base, normalisedText: 'thanks' }));
    assert.notEqual(cacheKey(base), cacheKey({ ...base, register: 'informal' }));
  });
});

describe('cacheKey, Russian and German (unchanged by Hindi)', () => {
  for (const [name, expected] of Object.entries(GOLDEN_KEYS)) {
    it(`${name} keeps its key`, () => {
      const [lang, register, text] = name.split('|') as ['ru' | 'de', 'formal' | 'informal', string];
      assert.equal(cacheKey({ targetLang: lang, normalisedText: normaliseText(text), register }), expected);
    });
  }
  it('ignores a speaker gender', () => {
    const base = { targetLang: 'ru', normalisedText: 'thank you', register: 'formal' } as const;
    assert.equal(cacheKey({ ...base, speakerGender: 'male' }), cacheKey(base));
    assert.equal(cacheKey({ ...base, targetLang: 'de', speakerGender: 'male' }), cacheKey({ ...base, targetLang: 'de' }));
  });
});

describe('cacheKey, Hindi', () => {
  const base = { targetLang: 'hi', normalisedText: 'thank you', register: 'formal' } as const;
  it('differs for female and male', () => {
    assert.notEqual(cacheKey({ ...base, speakerGender: 'female' }), cacheKey({ ...base, speakerGender: 'male' }));
  });
  it('treats a missing gender as female', () => {
    assert.equal(cacheKey(base), cacheKey({ ...base, speakerGender: 'female' }));
  });
  it('differs from the same text in Russian and German, and by register', () => {
    assert.notEqual(cacheKey(base), cacheKey({ ...base, targetLang: 'ru' }));
    assert.notEqual(cacheKey(base), cacheKey({ ...base, targetLang: 'de' }));
    assert.notEqual(cacheKey(base), cacheKey({ ...base, register: 'informal' }));
  });
});

describe('stripStress', () => {
  it('removes the combining acute accent', () => {
    assert.equal(stripStress('Спаси́бо'), 'Спасибо');
  });
  it('keeps й and ё intact', () => {
    assert.equal(stripStress('Здра́вствуйте'), 'Здравствуйте');
    assert.equal(stripStress('ещё'), 'ещё');
    assert.equal(stripStress('й'.normalize('NFC')), 'й');
  });
});

describe('germanSounds', () => {
  it('flags ü, ö and ch only when present', () => {
    assert.deepEqual(germanSounds('Sprechen Sie Englisch?'), ['ch']);
    assert.deepEqual(germanSounds('Schön, danke'), ['ö', 'ch']);
    assert.deepEqual(germanSounds('Wo ist der Bahnhof?'), []);
    assert.deepEqual(germanSounds('Müde'), ['ü']);
  });
});
