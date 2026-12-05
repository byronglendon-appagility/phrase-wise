# PROJECT.md — PhraseWise

Read this alongside [AGENTS.md](AGENTS.md). AGENTS.md defines the universal workflow rules. This file defines what is specific to this project. Where this file conflicts with AGENTS.md, **this file wins**.

Items marked **[TBD]** are not decided yet. Fill them in as they are settled, and don't guess them.

---

## What this project is

PhraseWise is a phrasebook app for learning to *say* things in another language. The learner types or picks a phrase ("Where's the train station?") and a target language. The app returns the translation, a pronunciation guide, and natural-sounding audio they can replay at normal or slow speed. Saved phrases become flashcards and a listen-and-repeat practice drill. Gemini does the translation and pronunciation guide in one call. Gemini TTS voices do the speaking. Every generated phrase is cached, so a phrase that has been asked for once never costs anything again.

The original brief is kept in [Docs/project-brief.md](Docs/project-brief.md).

**Users:** people learning practical phrases in a new language, typically before or during travel. **[TBD]:** whether v1 is for us and a small test group, or open to the public. This affects how hard we lock down cost and abuse (see Domain rules).

**User technical level:** The person giving instructions to the AI agents is technically informed. They understand architecture and design principles and will push back on decisions that don't make sense. Make the call and explain the reasoning concisely.

### Version 1 scope

| In v1 | Later |
|-------|-------|
| One source language (**[TBD]**, assumed English) | More source languages |
| 3–5 target languages (**[TBD]**, picked after the voice check) | More target languages |
| Phrase screen: translation, pronunciation guide, play / slow / replay | Role-play (two voices in one clip) |
| Saved screen: flashcards, tap to hear, hide text to self-test | Style/tone options ("polite and formal", "chatty") |
| Practice screen: play, pause for the learner to repeat, play again | Visible accounts / Google sign-in (see Database and auth) |
| Installable PWA that works well on phones | Native apps |

### Before building v1

Do a short voice spike first, and do it as the first `/feature`. It answers two questions. First, does Gemini TTS support the target languages, and does it sound right in them? Second, is a TTS-prompted slow read clearly better than playing the normal clip at about 0.7x speed in the browser? The second answer decides whether each phrase costs one clip or two.

---

## Tech stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| Frontend | React 19 · TypeScript (strict) · Vite · Tailwind CSS v4 | Small app with three screens, so React + Vite rather than Angular. Installable PWA: manifest and service worker. Package choice is to be approved when scaffolding. |
| Backend | Firebase Cloud Functions (2nd gen, Node 22, TypeScript) | One Express app mounted at `/api/**`. All Gemini calls live here. |
| Database | Firebase Firestore (single database, Pattern A) | Shared phrase cache, plus each user's saved phrases. |
| Auth | Firebase Auth, **anonymous sign-in** in v1 | The learner never sees a sign-in screen, but every request and Firestore rule still has a real `uid`. Later the anonymous user can be linked to Google sign-in without losing saved phrases. |
| AI | Google Gemini API (`generativelanguage.googleapis.com`), via `@google/genai` | One text call returns translation and pronunciation as structured JSON. Gemini TTS produces the audio. Model names are kept in config, not hard-coded (see AI gateway). |
| Storage | Firebase Storage | Cached audio clips, keyed by the phrase cache key. |
| Hosting | Firebase Hosting | Serves the PWA. Rewrites `/api/**` to the `api` function. |

---

## Stack rules

- **Gemini route:** Gemini API with a **service-account-bound API key**, not Cloud Text-to-Speech. Cloud TTS rejects these keys (see [Docs/evergreen/GEMINI_TTS_VOICES_GENERIC.md](Docs/evergreen/GEMINI_TTS_VOICES_GENERIC.md) §2). Send the key in the `x-goog-api-key` header, never as `?key=`.
- **Audio format:** the Gemini API returns WAV or raw PCM, never MP3. A 2–4 second phrase is roughly 100–200 KB as WAV, which is fine for v1, so we store WAV as is. Revisit compression (MP3/Opus) only if storage or bandwidth becomes a real cost. That would need a new dependency, which needs approval.
- **Raw PCM:** if a model returns `audio/L16` raw PCM, add a WAV header on the server. If it returns `audio/wav`, store it untouched; don't double-wrap it.
- **Writes to the cache are server-only.** The `phrases` collection and the `audio/` Storage path are written only by Cloud Functions (Admin SDK). Clients can only read them.
- Otherwise follow AGENTS.md as written, apart from the workflow overrides below.

### Workflow overrides

