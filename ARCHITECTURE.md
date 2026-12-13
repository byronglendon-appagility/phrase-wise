# Architecture: Da Govorit

> This file is read by the AI build agent at the start of every feature. Keep it current.
> Last updated: 2026-12-06

---

## Overview

Da Govorit (working name PhraseWise, Firebase project `phrase-wise`) is a phrasebook PWA for learning to say English phrases in Russian and German. It is for allow-listed users: the owner, one family member, and anyone with an `appagility.ai` Google account. A React + Vite frontend on Firebase Hosting signs the user in with Google and calls one server endpoint, `POST /api/phrase`. The endpoint runs in Cloud Functions as its own service account. On a cache miss it makes one Vertex AI Gemini text call (translation, transliteration, respelling, register flag, note) and one Cloud Text-to-Speech call (an MP3 clip), then stores the text in Firestore and the audio in Storage. A repeated phrase is never generated twice. The client reads phrases, the library, reviews and settings directly from Firestore and Storage, read-only for anything the server writes. Saved phrases are also kept in the browser so they work offline.

---

## Firebase and Google Cloud services in use

Project: `phrase-wise`. Firestore and Functions: `australia-southeast1` (Sydney). Storage bucket: `us-west1` (Oregon), chosen for the free tier. Each clip the function writes crosses the Pacific once, which costs fractions of a cent.

| Service | Used? | How it is used in this project |
|---------|-------|-------------------------------|
| Firebase Hosting | ☑ Yes | Serves the React PWA. `/api/**` is rewritten to the `api` Cloud Function. |
| Firestore | ☑ Yes | Single default database: shared starter phrases, each user's private phrases, library, reviews, settings and usage counters (see `Docs/data-model.md`) |
| Firebase Auth | ☑ Yes | Google sign-in. Generating a new phrase is limited to the allow-list (`ALLOWED_EMAILS`, `ALLOWED_DOMAINS`), checked in the function. |
| Cloud Functions | ☑ Yes | One 2nd-gen Express app (`api`) holding all AI calls, cache writes and cost caps. Runs as `phrase-api@phrase-wise.iam.gserviceaccount.com`. |
| Firebase Storage | ☑ Yes | Bucket `phrase-wise.firebasestorage.app`. MP3 clips at `audio/shared/{key}.mp3` and `audio/{uid}/{key}.mp3`. Server-written, client-read, cached as immutable. |
| Vertex AI | ☑ Yes | `gemini-3.8-flash`, location `global`, thinking off. Billed to `phrase-wise`. |
| Cloud Text-to-Speech | ☑ Yes | `gemini-2.5-flash-tts`, voice Kore, MP3 output. Billed to `phrase-wise`. |
| Firebase Extensions | ☐ No | |

There is no API key. The function authenticates to Vertex AI and Cloud TTS as its service account, which holds only `roles/aiplatform.user`, `roles/datastore.user` and `roles/storage.objectAdmin` on the bucket.

---

## Database architecture

### Pattern A: single Firestore database ✓

One `db` export from the Firebase init file. All collections live in one database.

```ts
// src/lib/firebase.ts
export const db      = initializeFirestore(app, { localCache: persistentLocalCache(...) });
export const auth    = getAuth(app);
export const storage = getStorage(app);
```

**Which pattern this project uses:** Pattern A. It's one small domain, so there are no modules that need separate access boundaries. Firestore offline persistence is on, so saved text shows without a connection.

---

## Source code structure

Planned. Confirm as it is built.

```
phrase-wise/
├── src/
│   ├── lib/                    ← firebase.ts, api.ts, phrases.ts, library.ts, reviews.ts, profile.ts, audio.ts
│   ├── types/index.ts          ← shared client types
│   ├── screens/                ← SignIn, Phrase, Starter, Library, Practice, Settings
│   ├── components/             ← PhraseCard, AudioControls, RegisterSwitch, StatusPicker, NoteEditor, TabBar
│   ├── data/starter-phrases.json  ← generated from the CSV by the script
│   └── index.css               ← Tailwind v4 @theme design tokens
│
├── functions/
│   ├── starter/starter-phrases.csv
│   └── src/
│       ├── index.ts            ← exports the `api` Express app
│       ├── phrase.ts           ← POST /api/phrase
│       ├── generate.ts, translate.ts, tts.ts, store.ts, caps.ts, auth.ts
│       ├── normalise.ts        ← normalising, cache key, stress and German-sound helpers
│       ├── config.ts           ← models, voice, languages, limits
│       ├── types.ts            ← request/response shapes (mirrors src/types)
│       ├── roundtrip.ts, scripts/pregenerate-starter.ts
│       └── __tests__/          ← unit and rules tests (node:test)
│
├── firebase.json               ← Hosting rewrites, Functions, emulators
├── firestore.rules, storage.rules, storage-cors.json
├── firebase-applet-config.json ← Firebase SDK config (safe to commit)
├── .firebaserc                 ← default project: phrase-wise
└── vite.config.ts
```

