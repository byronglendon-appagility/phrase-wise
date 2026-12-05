# Architecture — PhraseWise

> This file is read by the AI build agent at the start of every feature. Keep it current.
> Last updated: 2026-12-05

---

## Overview

PhraseWise is a single-user (in v1) phrasebook PWA for learning to say English phrases in Russian and German. A React + Vite frontend on Firebase Hosting signs the user in with Google and calls one server endpoint, `POST /api/phrase`. The endpoint runs in Cloud Functions and does three things in one call. Gemini translates the phrase and writes a pronunciation guide. Gemini TTS speaks the translation. The result is cached in Firestore (text) and Storage (audio), so a repeated phrase never costs anything. The client reads cached phrases and the user's saved phrases directly from Firestore and Storage, read-only for the cache.

---

## Firebase services in use

Firebase project: `phrase-wise`. Firestore and Functions: `australia-southeast1` (Sydney). Storage bucket: `us-west1` (Oregon), chosen for the free tier. Each clip the function writes crosses the Pacific once, which costs fractions of a cent.

| Service | Used? | How it is used in this project |
|---------|-------|-------------------------------|
| Firebase Hosting | ☑ Yes | Serves the React PWA. `/api/**` is rewritten to the `api` Cloud Function. |
| Firestore | ☑ Yes | Single default database: the shared phrase cache (`phrases`) and each user's saved phrases (`users/{uid}/saved`) |
| Firebase Auth | ☑ Yes | Google sign-in. Access to the paid endpoint is limited to the `ALLOWED_EMAILS` allow-list. |
| Cloud Functions | ☑ Yes | One 2nd-gen Express app (`api`) holding all Gemini calls, cache writes and cost limits |
| Firebase Storage | ☑ Yes | Bucket `phrase-wise.firebasestorage.app` in `us-west1`. Cached audio clips at `audio/{cacheKey}/normal.wav` (and `slow.wav` if used). Server-written, client-read, cached as immutable. |
| Firebase Extensions | ☐ No | |

---

## Database architecture

### Pattern A — Single Firestore database ✓

One `db` export from the Firebase init file. All collections live in one database.

```ts
// src/lib/firebase.ts
export const db      = getFirestore(app);
export const auth    = getAuth(app);
export const storage = getStorage(app);
```

**Which pattern this project uses:** Pattern A. It's one small domain with one user, so there are no modules that need separate access boundaries.

---

## Source code structure

Planned. Confirm when the app is scaffolded.

```
phrase-wise/
├── src/
│   ├── lib/firebase.ts         ← Firebase init: app, db, auth, storage, sign-in helpers
│   ├── types/index.ts          ← shared client types
│   ├── screens/                ← Phrase, Saved, Practice
│   ├── components/             ← audio player, phrase card, etc.
│   └── index.css               ← Tailwind v4 @theme design tokens
│
├── functions/
│   └── src/
│       ├── index.ts            ← exports the `api` Express app
│       ├── phrase.ts           ← POST /api/phrase
│       ├── config.ts           ← models, voices, languages, limits
│       └── types.ts            ← request/response shapes (mirrors src/types)
│
├── firebase.json               ← Hosting rewrites + Functions config
├── firestore.rules
├── storage.rules
├── firebase-applet-config.json ← Firebase SDK config (safe to commit)
├── .firebaserc                 ← default project: phrase-wise
└── vite.config.ts
```

---

## Cloud Functions pattern

All server-side logic lives in Cloud Functions, exposed as a single Express app mounted at `/api/**`.

**`firebase.json` rewrite rule:**
```json
{ "source": "/api/**", "function": "api" }
```

**Adding a new endpoint:**
1. Create a new route file in `functions/src/`
2. Export the route handler and mount it in `functions/src/index.ts`
3. The client calls it via `fetch('/api/your-route')` and never imports the Cloud Functions SDK directly

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/phrase` | Translate, write the pronunciation guide and speak a phrase. Returns the cached result if one exists. Requires a Google ID token from an allow-listed email. |

---

## Authentication flow

```
User clicks Sign in with Google
        │
        ▼
Firebase Auth (Google popup)
        │
        ├── Returns: Firebase User (uid, email, displayName)
        └── Returns: ID token (JWT)
                 │
                 ├── Stored by Firebase SDK (automatic)
                 ├── Validated by Firestore/Storage security rules on every read/write
                 └── Sent to /api/phrase as a Bearer token. The function verifies it and
                     checks the email against ALLOWED_EMAILS.
```

**Auth provider(s) used:** Google only.

**Domain restriction (if any):** none by domain. There's an email allow-list instead (`ALLOWED_EMAILS`, kept out of the public repo). The function enforces it before any Gemini call. Firestore/Storage rules require sign-in but don't check the allow-list. That's acceptable because a non-listed user can only read the cache and their own empty `users/{uid}` data.

---

## Security model

| Principle | Implementation in this project |
|-----------|-------------------------------|
| All Firestore reads/writes require auth | Security rules enforce `request.auth != null` on every collection |
| AI API keys never reach the browser | `GEMINI_API_KEY` is a Secret Manager secret, read only by Cloud Functions |
| Gemini key can't be misused elsewhere | Bound to a no-role service account and restricted to `generativelanguage.googleapis.com`. The org policy allows only this key type. |
| Firebase browser key can't call Gemini | The auto-created browser key's API restrictions exclude `generativelanguage.googleapis.com`. Keep it that way. |
| Firebase config is safe to expose | `firebase-applet-config.json` contains only public identifiers |
| Paid endpoint can't be run up | Email allow-list, 200-character input cap, 100 uncached generations per user per day, and the project budget alert |

**Firestore rules file:** `firestore.rules`

- `phrases/{cacheKey}`: read by any signed-in user. No client writes (Admin SDK only).
- `users/{uid}/saved/{cacheKey}`: read and write only by that `uid`.
- Storage `audio/**`: read by any signed-in user. No client writes.

---

## Deployment

Standard Firebase CLI commands:

| Step | Command |
|------|---------|
| Build frontend | `npm run build` |
| Deploy everything | `firebase deploy` |
| Deploy hosting only | `firebase deploy --only hosting` |
| Deploy functions only | `firebase deploy --only functions` |
| Deploy rules only | `firebase deploy --only firestore:rules,storage` |

**Production URL:** https://phrase-wise.web.app (not deployed yet)

After the first deployment, `phrase-wise.web.app` and `phrase-wise.firebaseapp.com` are already authorised for sign-in by default. Only a custom domain would need adding.

---

## Environment variables

| Variable | Client or server | Purpose |
|----------|-----------------|---------|
| Firebase config values | Client (via `firebase-applet-config.json`) | SDK initialisation, safe to commit |
| `GEMINI_API_KEY` | Server (Secret Manager, `defineSecret`) | Bound Gemini API key |
| `ALLOWED_EMAILS` | Server (`defineString`, `functions/.env.phrase-wise`, gitignored) | Emails allowed to call `/api/phrase` |

> Client-visible variables use the `VITE_` prefix.
> Never put secret keys in client-visible variables.
