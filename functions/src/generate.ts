import {
  AUDIO_FORMAT,
  DEFAULT_SPEAKER_GENDER,
  LANGS,
  PROMPT_VERSION,
  TEXT_MODEL,
  TTS_MODEL,
  VOICE
} from './config.js';
import { germanSounds, normaliseText, stripStress } from './normalise.js';
import { writePhrase } from './store.js';
import { synthesize } from './tts.js';
import { translatePhrase } from './translate.js';
import type { PhraseData, Register, Scope, SpeakerGender, TargetLang } from './types.js';

export interface GenerateInput {
  text: string;
  lang: TargetLang;
  register: Register;
  scope: Scope;
  uid: string | null;
  key: string;
  slang?: boolean;
  /** Only used (and stored) for gendered languages. */
  speakerGender?: SpeakerGender | null;
}

/**
 * Translate, speak and store one phrase. Nothing is cached when any step fails, so an empty
 * or failed result is never stored or counted.
 */
export async function generatePhrase(input: GenerateInput): Promise<PhraseData> {
  const cfg = LANGS[input.lang];
  const gender = cfg.gendered ? (input.speakerGender ?? undefined) : undefined;
  const t = await translatePhrase(input.text, input.lang, input.register, gender);
  // Only Russian carries a stress mark. Unicode normalisation is left off for other scripts so the
  // text that is spoken is exactly the text that is shown.
  const translationPlain = cfg.stress ? stripStress(t.translation) : t.translation.trim();
  const mp3 = await synthesize(translationPlain, input.lang);
  return writePhrase(
    input.scope,
    input.uid,
    input.key,
    {
      sourceText: input.text.trim(),
      normalisedText: normaliseText(input.text),
      sourceLang: 'en',
      targetLang: input.lang,
      register: input.register,
      translation: t.translation,
      translationPlain,
      transliteration: cfg.romanised ? t.transliteration : null,
      respelling: t.respelling,
      registerMatters: t.registerMatters,
      germanSounds: input.lang === 'de' ? germanSounds(translationPlain) : [],
      note: t.note,
      slang: input.slang === true,
      speakerGender: cfg.gendered ? (gender ?? DEFAULT_SPEAKER_GENDER) : null,
      audioFormat: AUDIO_FORMAT,
      textModel: TEXT_MODEL,
      ttsModel: TTS_MODEL,
      voice: VOICE,
      promptVersion: PROMPT_VERSION
    },
    mp3
  );
}