- **Feature plans are local-only.** `Docs/features/` (and so `Docs/features/complete/`) is gitignored, so implementation plans never reach the remote. Write and move them as AGENTS.md describes. Skip any `git add` of them, and ignore AGENTS.md's "unfinished docs stay tracked" line for feature plans. Release notes linking to a plan won't resolve on GitHub; that's expected.
- **`Docs/tools/` and `Docs/evergreen/` are local-only.** `Docs/evergreen/` holds shared company reference docs (e.g. the Gemini TTS guide), copied into each project and not versioned here.
- **Still tracked:** `Docs/release-notes/`, `Docs/bugfixes/` (open plans), and `Docs/project-brief.md`.
- **Feature branches merge into `develop` automatically**, as AGENTS.md describes. The only review gate is the `develop` → `main` release PR.
- **Never push directly to `develop` or `main`.** A git-guard hook on this machine blocks it, including docs-only bookkeeping commits. Use a short-lived `chore/...` branch and PR instead. This also covers `/release` step 7, which tells you to commit release-note updates directly to `develop`.

---

## Key file locations

These paths are planned and don't exist until the scaffold is done.

| File | Purpose |
|------|---------|
| `src/lib/firebase.ts` | Firebase app, `db`, `auth`, `storage` initialisation. Import all clients from here. |
| `src/types/index.ts` | Shared TypeScript types for the client. `functions/src/types.ts` mirrors the request/response shapes. |
| `Docs/data-model.md` | Data model documentation (see Data model below) |
| `functions/src/phrase.ts` | AI gateway: `POST /api/phrase` |
| `functions/src/config.ts` | Model names, voice names, supported languages, limits |
| `src/index.css` | Design tokens (Tailwind v4 `@theme`) |
| `firestore.rules` / `storage.rules` | Security rules |

---

## Git and GitHub

| Setting | Value |
|---------|-------|
| Remote | `git@github.com:byronglendon-appagility/phrase-wise.git` |
| Main branch | `main`: stable and deployed. Only ever changes via a peer-reviewed release PR from `develop` (see `/release`). |
| Integration branch | `develop`: feature, bugfix and hotfix branches merge here automatically, with no peer review at this stage. |
| Designated reviewer | **[TBD]**: `byronglendon-appagility`, `stevemunford-appagility`, or `none` |
| Designated build agents | Claude Code |
| Env example file | `.env.example` |
| Deploy | **[TBD]**: manual `/deploy` until a GitHub Action is set up in SERVICE_SETUP.md |

---

## Design system

**Token file:** `src/index.css`, using Tailwind v4 `@theme` tokens.

**[TBD]:** the palette and fonts are chosen in the first UI feature. Readability matters most. Translations may be in non-Latin scripts, so the font stack must render them well (e.g. a Noto fallback).

| Token class | Hex | Usage |
|-------------|-----|-------|
| [TBD] | [TBD] | Primary actions (play) |
| [TBD] | [TBD] | Page background |
| [TBD] | [TBD] | Primary text |
| [TBD] | [TBD] | Destructive actions / errors |
| [TBD] | [TBD] | Success states |

---

## Database and auth

**Auth:**

| Action | What to use |
|--------|------------|
| Sign in | `ensureSignedIn()` from `src/lib/firebase.ts`. Signs in anonymously on first load if there is no user. |
| Auth state | `onAuthStateChanged` via `initAuth()` from `src/lib/firebase.ts` |
| Current user | `auth.currentUser` from `src/lib/firebase.ts` |
| Sign out | Not offered in v1 (anonymous) |

**Google Sign-In:**

| Field | Value |
|-------|-------|
| OAuth support email | Not needed in v1. Set it when Google sign-in is added. |
| Additional sign-in providers needed | Anonymous only in v1. Google later, linked to the anonymous account so saved phrases carry over. |

Anonymous users lose their saved phrases if they clear browser data or switch device. That is acceptable for v1, and is the reason to add Google linking later.

**Database:**

| Purpose | Import | Notes |
|---------|--------|-------|
| Main database | `import { db } from '../lib/firebase'` | Single default Firestore database |
| Audio files | `import { storage } from '../lib/firebase'` | Read-only from the client |

**Security rules / access control:** `firestore.rules` and `storage.rules`.

- `phrases/*` and `audio/**`: any signed-in user (anonymous included) can read. No client writes.
- `users/{uid}/**`: only that `uid` can read and write.

---

## AI gateway

**Endpoint:** `POST /api/phrase`. It requires a Firebase ID token (anonymous is fine) and, once set up, a Firebase App Check token.

