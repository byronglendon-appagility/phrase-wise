# PROJECT.md — Da Govorit

Read this alongside [AGENTS.md](AGENTS.md). AGENTS.md defines the universal workflow rules. This file defines what is specific to this project. Where this file conflicts with AGENTS.md, **this file wins**.

Items marked **[TBD]** are not decided yet. Fill them in as they are settled, and don't guess them.

---

## What this project is

Da Govorit is a phrasebook app for learning to *say* things in another language. The learner types or picks a phrase ("Where's the train station?") and a target language. The app returns the translation, a pronunciation guide, and natural-sounding audio they can replay at normal or slow speed. Saved phrases become flashcards and a listen-and-repeat practice drill. Gemini does the translation and pronunciation guide in one call. Gemini TTS voices do the speaking. Every generated phrase is cached, so a phrase that has been asked for once never costs anything again.

The original brief is kept in [Docs/project-brief.md](Docs/project-brief.md).

**Users:** v1 is for allow-listed users only: the project owner, one family member, and anyone with an `appagility.ai` Google account. Any other Google account can sign in but cannot generate phrases. The owner is learning practical Russian and German.

**Firebase project:** `phrase-wise` (display name Da Govorit; the project ID cannot be renamed and stays `phrase-wise`). It's a dedicated project in the `appagility.ai` Google Cloud organisation, owned by `byron.glendon@` and `admin@appagility.ai`. Regions: Firestore and Functions are in `australia-southeast1` (Sydney). The Storage bucket `phrase-wise.firebasestorage.app` is in **`us-west1`** (Oregon), chosen for the free tier in phase 1 (5 GB stored, free operations). The bucket location is permanent. Downloads to NZ are probably still charged, at about NZ$0.35/GB, so cut them with caching (see Stack rules). Billing: the `012363…54CFCA` account (NZD), with a NZ$25/month budget alert scoped to this project only. Vertex AI and Cloud Text-to-Speech spend is billed to this project and shows under `phrase-wise` in Billing → Reports. Scripts run from a laptop must run as the `phrase-api` service account (see Stack rules), because the owner's main credentials default to another project on another billing account.

**User technical level:** The person giving instructions to the AI agents is technically informed. They understand architecture and design principles and will push back on decisions that don't make sense. **They take part in every architectural decision.** Bring each one to them with options, trade-offs and a recommendation, and wait for them to confirm (AGENTS.md Rule 1, Phase C). Implementation details inside an agreed architecture are yours: make the call and explain it concisely.

### Version 1 scope

| In v1 | Later |
|-------|-------|
| Source language: English (typed, or dictated with the phone keyboard) | More source languages; the reverse direction (speak Russian or German, get English) |
| Target languages: Russian (`ru-RU`) and German (`de-DE`) | More target languages |
| One active language at a time, three tabs (Say, Library, Practise) plus a header language switcher and settings gear. Learner data is kept per language. Phrase result: translation with stress marked, transliteration, respelling, register flag, play / slow / replay | Role-play (two voices in one clip) |
| Starter list of 85 phrases (84 shared and pre-generated), library with a status (Practising, Learned, Parked), notes | Style/tone options ("polite and formal", "chatty") |
| Flashcards and practice mode (play, pause for the learner to repeat, play again), "Got it / Not yet" history | Spaced repetition, record-yourself, Cyrillic reading drill, generated memory aids, a user-facing regenerate |
| Installable PWA with offline playback of saved phrases | Opening sign-in beyond the allow-list; native apps |
| Tap any word of a translation to look it up in a translate sheet: its meaning on its own, dictionary form, what it means in the phrase, an editable box, and a speaker button (target language to English, one word or a short chunk) | Saving words, a word list, selecting several words, pre-made lookups for the starter list |

### Voice spike (done 2026-12-06)

