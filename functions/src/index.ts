import express from 'express';
import { onRequest } from 'firebase-functions/v2/https';

const app = express();

// Hosting rewrites /api/** to this function and keeps the full path, so routes include /api.
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// maxInstances caps runaway concurrency. Two or three users never need more.
export const api = onRequest(
  { region: 'australia-southeast1', maxInstances: 3, memory: '256MiB', timeoutSeconds: 60 },
  app
);
