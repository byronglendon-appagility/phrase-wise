# Data model: PhraseWise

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
| `users/{uid}/saved/{key}` | that user | that user | Library entry: pointer plus snapshot, status, note, dates. |
| `users/{uid}/reviews/{autoId}` | that user (create only) | that user | One "Got it / Not yet" event. |
| `users/{uid}` | that user | that user | Profile and settings. |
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

### `users/{uid}/saved/{key}`

`cacheKey`, `scope`, `targetLang`, `register`, `snapshot { sourceText, translation, transliteration, respelling }`, `audioPath`, `status` (`practising`, `learned`, `parked`), `note` (max 1000 characters), `savedAt`, `lastPractisedAt` (or null).

### `users/{uid}/reviews/{autoId}`

`cacheKey`, `targetLang`, `result` (`got_it` or `not_yet`), `mode` (`flashcard` or `practice`), `at`. Never updated or deleted by the client.

### `users/{uid}` (profile)

`learnerName` (max 40 characters), `defaultTargetLang`, `defaultRegister`, `slowRate` (0.5 to 1.0, default 0.8), `show { cyrillic, transliteration, respelling }`, `updatedAt`.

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
- A user writes only their own `saved`, `reviews` and profile documents, with field lists, types and size limits enforced by the rules.

## Indexes

None. Library and review queries are single-collection queries on one field.