The spike is complete. Gemini TTS (`gemini-2.5-flash-tts`, voice Kore) is natural in Russian and German. Slow playback is playback rate only (default about 0.8x, adjustable), so one clip per phrase. MP3 comes straight from Cloud TTS. Vertex Gemini text works with thinking off. Cost per new phrase per language is about NZ$0.0026. The results and decisions live in the local feature request and implementation plan.

---

## Tech stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| Frontend | React 19 · TypeScript (strict) · Vite · Tailwind CSS v4 | Small app, so React + Vite rather than Angular. Installable PWA through `vite-plugin-pwa` (approved 2026-12-06). Text is set in Noto Sans Variable through `@fontsource-variable/noto-sans`, Latin and Cyrillic only (approved 2026-12-14), plus `@fontsource-variable/noto-sans-devanagari` for Hindi, Devanagari only (approved 2026-12-18). No router, no state library, no UI kit. |
| Backend | Firebase Cloud Functions (2nd gen, Node 22, TypeScript) | One Express app mounted at `/api/**`, running as the service account `phrase-api@phrase-wise.iam.gserviceaccount.com`. All AI calls live here. |
| Database | Firebase Firestore (single database, Pattern A) | Shared starter phrases, each user's private phrases, library, reviews and settings. |
| Auth | Firebase Auth, **Google sign-in** | Anyone with a Google account can sign in. Generating phrases is limited to an allow-list, checked in the function. |
| AI | Vertex AI Gemini text (`gemini-3.8-flash`, location global, thinking off) through `@google/genai`; Cloud Text-to-Speech (`gemini-2.5-flash-tts`, voice Kore) through REST | Cloud Billing, no API key. Model names are kept in config, not hard-coded. |
| Storage | Firebase Storage | MP3 clips, keyed by the phrase cache key. |
| Hosting | Firebase Hosting | Serves the PWA from the `da-govorit` site (https://da-govorit.web.app) in this project. Rewrites `/api/**` to the `api` function. The original `phrase-wise` site only redirects to it. |

---

## Stack rules

- **AI route:** Vertex AI for text and Cloud Text-to-Speech for speech, both authenticated by the function's service account. There is **no API key anywhere**. Do not add one.
- **Models and the cache key:** the key includes the text model, the TTS model, the voice, the prompt version and the audio format, so changing any of them makes new keys and old and new output can never mix.
- **Thinking is off** for the text call (`thinkingBudget: 0`). A unit test asserts it, because leaving it on roughly triples the text cost.
- **Audio format:** MP3 straight from Cloud TTS (`audioEncoding: MP3`), stored as is. No conversion library.
- **Plain Cyrillic to TTS:** Russian stress is shown with a combining acute accent (U+0301). The accent-free text is stored too and is what goes to TTS, copy and search.
- **Audio caching:** clips never change once made, so upload them with `Cache-Control: public, max-age=31536000, immutable`. Saved clips are also stored in the browser's Cache Storage so they play offline. The Storage bucket needs a CORS setting for this (`storage-cors.json`).
- **Writes to the cache are server-only.** `phrases`, `users/{uid}/phrases`, both usage paths and all Storage writes happen only in Cloud Functions or the build script (Admin SDK). Clients can only read.
- **Scripts run from the laptop run as `phrase-api`** by impersonation, in an isolated gcloud config folder (`CLOUDSDK_CONFIG=$HOME/.config/gcloud-phrase-wise`). Never run them on the owner's main credentials, whose default quota project is another project on another billing account. Never change the global gcloud project, which belongs to other work. Pass `--project=phrase-wise` on every gcloud command.
- Otherwise follow AGENTS.md as written, apart from the workflow overrides below.

### Workflow overrides

- **Local-only docs** (`Docs/features/`, `Docs/tools/`, `Docs/evergreen/`) are defined in AGENTS.md → Local-only docs. `Docs/evergreen/` holds shared company reference docs, e.g. the Gemini TTS guide.
- **Feature branches merge into `develop` automatically**, as AGENTS.md describes. The only review gate is the `develop` → `main` release PR.
- **Never push directly to `develop` or `main`** (AGENTS.md Rule 2). Byron's machine also runs a git-guard hook that enforces this. The same hook requires `--no-track` when branching from a long-lived branch, and requires commits to name their paths.

---

## Key file locations

| File | Purpose |
|------|---------|
| `src/lib/firebase.ts` | Firebase app, `db`, `auth`, `storage` initialisation. Import all clients from here. |
| `src/types/index.ts` | Shared client types. `functions/src/types.ts` mirrors the request and response shapes. |
| `Docs/data-model.md` | Data model documentation (see Data model below) |
| `functions/src/phrase.ts` | AI gateway route: `POST /api/phrase` |
| `functions/src/config.ts` | Model names, voice, languages, limits |
| `functions/src/normalise.ts` | Normalising, cache key, stress and German-sound helpers, and the word keys (`normaliseWord`, `wordKey`, `wordAudioKey`) |
| `functions/src/word.ts`, `functions/src/words.ts` | The word-lookup gateway: `POST /api/word` and `POST /api/word/audio` (`word.ts`), and the dictionary prompt, parser and Gemini call (`words.ts`) |
| `src/lib/rates.ts` | The Normal and Slow playback speeds (`playbackRates`): Normal is the profile's `normalRate` (0.7 to 1.0, default 0.9), Slow is `slowRate` but never faster than Normal. Playback speed only, so neither regenerates audio |
| `src/lib/words.ts`, `src/components/WordSheet.tsx`, `src/components/TappableText.tsx` | Splitting a translation into words (`splitWords`, which keeps the stress accent on its letter), the session cache and the one-time hint; the translate sheet; the tappable translation inside `PhraseCard` |
| `functions/src/scripts/pregenerate-starter.ts` | Builds the shared starter phrases and runs the round-trip check |
| `functions/starter/starter-phrases.csv` | The starter list source (English only). The `exclude` column lists languages a row is not offered in |
| `src/data/starter-phrases.json` | Generated from the CSV by the script |
| `src/lib/speaker.ts` | The speaker-gender helpers: which gender to send for a language, and whether to ask the learner |
| `src/lib/links.ts` | External links the app offers (today the Wispr Flow dictation download page, shown on Say and in Settings; the app never detects or talks to it) |
| `src/lib/install.ts`, `src/lib/installPrompt.ts`, `src/components/InstallPopup.tsx`, `InstallSheet.tsx` | Install-the-app help. `install.ts` is pure (browser detection, per-browser steps, the show-once rule). `installPrompt.ts` catches the browser's `beforeinstallprompt` event at start-up. The Say screen shows a popup once per device (remembered in localStorage); Settings always has an install row until the app is installed. Browsers with no one-tap install get a steps sheet |
| `src/lib/languages.ts` | The language registry: names, badge glyph, registers, which display options apply, whether the language is gendered, first-run story line. The one client-side place a language is described |
| `src/lib/langs.ts`, `src/lib/practiceQueue.ts` | Per-language settings and the active-language rules; the Practise queue builder |
| `src/App.tsx`, `src/screens/`, `src/components/` | Three-tab shell (Say, Library, Practise) with a header (language chip and gear). Settings is a page opened from the gear. Sheets (`BottomSheet`) and the Settings page use the back-stack layers in `pushLayer`/`dropLayer` in `src/lib/backStack.ts`. In the installed app only, `armExitGuard` puts a bottom layer under them so the first Back from the Say tab shows "Press Back again to exit" and a second within 3 seconds leaves. A phrase looked up on Say saves itself (`src/lib/autoSave.ts`) |
| `src/brands/<brand>/` | One folder per brand: `config.json` (name, tagline, wording, and `languages` / optional `defaultLanguage`), `tokens.css` (every colour), `wordmark.svg`, `favicon.svg`, three app icons, `apple-touch-icon.png`, `privacy.html`. `steel-blue` (default) and `russian-flag` ship; `example` is a test fixture |
| `src/brands/types.ts`, `src/lib/brand.ts` | The `BrandConfig` type, and the `brand` object the app reads its name, tagline and wording from |
| `src/index.css` | Maps the brand's `--brand-*` roles to Tailwind colour names (`@theme`), plus the font faces. No hex values |
| `scripts/lib/brand-tokens.ts` | Node-only reader of a brand folder (text, roles, hex). Used by `vite.config.ts` and `tests/brand.test.ts` |
| `scripts/brand/brand-assets.py` | Rebuilds a theme's wordmark, favicon and icons from its `tokens.css`: `python3 -I scripts/brand/brand-assets.py <font-dir> <brand>` (see the theme's README) |
| `firestore.rules` / `storage.rules` | Security rules |
| `storage-cors.json` | CORS setting for the Storage bucket. Applied by hand: `gcloud storage buckets update gs://phrase-wise.firebasestorage.app --cors-file=storage-cors.json --project=phrase-wise` |
| `vite.config.ts` | Vite and PWA setup. Picks the brand from `VITE_BRAND`, serves and emits its icons and `privacy.html`, and writes the title, manifest and theme colours from it |
| `src/brands/steel-blue/privacy.html` (and the same page in `russian-flag`) | The privacy policy page, served at `/privacy.html` and linked from the sign-in screen and Settings. Contact: support@appagility.ai |
| `redirect/index.html` | Fallback page for the old `phrase-wise` Hosting site, which redirects everything to `da-govorit.web.app` |
| `src/lib/audio.ts` | Playback, plus the offline clip store (Cache Storage `phrasewise-audio-v1`, entries at `/__audio/<audioPath>`) |
| `src/components/Banners.tsx` | Offline notice, and the "new version ready" prompt that also registers the service worker |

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

