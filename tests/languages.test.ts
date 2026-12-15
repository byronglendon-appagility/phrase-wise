// Keeps every list of supported languages in step. Run with `npm run test:lang`.
// The language list exists in five places (the registry, the security rules, the server config, and
// the two copies of the TargetLang type). Adding a language to one and forgetting another would
// break saving or generating in a way that only shows up for that language, so this fails first.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGUAGES, LANGUAGE_CODES } from '../src/lib/languages.ts';

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const sorted = (items: readonly string[]): string[] => [...items].sort();

/** The quoted codes in a list such as ['ru', 'de'] or a union such as 'ru' | 'de'. */
function codesIn(text: string): string[] {
  return [...text.matchAll(/'([a-z]{2,3})'/g)].map((m) => m[1] ?? '');
}

describe('language lists agree', () => {
  const expected = sorted(LANGUAGE_CODES);

  it('the registry has one entry per code, keyed by its own code', () => {
    assert.deepEqual(sorted(Object.keys(LANGUAGES)), expected);
    for (const code of LANGUAGE_CODES) assert.equal(LANGUAGES[code].code, code);
  });

  it('firestore.rules isLang()', () => {
    const match = read('firestore.rules').match(/function isLang\(v\)\s*\{\s*return v in \[([^\]]*)\]/);
    assert.ok(match, 'isLang() not found in firestore.rules');
    assert.deepEqual(sorted(codesIn(match[1] ?? '')), expected);
  });

  it('functions/src/config.ts LANGS and isTargetLang()', () => {
    const config = read('functions/src/config.ts');
    const langs = config.match(/export const LANGS[^=]*=\s*\{([\s\S]*?)\n\};/);
    assert.ok(langs, 'LANGS not found in functions/src/config.ts');
    const keys = [...(langs[1] ?? '').matchAll(/^\s{2}([a-z]{2,3}):/gm)].map((m) => m[1] ?? '');
    assert.deepEqual(sorted(keys), expected);
    const guard = config.match(/export function isTargetLang[^{]*\{([^}]*)\}/);
    assert.ok(guard, 'isTargetLang() not found');
    assert.deepEqual(sorted(codesIn(guard[1] ?? '')), expected);
  });

  for (const path of ['src/types/index.ts', 'functions/src/types.ts']) {
    it(`${path} TargetLang`, () => {
      const match = read(path).match(/export type TargetLang = ([^;]*);/);
      assert.ok(match, `TargetLang not found in ${path}`);
      assert.deepEqual(sorted(codesIn(match[1] ?? '')), expected);
    });
  }
});
