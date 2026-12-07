import { GoogleGenAI } from '@google/genai';
import { LANGS, PROJECT_ID, TEXT_GEN_CONFIG, TEXT_MODEL, VERTEX_LOCATION } from './config.js';
import type { TargetLang } from './types.js';

let client: GoogleGenAI | undefined;
function getClient(): GoogleGenAI {
  client ??= new GoogleGenAI({ vertexai: true, project: PROJECT_ID, location: VERTEX_LOCATION });
  return client;
}

/** Ask Gemini to write down what it hears. Used only by the starter-list script. */
export async function transcribe(mp3: Buffer, lang: TargetLang): Promise<string> {
  const response = await getClient().models.generateContent({
    model: TEXT_MODEL,
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: 'audio/mpeg', data: mp3.toString('base64') } },
          {
            text: `Transcribe this ${LANGS[lang].name} audio exactly as spoken. Reply with the transcript only, no quotes or notes.`
          }
        ]
      }
    ],
    config: { ...TEXT_GEN_CONFIG }
  });
  return (response.text ?? '').trim();
}

/** Compare spoken and expected text, ignoring case, punctuation, accents marks and spacing. */
export function sameWords(heard: string, expected: string): boolean {
  const squash = (s: string): string =>
    s
      .normalize('NFC')
      .toLowerCase()
      .replace(/́/gu, '')
      .replace(/[^\p{L}\p{N}]+/gu, '');
  const a = squash(heard);
  return a.length > 0 && a === squash(expected);
}