**The app is brand-neutral.** Everything that makes it look like Da Govorit lives in one theme folder under `src/brands/`, chosen at build time by `VITE_BRAND`. Two themes ship: **`steel-blue`** (the default and the live theme, the original look: muted steel blue on a warm off-white page, orange stress marks) and **`russian-flag`** (the flag-blue look of 14 December 2026, kept but not built unless `VITE_BRAND=russian-flag`). Both carry the app name "Da Govorit". To add a theme, add a folder with the same nine files and build with `VITE_BRAND=<folder>`. `src/brands/example/` is a test fixture. `npm run test:brand` checks all three.

**Rule 5 in practice:** a hex colour may appear only inside `src/brands/**`. Components use the role classes below. `tests/brand.test.ts` fails if a hex or the product name appears elsewhere in `src/`.

**Token file:** `src/brands/<brand>/tokens.css` defines `--brand-<role>` for every role. `src/index.css` maps each one to a Tailwind colour (`--color-<role>`), so classes such as `bg-primary` and `text-muted` work.

| Role class | Usage |
|------------|-------|
| `bg-page`, `bg-surface`, `bg-surface-sunk` | Page background, cards and inputs, recessed areas and disabled buttons |
| `text-ink`, `text-muted` | Body text, secondary text |
| `border-line`, `border-line-strong` | Dividers and card borders, and control outlines (3 : 1 contrast) |
| `bg-primary`, `bg-primary-pressed`, `bg-primary-soft`, `text-on-primary` | Main actions, their pressed and tinted states, and text on them |
| `text-stress` | Stress marks in Russian only. **The stress colour (orange in steel-blue, red in russian-flag) means stress and nothing else** |
| `bg-success`, `text-on-success` | Success actions and states |
| `text-error`, `bg-error-soft` | Errors. Amber with a warning icon (`ErrorNote`), never the stress colour |
| `--color-focus`, `--color-scrim`, `--color-accent` | Focus ring, overlay, brand accent (the wordmark) |

