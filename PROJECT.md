# PROJECT.md — PhraseWise

Read this alongside [AGENTS.md](AGENTS.md). AGENTS.md defines the universal workflow rules. This file defines what is specific to this project. Where this file conflicts with AGENTS.md, **this file wins**.

Items marked **[TBD]** are not decided yet. Fill them in as they are settled, and don't guess them.

---

## What this project is

PhraseWise is a phrasebook app for learning to *say* things in another language. The learner types or picks a phrase ("Where's the train station?") and a target language. The app returns the translation, a pronunciation guide, and natural-sounding audio they can replay at normal or slow speed. Saved phrases become flashcards and a listen-and-repeat practice drill. Gemini does the translation and pronunciation guide in one call. Gemini TTS voices do the speaking. Every generated phrase is cached, so a phrase that has been asked for once never costs anything again.

The original brief is kept in [Docs/project-brief.md](Docs/project-brief.md).

**Users:** in v1, one person (the project owner) learning practical Russian and German phrases. Other learners may come later, but nothing in v1 should assume them.

**Firebase project:** `phrase-wise` (display name PhraseWise). It's a dedicated project in the `appagility.ai` Google Cloud organisation, owned by `byron.glendon@` and `admin@appagility.ai`. Regions: Firestore and Functions are in `australia-southeast1` (Sydney). The Storage bucket `phrase-wise.firebasestorage.app` is in **`us-west1`** (Oregon), chosen for the free tier in phase 1 (5 GB stored, free operations). The bucket location is permanent. Downloads to NZ are probably still charged, at about NZ$0.35/GB, so cut them with caching (see Stack rules). Billing: the `012363…54CFCA` account (NZD), with a NZ$25/month budget alert scoped to this project only. The project also owns the Gemini API key, so Gemini spend shows up under `phrase-wise` in Billing → Reports.

**User technical level:** The person giving instructions to the AI agents is technically informed. They understand architecture and design principles and will push back on decisions that don't make sense. **They take part in every architectural decision.** Bring each one to them with options, trade-offs and a recommendation, and wait for them to confirm (AGENTS.md Rule 1, Phase C). Implementation details inside an agreed architecture are yours: make the call and explain it concisely.

### Version 1 scope

| In v1 | Later |
|-------|-------|
| Source language: English | More source languages |
| Target languages: Russian (`ru-RU`) and German (`de-DE`) | More target languages |
| Phrase screen: translation, pronunciation guide, play / slow / replay | Role-play (two voices in one clip) |
| Saved screen: flashcards, tap to hear, hide text to self-test | Style/tone options ("polite and formal", "chatty") |
| Practice screen: play, pause for the learner to repeat, play again | Opening sign-in to other learners (see Database and auth) |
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
| Auth | Firebase Auth, **Google sign-in, restricted to an allow-list** | v1 has one user and the repo is public, so the paid endpoint must not be open to anyone who finds the URL. Saved phrases follow the user across devices. |
| AI | Google Gemini API (`generativelanguage.googleapis.com`), via `@google/genai` | One text call returns translation and pronunciation as structured JSON. Gemini TTS produces the audio. Model names are kept in config, not hard-coded (see AI gateway). |
| Storage | Firebase Storage | Cached audio clips, keyed by the phrase cache key. |
| Hosting | Firebase Hosting | Serves the PWA. Rewrites `/api/**` to the `api` function. |

---

## Stack rules

- **Gemini route:** Gemini API with a **service-account-bound API key**, not Cloud Text-to-Speech. Cloud TTS rejects these keys (see [Docs/evergreen/GEMINI_TTS_VOICES_GENERIC.md](Docs/evergreen/GEMINI_TTS_VOICES_GENERIC.md) §2). Send the key in the `x-goog-api-key` header, never as `?key=`.
- **Audio format:** the Gemini API returns WAV or raw PCM, never MP3. A 2–4 second phrase is roughly 100–200 KB as WAV, which is fine for v1, so we store WAV as is. Revisit compression (MP3/Opus) only if storage or bandwidth becomes a real cost. That would need a new dependency, which needs approval.
- **Raw PCM:** if a model returns `audio/L16` raw PCM, add a WAV header on the server. If it returns `audio/wav`, store it untouched; don't double-wrap it.
- **Audio caching:** clips never change once made, so upload them with `Cache-Control: public, max-age=31536000, immutable`, and have the PWA service worker cache them. Each clip should download about once per device. That keeps the paid downloads near zero, and hides the longer round trip from NZ to `us-west1`.
- **Writes to the cache are server-only.** The `phrases` collection and the `audio/` Storage path are written only by Cloud Functions (Admin SDK). Clients can only read them.
- Otherwise follow AGENTS.md as written, apart from the workflow overrides below.

### Workflow overrides

