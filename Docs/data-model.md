# Data model: Da Govorit

Source of truth for every Firestore collection, Storage path and access rule (AGENTS.md Rule 10). Update this file before changing what the app reads or writes. The client types are in `src/types/index.ts` and the server mirror is `functions/src/types.ts`.

One default Firestore database (`australia-southeast1`). One Storage bucket, `phrase-wise.firebasestorage.app` (`us-west1`).

## Cache key

`cacheKey` is the lowercase hex SHA-256 of these nine parts joined with `|`, in this order:

1. source language (`en`)
2. target language (`ru` or `de`)
3. normalised text
4. register (`formal` or `informal`)
5. prompt version
6. voice
7. text model
8. TTS model
9. audio format (`mp3`)

Normalising: Unicode NFC, trim, collapse runs of whitespace to one space, lowercase, then remove one trailing run of `.` or `!`. A trailing `?` is kept (in Russian a yes/no question can use the same words as the statement). Changing any of the nine parts makes new keys, so old and new clips never mix.

## Firestore

| Path | Written by | Read by | Holds |
|---|---|---|---|
| `phrases/{key}` | server only | any signed-in user | Shared phrases: the starter list. |
| `users/{uid}/phrases/{key}` | server only | that user | Private phrases the user typed, including their name phrase. |
| `users/{uid}/langs/{lang}` | that user | that user | One learner's settings for one language: default register, what to show, start and last-practised dates. Its existence means the learner has added that language. |
| `users/{uid}/langs/{lang}/saved/{key}` | that user | that user | Library entry for that language: pointer plus snapshot, status, note, dates, last result. |
| `users/{uid}/langs/{lang}/reviews/{autoId}` | that user (create only) | that user | One "Got it / Not yet" event for that language. |
| `users/{uid}` | that user | that user | Profile: name, slow speed, active language. |
| `users/{uid}/saved/{key}` | that user | that user | **Legacy** (before 2026-12-15): the old flat library. Still allowed by the rules for one release, no longer written by the app. Copied to `langs/{lang}/saved` by the migration script. |
| `users/{uid}/reviews/{autoId}` | that user (create only) | that user | **Legacy:** the old flat review history. Same treatment as the legacy library. |
| `users/{uid}/usage/{YYYY-MM-DD}` | server only | nobody | `{ count, updatedAt }`, counts generations for the per-user cap. |
| `usage/{YYYY-MM-DD}` | server only | nobody | `{ count, updatedAt }`, counts generations for the global cap. |

Day keys use the `Pacific/Auckland` calendar day.

### `phrases/{key}` and `users/{uid}/phrases/{key}` (same shape)

| Field | Type | Notes |
|---|---|---|
| `sourceText` | string | As the user typed it (first spelling wins). |
| `normalisedText` | string | |
| `sourceLang` | `'en'` | |
| `targetLang` | `'ru' \| 'de'` | |
| `register` | `'formal' \| 'informal'` | |
| `translation` | string | Russian carries a combining acute accent (U+0301) on the stressed vowel. |
| `translationPlain` | string | Same text without U+0301. This is what goes to TTS, copy and search. |
| `transliteration` | string or null | Russian only. Latin letters, no diacritics. |
| `respelling` | string | English-ear respelling, stressed syllable in capitals. |
| `registerMatters` | boolean | True when formal and informal differ. |
| `germanSounds` | string[] | Subset of `ü`, `ö`, `ch` found in a German phrase. |
| `note` | string or null | Idiom, slang or literal-meaning remark. |
| `slang` | boolean | Hidden from default lists. |
| `audioPath` | string | Storage path of the MP3. |
| `audioFormat` | `'mp3'` | |
| `textModel`, `ttsModel`, `voice` | string | |
| `promptVersion` | number | |
| `scope` | `'shared' \| 'private'` | |
| `createdAt` | timestamp | |
| `roundTrip` | `{ passed, heard, attempts }`, optional | Set by the starter-list script. |

### `users/{uid}/langs/{lang}/saved/{key}`

`lang` is `ru` or `de`. `cacheKey`, `scope`, `targetLang` (must equal `lang`), `register`, `snapshot { sourceText, translation, transliteration, respelling }`, `audioPath`, `status` (`practising`, `learned`, `parked`), `note` (max 1000 characters), `savedAt`, `lastPractisedAt` (or null), and optionally `lastResult` (`got_it`, `not_yet` or null: the result of the latest review, kept here so Practise and the Library sort never need to read the history). A document without `lastResult` is treated as null. The legacy `users/{uid}/saved/{key}` has the same shape.

### `users/{uid}/langs/{lang}/reviews/{autoId}`

`cacheKey`, `targetLang` (must equal `lang`), `result` (`got_it` or `not_yet`), `mode` (`flashcard` or `practice`), `at`. Never updated or deleted by the client. The legacy `users/{uid}/reviews/{autoId}` has the same shape.

### `users/{uid}/langs/{lang}` (language settings)

| Field | Type | Notes |
|---|---|---|
| `register` | `'formal' \| 'informal'` | Default register for new phrases in this language. |
| `display` | map of three booleans | `nativeScript`, `romanisation`, `pronunciation`: what a card shows by default. German has no native-script or romanisation layer, so those two are stored but ignored. |
| `startedAt` | timestamp | When the learner added the language. |
| `lastPractisedAt` | timestamp or null | Updated with every review. |
| `updatedAt` | timestamp | |

### `users/{uid}` (profile)

`learnerName` (max 40 characters), `slowRate` (0.5 to 1.0, default 0.8), `activeLang` (optional, `ru` or `de`: the language the whole app is working in), `updatedAt`.

**Legacy fields** `defaultTargetLang`, `defaultRegister` and `show { cyrillic, transliteration, respelling }` are still accepted by the rules so that a cached older copy of the app can keep saving its profile. The app no longer writes them. Their values are copied into the per-language settings by the migration script. They are removed in the cleanup release.

## Migration (2026-12-15)

`npm --prefix functions run migrate-langs` (run as `phrase-api`; `--dry-run` first, then `--apply`) copies each learner's legacy `saved` and `reviews` documents to `langs/{targetLang}/...`, creates `langs/{lang}` from the old profile, and sets `activeLang` from `defaultTargetLang`. It never deletes, skips anything that already exists at the new path, and checks per-learner, per-language counts. Run it again after the new app is live to catch anything a cached older copy wrote in the gap. A later release deletes the legacy documents and removes their rules.

## Storage

| Path | Written by | Read by |
|---|---|---|
| `audio/shared/{key}.mp3` | server only | any signed-in user |
| `audio/{uid}/{key}.mp3` | server only | that user |

Files are immutable: `Cache-Control: public, max-age=31536000, immutable`, `Content-Type: audio/mpeg`. There are no client writes anywhere in Storage.

## Access rules in words

- Anyone with a Google account can sign in. Only allow-listed users can make the function generate (checked in the function, not in the rules).
- A signed-in user can read the shared phrases and shared audio, and nothing belonging to another user.
- `phrases/**`, `users/{uid}/phrases/**`, both usage paths and all Storage writes are server-only.
- A user writes only their own profile, `langs/{lang}` settings, `langs/{lang}/saved` and `langs/{lang}/reviews` documents (and, until the cleanup release, the legacy `saved` and `reviews`), with field lists, types and size limits enforced by the rules. A saved or review document's `targetLang` must match the language in its path.

## Indexes

None. Each language is read from its own path, so there is no `where` on language. Library queries are single-collection with one `orderBy`.