**Contrast:** `npm run test:brand` checks every brand's pairs against WCAG AA (4.5 : 1 for text, 3 : 1 for control outlines).

**Fonts:** Noto Sans Variable, Latin and Cyrillic faces, and Noto Sans Devanagari Variable (Devanagari face only, for `[lang="hi"]`), declared in `src/index.css`. Do not import the package's `wght.css`: it declares eight subsets (about 440 KB) and its Vietnamese subset would split the Russian stress accent from its vowel. Wordmark and icons are outlined paths (Golos Text), so no brand font is shipped.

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

**Allow-list:** `ALLOWED_EMAILS` (comma-separated Google accounts) and `ALLOWED_DOMAINS` (comma-separated domains, for example `appagility.ai`) are `defineString` params in the gitignored `functions/.env.phrase-wise`. They are never committed or logged. `/api/phrase` serves cached phrases to any signed-in user, and refuses to generate a new phrase unless the verified email is on the list or in a listed domain. Anyone else can sign in, browse and play the shared starter list, but cannot generate anything, so they cannot cost money.

**Database:**

| Purpose | Import | Notes |
|---------|--------|-------|
| Main database | `import { db } from '../lib/firebase'` | Single default Firestore database |
| Audio files | `import { storage } from '../lib/firebase'` | Read-only from the client |

