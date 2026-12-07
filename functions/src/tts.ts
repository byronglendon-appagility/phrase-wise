import { applicationDefault } from 'firebase-admin/app';
import { LANGS, PROJECT_ID, TTS_MODEL, TTS_STYLE_PROMPT, VOICE } from './config.js';
import { GenerationError } from './translate.js';
import type { TargetLang } from './types.js';

// firebase-admin already carries the application-default credentials, so no extra package.
const credential = applicationDefault();

/**
 * One Cloud Text-to-Speech call, returning MP3 bytes. Always pass the plain text: an accent
 * mark can trip up speech. The x-goog-user-project header makes sure usage is billed to
 * this project even when the credentials default to another one.
 */
export async function synthesize(textPlain: string, lang: TargetLang): Promise<Buffer> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const { access_token: token } = await credential.getAccessToken();
      if (!token) throw new Error('no access token');
      const res = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-goog-user-project': PROJECT_ID,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          input: { text: textPlain, prompt: TTS_STYLE_PROMPT },
          voice: { languageCode: LANGS[lang].ttsCode, name: VOICE, modelName: TTS_MODEL },
          audioConfig: { audioEncoding: 'MP3' }
        })
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
      const body = (await res.json()) as { audioContent?: string };
      if (body.audioContent) {
        const bytes = Buffer.from(body.audioContent, 'base64');
        if (bytes.length > 0) return bytes;
      }
    } catch (err: unknown) {
      if (attempt === 2) {
        throw new GenerationError(`speech failed: ${err instanceof Error ? err.message : 'unknown'}`);
      }
    }
  }
  throw new GenerationError('speech returned no audio');
}
