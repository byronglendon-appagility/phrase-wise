import express, { type NextFunction, type Request, type Response } from 'express';
import { initializeApp } from 'firebase-admin/app';
import { onRequest } from 'firebase-functions/v2/https';
import { requireUser } from './auth.js';
import { phraseHandler } from './phrase.js';
import { wordAudioHandler, wordHandler } from './word.js';

initializeApp();

const app = express();
app.use(express.json({ limit: '2kb' }));

// Hosting rewrites /api/** to this function and keeps the full path, so routes include /api.
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});
app.post('/api/phrase', requireUser, phraseHandler);
app.post('/api/word', requireUser, wordHandler);
app.post('/api/word/audio', requireUser, wordAudioHandler);

// Malformed or oversized JSON gets a clean API error instead of an HTML page.
app.use((_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  res.status(400).json({ error: 'invalid', message: 'The request was not valid.' });
});

// maxInstances caps runaway concurrency. Two or three users never need more.
// The service account holds only Vertex AI, Firestore and this bucket (Docs/data-model.md).
export const api = onRequest(
  {
    region: 'australia-southeast1',
    maxInstances: 3,
    memory: '256MiB',
    timeoutSeconds: 60,
    serviceAccount: 'phrase-api@phrase-wise.iam.gserviceaccount.com'
  },
  app
);