**Security rules / access control:** `firestore.rules` and `storage.rules`. The full table is in `Docs/data-model.md`.

- Storage has no client writes anywhere. Signed-in users read `audio/shared/**` and only their own `audio/{uid}/**`.
- `phrases/**`, `users/{uid}/phrases/**` and both usage paths are server-written only.
- A user reads and writes only their own language settings, `saved`, `reviews` and profile documents, with field lists and size limits. Reviews are create-only.
- The rules check "signed in", not the allow-list. A stray account can only write inside its own small documents and cannot trigger a generation.

---

## AI gateway

**Endpoint:** `POST /api/phrase`. It requires a Firebase ID token (`Authorization: Bearer`). Cached phrases are returned to any signed-in user. Generating a new phrase needs an allow-listed email.

**Request:** `{ text: string; targetLang: 'ru' | 'de'; register: 'formal' | 'informal' }`
**Response:** `{ cacheKey, scope, cached, phrase }` where `phrase` has the fields in `Docs/data-model.md`.
**Errors:** 400 `invalid`, 401 `unauthenticated`, 403 `not_allowed`, 429 `cap` (with `capScope` and `day`), 502 `generation_failed`, 500 `server`.

**Flow:**

1. Validate (1 to 200 characters), normalise, and build the nine-part cache key.
2. Look in the user's private phrases, then in the shared phrases. A hit is returned at no cost and is never counted.
3. On a miss: check the allow-list, then the daily caps (one generation is one phrase in one language in one register; 40 per user and 100 overall per Pacific/Auckland day).
4. One Vertex text call returns the translation, transliteration, respelling, register flag and note as JSON. Cloud TTS speaks the plain translation as MP3. The clip goes to Storage and the document to `users/{uid}/phrases/{key}`.
5. Only after both writes succeed is the generation counted. Empty or failed results are never cached or counted.

**Word lookup:** `POST /api/word` and `POST /api/word/audio`, with the same sign-in and the same rule that cached results go to any signed-in user.

- `POST /api/word` takes `{ text: string (1 to 60 characters); targetLang; context?: { cacheKey, scope } }` and returns `{ key, cached, result }`. `result` has `word`, `wordPlain`, `transliteration`, `meaning`, `lemma`, `lemmaMeaning`, `grammar` and `inContext`. `context` names the phrase the word was tapped from. The server reads that phrase's sentence itself (a private phrase only under the caller's own uid) and ignores a phrase that is missing or in another language, so the client never sends free text as context.
- `POST /api/word/audio` takes `{ text, targetLang }` and returns `{ audioPath, cached }`. The clip is made only when someone taps the speaker, at `audio/words/{audioKey}.mp3`, and every later tap by anyone is free.
- A cache hit is free and never counted. A miss needs an allow-listed email and room under the **word caps**: 200 per user and 500 overall per Pacific/Auckland day, counted in the `words` field of the usage documents, separate from the phrase caps. A new lookup and a new clip each count as one. Errors are as for phrases, and a 429 carries `capKind: 'word'`.
- The prompt is `buildWordPrompt` in `words.ts`, versioned by `WORD_PROMPT_VERSION` (part of the word key). Thinking is off, as for phrases.