**Request:** `{ text: string; targetLang: string }`
**Response:** `{ cacheKey, translation, pronunciation, notes?, audio: { normal: url, slow?: url }, cached: boolean }`

**Flow:**

1. Normalise the input (trim, collapse whitespace, case-fold for the key) and build `cacheKey = sha256(sourceLang | targetLang | normalisedText | promptVersion | voice)`.
2. On a cache hit, return it straight away at no cost.
3. On a miss: one Gemini text call returns `{ translation, pronunciation, notes }` as structured JSON. TTS is then called on the translation (normal speed, plus slow if the voice spike shows it's worth it). The clips go to Storage, the doc to `phrases/{cacheKey}`, and the response is returned.

**Provider:** Google Gemini API via `@google/genai`.
- Text model: current Gemini Flash text model **[TBD in spike]**.
- TTS model: `gemini-3.8-flash-tts` or `gemini-3.8-flash-lite-tts` **[TBD in spike]**. Prices for both double on 2027-01-01, so budget on the 2027 price.
- Model and voice names live in `functions/src/config.ts`. List current models with `GET /v1beta/models` rather than trusting old docs.

**API key variable:** `GEMINI_API_KEY`. Server-only Cloud Functions secret (`defineSecret`). It is a bound key in our own Google project, restricted to `generativelanguage.googleapis.com`.

**Rule:** Client code never calls the Gemini SDK or API directly. All AI calls go through the endpoint above.

---

## Environment variables

**Client-visible prefix:** `VITE_` (Firebase web config lives in `firebase-applet-config.json`, not env vars).

| Variable | Client or server | Purpose |
|----------|-----------------|---------|
| `GEMINI_API_KEY` | Server (Cloud Functions secret) | Bound Gemini API key for translation and TTS |

**Any new Cloud Functions secret backed by `defineSecret` needs one extra provisioning step, at creation time, not discovered later via a failed deploy:** grant the CI service account access to it before the first deploy that uses it:

```bash
gcloud secrets add-iam-policy-binding <SECRET_NAME> \
  --project=[TBD firebase project id] \
  --member="serviceAccount:firebase-adminsdk-fbsvc@[TBD firebase project id].iam.gserviceaccount.com" \
  --role="roles/secretmanager.admin"
```

Without this, `deploy-functions` fails on its first run against the new secret with `403: Permission 'secretmanager.secrets.get' denied`. The grant is secret-scoped, not project-wide.

---

## Data model

**Data model file:** `Docs/data-model.md` (created with the first feature that writes data).

Main entities:

- **`phrases/{cacheKey}`**: shared, global cache, server-written. Fields: `sourceText`, `sourceLang`, `targetLang`, `translation`, `pronunciation`, `notes?`, `audioNormalPath`, `audioSlowPath?`, `textModel`, `ttsModel`, `voice`, `promptVersion`, `createdAt`.
- **`users/{uid}/saved/{cacheKey}`**: a learner's saved phrases. It holds a reference to the cached phrase plus their own state: `savedAt`, `lastPractisedAt?`, `practiceCount`.
- **Storage `audio/{cacheKey}/normal.wav`** (and `slow.wav` if used): cached clips.

---

## Telemetry

Not used in v1. Cost is watched through Cloud Billing, with a budget alert on the project.

---

## Domain rules

- **Never regenerate cached content silently.** A cached phrase is only regenerated if `promptVersion`, model or voice changes, and that is a deliberate change to the cache key.
- **Supported languages are an allow-list** in `functions/src/config.ts`. Only add a language after someone has listened to it. The Gemini TTS language list is shorter than Translate's.
- **Machine translation is labelled as such.** Idioms and slang can come out stiff or wrong. The UI should make clear the translation is machine-generated, and the prompt should flag idioms in `notes` rather than translate them literally.
- **The pronunciation guide is for an English-speaking learner** (assuming English is the source language). It gives romanisation for non-Latin scripts (pinyin, romaji etc.) plus a simple sounds-like respelling, not IPA.
- **Cost and abuse limits on `/api/phrase`:** input is capped at 200 characters (this is a phrasebook, not a document translator). Each user gets a daily cap on *uncached* generations (default 50, **[TBD]** depending on the audience). Cache hits are never capped.

---

## Running locally

Not scaffolded yet. Once it is:

```bash
npm install
npm run dev                   # Vite dev server for the PWA
firebase emulators:start      # Functions, Firestore, Storage, Auth emulators
```

`GEMINI_API_KEY` must be available to the Functions emulator (`functions/.secret.local`, gitignored).
