import type { TargetLang } from '../types';

/** Everything the screens need to know about one language. Adding a language is one entry here plus server support (see PROJECT.md, "Adding a language"). */
export interface LanguageInfo {
  code: TargetLang;
  englishName: string;
  nativeName: string;
  /** Two or three characters for the 28 px badge, in the language's own script. */
  glyph: string;
  /** Set as the lang attribute on target-language text so the browser picks the right font and shaping. */
  bcp47: string;
  /** The pronouns that make the two registers, shown beside the Formal and Informal choices. */
  registers: { formal: string; informal: string };
  /** False for Latin-script languages: the target text is always shown. */
  hasNativeScript: boolean;
  nativeScriptLabel: string;
  /** False when there is no separate romanised form to show. */
  hasRomanisation: boolean;
  romanisationLabel: string;
  /** Verbs or adjectives change with the speaker's gender, so the learner is asked who is speaking (src/lib/speaker.ts). */
  gendered: boolean;
  /** First-run line in the language itself, with the English underneath. Awaiting a native-speaker check. */
  story: { native: string; english: string };
}

export const LANGUAGES: Record<TargetLang, LanguageInfo> = {
  ru: {
    code: 'ru',
    englishName: 'Russian',
    nativeName: 'Русский',
    glyph: 'Ру',
    bcp47: 'ru',
    registers: { formal: 'вы', informal: 'ты' },
    hasNativeScript: true,
    nativeScriptLabel: 'Russian letters',
    hasRomanisation: true,
    romanisationLabel: 'Latin letters for Russian',
    gendered: false,
    story: { native: 'Говоришь по-русски?', english: 'Do you speak Russian?' }
  },
  de: {
    code: 'de',
    englishName: 'German',
    nativeName: 'Deutsch',
    glyph: 'De',
    bcp47: 'de',
    registers: { formal: 'Sie', informal: 'du' },
    hasNativeScript: false,
    nativeScriptLabel: 'German',
    hasRomanisation: false,
    romanisationLabel: '',
    gendered: false,
    story: { native: 'Sprichst du Deutsch?', english: 'Do you speak German?' }
  },
  hi: {
    code: 'hi',
    englishName: 'Hindi',
    nativeName: 'हिन्दी',
    glyph: 'हि',
    bcp47: 'hi',
    registers: { formal: 'आप', informal: 'तुम' },
    hasNativeScript: true,
    nativeScriptLabel: 'Devanagari (Hindi script)',
    hasRomanisation: true,
    romanisationLabel: 'Latin letters for Hindi',
    gendered: true,
    // Written by a machine, like the Russian line. Awaiting the Hindi speaker's check before Hindi goes live.
    story: { native: 'क्या आप हिंदी बोलते हैं?', english: 'Do you speak Hindi?' }
  }
};

/** In the order the app lists them when nothing else decides. tests/languages.test.ts keeps this in step with the rules and the server. */
export const LANGUAGE_CODES: readonly TargetLang[] = ['ru', 'de', 'hi'];

export function languageName(code: TargetLang): string {
  return LANGUAGES[code].englishName;
}

export function isLanguageCode(value: unknown): value is TargetLang {
  return typeof value === 'string' && (LANGUAGE_CODES as readonly string[]).includes(value);
}