**Provider:** Vertex AI through `@google/genai` for text (`gemini-3.8-flash`, location `global`, `thinkingBudget: 0`), and Cloud Text-to-Speech over REST for speech (`gemini-2.5-flash-tts`, voice `Kore`). Both authenticate as the function's service account.

**Rule:** Client code never calls Vertex, Cloud TTS or any Google AI SDK directly. All AI calls go through the endpoint above. The user's text is wrapped as data in the prompt, and instructions inside it are ignored.

## Environment variables

**Client-visible prefix:** `VITE_` (Firebase web config lives in `firebase-applet-config.json`, not env vars). The only client variable is `VITE_BRAND`, read at build time.

| Variable | Client or server | Purpose |
|----------|-----------------|---------|
| `VITE_BRAND` | Client-visible, build time | Folder under `src/brands/` to build. Default `steel-blue`. Not set on the hosting platform for production |
| `ALLOWED_EMAILS` | Server (`defineString` param, `functions/.env.phrase-wise`, gitignored) | Comma-separated Google accounts allowed to generate phrases |
| `ALLOWED_DOMAINS` | Server (same file) | Comma-separated domains allowed to generate phrases |

There are no secrets in v1, because the AI calls use the service account instead of an API key. If a Cloud Functions secret backed by `defineSecret` is ever added, grant the deploy service account `roles/secretmanager.secretAccessor` and `roles/secretmanager.viewer` on that one secret when it is created, so the deploy does not fail with a 403 (the deploy account is `firebase-adminsdk-fbsvc@phrase-wise.iam.gserviceaccount.com`).

---

## Data model

**Data model file:** `Docs/data-model.md`. It is the source of truth for every collection, field, path and rule.

Summary: shared `phrases/{key}` (starter list), private `users/{uid}/phrases/{key}`, the profile at `users/{uid}` (name, slow speed, active language), per-language `users/{uid}/langs/{lang}` (settings) with `saved/{key}` and `reviews/{id}` beneath it, and server-only usage counters. Audio is at `audio/shared/{key}.mp3` and `audio/{uid}/{key}.mp3`.

---

## Telemetry

Not used in v1. Cost is watched through Cloud Billing, with a budget alert on the project.

---

## Domain rules

