import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  WORD_HINT_KEY,
  hintSeen,
  lookupKey,
  markHintSeen,
  plainWord,
  splitWords,
  wordsOf
} from '../src/lib/words.ts';

const join = (text: string): string =>
  splitWords(text)
    .map((p) => p.text)
    .join('');

describe('splitWords', () => {
  const ru = 'Вы не могли́ бы мне помо́чь, пожа́луйста?';
  it('finds the seven words of the example, with the accent kept on its vowel', () => {
    assert.deepEqual(wordsOf(ru), ['Вы', 'не', 'могли́', 'бы', 'мне', 'помо́чь', 'пожа́луйста']);
  });
  it('keeps the commas, spaces and question mark as non-word parts', () => {
    const parts = splitWords(ru);
    assert.ok(parts.some((p) => !p.word && p.text === ', '));
    assert.equal(parts.at(-1)?.text, '?');
    assert.equal(parts.at(-1)?.word, false);
  });
  it('gives the text back exactly when the parts are joined', () => {
    for (const t of [ru, 'Entschuldigung, wo ist der Bahnhof?', 'क्या आप हिंदी बोलते हैं?', '', '...', ' a ']) {
      assert.equal(join(t), t);
    }
  });
  it('treats a Hindi danda as punctuation and keeps vowel signs on their word', () => {
    const t = 'मुझे मदद चाहिए।';
    assert.deepEqual(wordsOf(t), ['मुझे', 'मदद', 'चाहिए']);
    assert.equal(splitWords(t).at(-1)?.text, '।');
    assert.equal(splitWords(t).at(-1)?.word, false);
  });
  it('keeps a hyphenated word and a trailing comma apart', () => {
    assert.deepEqual(wordsOf('Entschuldigung, Mutter-Kind'), ['Entschuldigung', 'Mutter-Kind']);
    assert.deepEqual(wordsOf('Ich möchte'), ['Ich', 'möchte']);
  });
  it('does not make a word of digits or a lone dash', () => {
    assert.deepEqual(wordsOf('в 5 часов - ок'), ['в', 'часов', 'ок']);
  });
});

describe('plainWord and lookupKey', () => {
  it('removes the accent and nothing else', () => {
    assert.equal(plainWord('помо́чь'), 'помочь');
    assert.equal(plainWord('ёлка'), 'ёлка');
    assert.equal(plainWord('Bahnhof'), 'Bahnhof');
  });
  it('treats a word with and without the accent, or in another case, as one lookup', () => {
    assert.equal(lookupKey('ru', 'Помо́чь', 'k'), lookupKey('ru', 'помочь ', 'k'));
    assert.notEqual(lookupKey('ru', 'помочь', 'k'), lookupKey('ru', 'помочь', undefined));
  });
});

describe('the one-time hint', () => {
  const memory = (): { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void } => {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
  };
  it('shows until a lookup has been opened, then stays hidden', () => {
    const store = memory();
    assert.equal(hintSeen(store), false);
    markHintSeen(store);
    assert.equal(store.getItem(WORD_HINT_KEY), '1');
    assert.equal(hintSeen(store), true);
  });
  it('does not throw when storage is blocked', () => {
    const blocked = {
      getItem: (): string | null => {
        throw new Error('blocked');
      },
      setItem: (): void => {
        throw new Error('blocked');
      }
    };
    assert.equal(hintSeen(blocked), false);
    assert.doesNotThrow(() => markHintSeen(blocked));
  });
});