- **Local-only docs** (`Docs/features/`, `Docs/tools/`, `Docs/evergreen/`) are defined in AGENTS.md → Local-only docs. `Docs/evergreen/` holds shared company reference docs, e.g. the Gemini TTS guide.
- **Feature branches merge into `develop` automatically**, as AGENTS.md describes. The only review gate is the `develop` → `main` release PR.
- **Never push directly to `develop` or `main`** (AGENTS.md Rule 2). Byron's machine also runs a git-guard hook that enforces this. The same hook requires `--no-track` when branching from a long-lived branch, and requires commits to name their paths.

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
| Main branch | `main`: stable and deployed. Only ever changes via a release PR from `develop` (see `/release`), which the owner merges by hand. |
| Integration branch | `develop`: feature, bugfix and hotfix branches merge here automatically, with no peer review at this stage. |
| Designated reviewer | `none`. Don't add a reviewer to release PRs. Byron reads and merges them by hand, and that manual merge is the gate. |
| Designated build agents | Claude Code |
| Env example file | `.env.example` |
| Deploy | Manual `/deploy` for now. A GitHub Action on merges to `main` comes later (SERVICE_SETUP.md §10) once there's code to deploy. |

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
| Sign in | `signInWithGoogle()` from `src/lib/firebase.ts` (popup) |
| Auth state | `onAuthStateChanged` via `initAuth()` from `src/lib/firebase.ts` |
| Current user | `auth.currentUser` from `src/lib/firebase.ts` |
| Sign out | `signOutUser()` from `src/lib/firebase.ts` |

**Google Sign-In:**

| Field | Value |
|-------|-------|
| OAuth support email | Not recorded here, because the repo is public. Set it once when enabling the Google provider, and keep it out of `firebase.json`. |
| Additional sign-in providers needed | Google only |

**Allow-list:** the emails allowed to use the app are in `ALLOWED_EMAILS`. This is a `defineString` param in the gitignored `functions/.env.<project-id>`, and it is never committed. `/api/phrase` rejects any signed-in user not on the list. Anyone else can sign in with Google, but can't generate anything, so they can't cost money.

**Database:**

| Purpose | Import | Notes |
|---------|--------|-------|
| Main database | `import { db } from '../lib/firebase'` | Single default Firestore database |
| Audio files | `import { storage } from '../lib/firebase'` | Read-only from the client |

**Security rules / access control:** `firestore.rules` and `storage.rules`.

- `phrases/*` and `audio/**`: any signed-in user can read. No client writes. Cached translations aren't sensitive, and only the server can add to them.
- `users/{uid}/**`: only that `uid` can read and write.

---

## AI gateway

**Endpoint:** `POST /api/phrase`. It requires a Firebase ID token whose verified email is in `ALLOWED_EMAILS`.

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

**API key variable:** `GEMINI_API_KEY`. Server-only Cloud Functions secret (`defineSecret`), stored in Secret Manager in `phrase-wise`. It's a key bound to the service account `gemini-api-key@phrase-wise.iam.gserviceaccount.com` (which has no roles) and restricted to `generativelanguage.googleapis.com`. The `appagility.ai` organisation policy allows only this kind of key. To rotate it, create a new bound key (Docs/evergreen/GEMINI_TTS_VOICES_GENERIC.md §3), add it as a new secret version, then delete the old key.

**Rule:** Client code never calls the Gemini SDK or API directly. All AI calls go through the endpoint above.

---

## Environment variables

**Client-visible prefix:** `VITE_` (Firebase web config lives in `firebase-applet-config.json`, not env vars).

| Variable | Client or server | Purpose |
|----------|-----------------|---------|
| `GEMINI_API_KEY` | Server (Cloud Functions secret) | Bound Gemini API key for translation and TTS |
| `ALLOWED_EMAILS` | Server (`defineString` param, `functions/.env.<project-id>`, gitignored) | Comma-separated Google accounts allowed to call `/api/phrase`. For CI it goes in a GitHub Actions repo variable (SERVICE_SETUP.md §5). |

**Any new Cloud Functions secret backed by `defineSecret` needs one extra provisioning step, at creation time, not discovered later via a failed deploy:** grant the deploy service account both roles on it (already done for `GEMINI_API_KEY`):

```bash
for r in roles/secretmanager.secretAccessor roles/secretmanager.viewer; do
  gcloud secrets add-iam-policy-binding <SECRET_NAME> --project=phrase-wise \
    --member="serviceAccount:firebase-adminsdk-fbsvc@phrase-wise.iam.gserviceaccount.com" --role=$r
done
```

`secretAccessor` reads the value, and `viewer` reads the metadata that Firebase's predeploy check looks at. Missing either one fails the deploy with a 403. Both grants apply to that one secret only, not the whole project.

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
- **The pronunciation guide is for an English speaker**, using a simple sounds-like respelling, not IPA. For **Russian**, show the Cyrillic, a Latin transliteration, and the respelling with the **stressed syllable marked**. Russian stress is unpredictable and not written, so it matters most. For **German**, show the respelling and flag sounds English lacks (ü, ö, ch).
- **Cost limits on `/api/phrase`:** input is capped at 200 characters (this is a phrasebook, not a document translator). There is also a daily cap of 100 *uncached* generations per user. With one user this isn't about abuse; it stops a bug or a retry loop from running up the bill. Cache hits are never capped.

---

## Running locally

Not scaffolded yet. Once it is:

```bash
npm install
npm run dev                   # Vite dev server for the PWA
firebase emulators:start      # Functions, Firestore, Storage, Auth emulators
```

`GEMINI_API_KEY` must be available to the Functions emulator (`functions/.secret.local`, gitignored).