- **Never regenerate cached content silently.** A cached phrase is only regenerated if the prompt version, a model, the voice or the audio format changes, and that is a deliberate change to the cache key. v1 has no user-facing regenerate.
- **Supported languages are an allow-list** in `functions/src/config.ts`. Only add a language after someone has listened to it. The Gemini TTS language list is shorter than Translate's.
- **Learner data is per language.** Saved phrases, reviews, display options and register live under `users/{uid}/langs/{lang}`. The Library and Practise show the active language only. Switching language discards per-screen state. The brand's `languages` decides which languages are offered; `defaultLanguage` skips the picker for a new learner but never overrides a learner's own choice.
- **Adding a language** (all of these, or `npm run test:lang` fails or the language misbehaves): the registry in `src/lib/languages.ts` (including the story line, which needs a native-speaker check); `LANGUAGE_CODES`; `isLang` in `firestore.rules`; `LANGS` and `isTargetLang` in `functions/src/config.ts`; both `TargetLang` types; the prompt branch and any cache-key change; a listening check of the TTS voice; starter content; and a font if the script needs one. Hindi added these: set `gendered`, `stress`, `romanised` and `scriptName` for the language in `LANGS` (`functions/src/config.ts`, which the prompt, the stored fields and the round-trip check read), `gendered` in the registry, and `exclude` in the starter CSV for rows a language should not get. A language is offered to learners only when the brand's `languages` names it (`src/brands/<brand>/config.json`), so it can be built, merged and released before it is switched on.
- **Hindi is live (2026-12-19).** Both themes offer `ru`, `de` and `hi`. The female starters are pre-made; the male forms are not, so a male learner's starter tap makes the phrase live (then shared). Six female starters (s042, s054, s070, s072, s089, s095) failed the round-trip check on spelling or script differences and were shipped as they are. Still open: a native Hindi speaker's check of the voice, the wording and the story line.
- **Speaker gender.** Languages whose verbs or adjectives change with the speaker's gender (Hindi) set `gendered: true`. The learner's choice is `speakerGender` on the profile (female until they choose), it travels with every phrase request, and it is the tenth part of the cache key for those languages only, so Russian and German keys never change (`functions/src/__tests__/golden.ts` pins them). Starters for a gendered language are made in both forms (`keys` is female, `maleKeys` male).
- **Machine translation is labelled as such**, with one short line on the phrase screen (not a banner on every card). Idioms and slang can come out stiff or wrong, so the prompt flags them in `note` rather than translating them literally.
- **The pronunciation guide is for an English speaker**, using a simple sounds-like respelling, not IPA. For **Russian**, show the Cyrillic with an accent mark on the stressed vowel (for example Спаси́бо), a Latin transliteration, and a respelling with the stressed syllable in capitals (spuh-SEE-buh). Russian stress is unpredictable and not written, so it matters most. For **German**, show the respelling and flag a sound English lacks (ü, ö, ch) only when the phrase contains one.
- **Formal by default:** вы and Sie. The informal version is generated only when the user taps for it. A "register matters" tag shows when the two differ.
- **Slang is generated but hidden** from the default lists.
- **Typed phrases are private per user.** Only the starter list is shared. The "My name is {name}" phrase is generated privately per user from their name setting.
- **Do not type personal details:** a short note under the input box says so, because phrases go to Google and are cached.
- **Play speed is the learner's Normal speed, not the speed the voice made the clip at.** `normalRate` on the profile (default 0.9x, 0.7x to 1.0x) is applied to every Play button, and Slow is capped at it. Nothing is regenerated, so the cache key and the speech prompt are unchanged. If the voice itself ever needs to speak slower, that is a deliberate cache-key change (the style prompt is not part of the key today).
- **Word lookups are machine output too.** The sheet carries a short "Machine-generated" line. Stress marks and dictionary forms for single inflected words come from the model, and no native speaker has checked German or Hindi, or the single-word clips (the listening check was skipped on 2026-12-20 because the owner cannot judge them). Looking up a word costs a text call; a word's clip costs a TTS call, made once and kept.
- **Cost limits on `/api/phrase`:** input is capped at 200 characters (this is a phrasebook, not a document translator). Daily caps on new generations: 40 per user and 100 across everyone, resetting at midnight Pacific/Auckland. One generation is one phrase in one language in one register. Cache hits and failed or empty replies never count. The NZ$25 monthly budget alert is the backstop.

---

## Running locally

Once `node_modules` exists:

```bash
npm install
npm run dev                   # Vite dev server for the PWA
firebase emulators:start      # Auth, Functions, Firestore and Storage emulators
```

Other checks: `npm run test:lang` (registry matches rules and functions), `npm run test:practice` (queue), `npm run test:rules`, `npm run test:nav`, `npm run test:brand`, `npm run test:speaker` (speaker-gender helpers), `npm run test:words` (word splitting and the hint), `npm run test:rates` (Normal and Slow speeds), `npm run test:install` (install help), `npm --prefix functions test` (includes the golden cache-key and prompt tests).

The emulators do not emulate Vertex AI or Cloud TTS. Calls to them from the Functions emulator use whatever Google credentials are available, so use the isolated `phrase-api` credentials described in Stack rules, never the owner's main credentials.