---

## Cloud Functions pattern

All server-side logic lives in Cloud Functions, exposed as a single Express app mounted at `/api/**`.

**`firebase.json` rewrite rule:**
```json
{ "source": "/api/**", "function": { "functionId": "api", "region": "australia-southeast1" } }
```

**Adding a new endpoint:**
1. Create a new route file in `functions/src/`
2. Export the route handler and mount it in `functions/src/index.ts`
3. The client calls it via `fetch('/api/your-route')` and never imports the Cloud Functions SDK directly

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/phrase` | Translate, write the pronunciation guide and speak a phrase. Returns the cached result if one exists. Requires a Google ID token. Generating a new phrase also requires an allow-listed email. |
| GET | `/api/health` | Returns `{ ok: true }`, no auth. Used for deploy checks. |

The function is created with `maxInstances: 3` as a guard against runaway concurrency.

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
                 └── Sent to /api/phrase as a Bearer token. The function verifies it. A cache hit
                     is served to any signed-in user. A new generation also needs the verified
                     email to be on the allow-list.
```

**Auth provider(s) used:** Google only.

**Domain restriction:** none at sign-in. The allow-list (`ALLOWED_EMAILS` and `ALLOWED_DOMAINS`, kept out of the public repo in `functions/.env.phrase-wise`) is enforced in the function before any generation. Firestore and Storage rules require sign-in but do not check the allow-list. That is acceptable because a non-listed user can only read the shared starter phrases and audio (no personal data) and write inside their own small, size-limited documents. A custom "allowed" claim can be added later with no data migration.

---

## Security model

| Principle | Implementation in this project |
|-----------|-------------------------------|
| All Firestore reads/writes require auth | Security rules require `request.auth != null` on every path |
| No AI API key exists | Vertex AI and Cloud TTS are called as the function's service account. There is nothing to leak or rotate. |
| Least privilege for the function | Dedicated `phrase-api` service account with only the three roles above |
| Cache and counters can't be poisoned from the browser | `phrases/**`, `users/{uid}/phrases/**`, both usage paths and every Storage write are server-only |
| Users can't read each other's data | `users/{uid}/**` and `audio/{uid}/**` are readable only by that uid |
| Firebase config is safe to expose | `firebase-applet-config.json` contains only public identifiers |
| Paid endpoint can't be run up | Allow-list, 200-character input cap, 40 generations per user and 100 overall per Pacific/Auckland day, `maxInstances: 3`, and the NZ$25 project budget alert |
| Laptop scripts can't bill the wrong project | They run as `phrase-api` through an isolated gcloud config folder, never the owner's main credentials |
| User text is data | It is wrapped in the prompt and instructions inside it are ignored |

**Rules files:** `firestore.rules` and `storage.rules`. The access table is in `Docs/data-model.md`. Rules tests run against the emulator with `node:test`.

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
| Preview URL for phone testing | `firebase hosting:channel:deploy <name>` (pre-launch exception, asked first each time) |

**Production URL:** https://da-govorit.web.app (Hosting site `da-govorit`, in the `phrase-wise` project). The original site `phrase-wise.web.app` cannot be deleted, so it only redirects to the new address (`redirect/index.html` and the second entry in `firebase.json`). Sign-in runs on `da-govorit.firebaseapp.com` (`authDomain` in `firebase-applet-config.json`).

`da-govorit.web.app` and `da-govorit.firebaseapp.com` are added to the authorised sign-in domains, and the Google OAuth client allows both as origins plus `https://da-govorit.firebaseapp.com/__/auth/handler` as a redirect. The old `phrase-wise` entries are kept for rollback. Preview channel URLs (`da-govorit--<channel>-<hash>.web.app`) may need adding to the authorised domains.

---

## Environment variables

| Variable | Client or server | Purpose |
|----------|-----------------|---------|
| Firebase config values | Client (via `firebase-applet-config.json`) | SDK initialisation, safe to commit |
| `ALLOWED_EMAILS` | Server (`defineString`, `functions/.env.phrase-wise`, gitignored) | Accounts allowed to generate phrases |
| `ALLOWED_DOMAINS` | Server (same file) | Domains allowed to generate phrases |

> Client-visible variables use the `VITE_` prefix. There are none in v1.
> There are no secrets: no AI key exists.
