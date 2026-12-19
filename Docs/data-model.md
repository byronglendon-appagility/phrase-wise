# Data model: Da Govorit

Source of truth for every Firestore collection, Storage path and access rule (AGENTS.md Rule 10). Update this file before changing what the app reads or writes. The client types are in `src/types/index.ts` and the server mirror is `functions/src/types.ts`.

One default Firestore database (`australia-southeast1`). One Storage bucket, `phrase-wise.firebasestorage.app` (`us-west1`).

## Cache key

`cacheKey` is the lowercase hex SHA-256 of these nine parts joined with `|`, in this order, plus a tenth for gendered languages (below):

1. source language (`en`)
2. target language (`ru`, `de` or `hi`)
3. normalised text
4. register (`formal` or `informal`)
5. prompt version
6. voice
7. text model
8. TTS model
9. audio format (`mp3`)
10. speaker gender (`female` or `male`): **only for languages whose verbs or adjectives change with the speaker's gender** (today Hindi). It is appended after the other nine, and a request that names no gender counts as `female`. Russian and German never get this part, so their keys are exactly what they were before Hindi was added (a unit test pins sample keys).

Normalising: Unicode NFC, trim, collapse runs of whitespace to one space, lowercase, then remove one trailing run of `.` or `!`. A trailing `?` is kept (in Russian a yes/no question can use the same words as the statement). Changing any of the parts makes new keys, so old and new clips never mix.

## Word key

Word lookups (`POST /api/word`) and word clips (`POST /api/word/audio`) have their own keys. Neither touches `cacheKey`, so phrase keys never change because of them.

`wordKey` is the lowercase hex SHA-256 of these seven parts joined with `|`, in this order:

1. the literal `word`
2. target language (`ru`, `de` or `hi`)
3. `en` (the language of the meaning)
4. normalised word
5. context phrase key: the `cacheKey` of the phrase the word was tapped from, or the empty string when there is none
6. word prompt version
7. text model

`wordAudioKey` is the lowercase hex SHA-256 of: the literal `word-audio`, target language, the normalised plain word, voice, TTS model and audio format, joined with `|`. It has no context part, so one clip serves a word in every phrase.

Normalising a word: remove U+0301 (the Russian stress accent), then Unicode NFC, trim, lowercase, and remove punctuation and whitespace from both ends. The same word with or without the accent is one entry.

## Firestore

| Path | Written by | Read by | Holds |
|---|---|---|---|
| `phrases/{key}` | server only | any signed-in user | Shared phrases: the starter list. |
| `users/{uid}/phrases/{key}` | server only | that user | Private phrases the user typed, including their name phrase. |
| `users/{uid}/langs/{lang}` | that user | that user | One learner's settings for one language: default register, what to show, start and last-practised dates. Its existence means the learner has added that language. |
| `users/{uid}/langs/{lang}/saved/{key}` | that user | that user | Library entry for that language: pointer plus snapshot, status, note, dates, last result. |
| `users/{uid}/langs/{lang}/reviews/{autoId}` | that user (create only) | that user | One "Got it / Not yet" event for that language. |
| `users/{uid}` | that user | that user | Profile: name, slow speed, active language. |
| `words/{key}` | server only | nobody (the app reaches it only through `/api/word`) | One word lookup. See below. |
| `users/{uid}/usage/{YYYY-MM-DD}` | server only | nobody | `{ count, words, updatedAt }`. `count` counts phrase generations for the per-user cap. `words` counts new word lookups and new word clips for the per-user word cap. |
| `usage/{YYYY-MM-DD}` | server only | nobody | `{ count, words, updatedAt }`, the same two counters for the global caps. |

Day keys use the `Pacific/Auckland` calendar day.

### `phrases/{key}` and `users/{uid}/phrases/{key}` (same shape)

| Field | Type | Notes |
|---|---|---|
| `sourceText` | string | As the user typed it (first spelling wins). |
| `normalisedText` | string | |
| `sourceLang` | `'en'` | |
| `targetLang` | `'ru' \| 'de' \| 'hi'` | |
| `register` | `'formal' \| 'informal'` | |
| `translation` | string | Russian carries a combining acute accent (U+0301) on the stressed vowel. |
| `translationPlain` | string | Same text without U+0301. This is what goes to TTS, copy and search. |
| `transliteration` | string or null | Russian and Hindi. Latin letters, no diacritics. |
| `speakerGender` | `'female' \| 'male' \| null`, optional | Who was speaking, for gendered languages (Hindi). Null for other languages. Missing on phrases made before 2026-12-18, read as null. |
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

### `words/{key}`

`key` is the `wordKey` above. Written once by the server and never changed. The context sentence itself is never stored, only its phrase key.

| Field | Type | Notes |
|---|---|---|
| `word` | string | As looked up. Russian carries U+0301 on the stressed vowel. |
| `wordPlain` | string | Same text without U+0301. This is what goes to TTS and copy. |
| `transliteration` | string or null | Russian and Hindi. Latin letters, no diacritics. |
| `meaning` | string | The word on its own: up to three short senses separated by `; `. |
| `lemma` | string or null | Dictionary form, only when it differs from `word`. |
| `lemmaMeaning` | string or null | |
| `grammar` | string or null | One short line, for example "past tense, plural". |
| `inContext` | string or null | What the word means in the context phrase. Null without context. |
| `targetLang` | `'ru' \| 'de' \| 'hi'` | |
| `normalisedText` | string | The normalised word. |
| `contextKey` | string or null | The phrase `cacheKey` used as context. |
| `textModel` | string | |
| `promptVersion` | number | The word prompt version. |
| `createdAt` | timestamp | |

### `users/{uid}/langs/{lang}/saved/{key}`

`lang` is `ru`, `de` or `hi`. `cacheKey`, `scope`, `targetLang` (must equal `lang`), `register`, `snapshot { sourceText, translation, transliteration, respelling }`, `audioPath`, `status` (`practising`, `learned`, `parked`; a phrase looked up on the Say tab is saved automatically as `parked`, a starter phrase saved by hand starts as `practising`), `note` (max 1000 characters), `savedAt`, `lastPractisedAt` (or null), and optionally `lastResult` (`got_it`, `not_yet` or null: the result of the latest review, kept here so Practise and the Library sort never need to read the history). A document without `lastResult` is treated as null.

### `users/{uid}/langs/{lang}/reviews/{autoId}`

`cacheKey`, `targetLang` (must equal `lang`), `result` (`got_it` or `not_yet`), `mode` (`flashcard` or `practice`), `at`. Never updated or deleted by the client.

### `users/{uid}/langs/{lang}` (language settings)

| Field | Type | Notes |
|---|---|---|
| `register` | `'formal' \| 'informal'` | Default register for new phrases in this language. |
| `display` | map of three booleans | `nativeScript`, `romanisation`, `pronunciation`: what a card shows by default. German has no native-script or romanisation layer, so those two are stored but ignored. |
| `startedAt` | timestamp | When the learner added the language. |
| `lastPractisedAt` | timestamp or null | Updated with every review. |
| `updatedAt` | timestamp | |

### `users/{uid}` (profile)

`learnerName` (max 40 characters), `slowRate` (0.5 to 1.0, default 0.8), `normalRate` (optional, 0.7 to 1.0, step 0.05 in the app: the speed every Play button plays at; absent means 0.9, so existing profiles need no migration), `activeLang` (optional, `ru`, `de` or `hi`: the language the whole app is working in), `speakerGender` (optional, `female` or `male`: who is speaking, used by languages whose verbs and adjectives change with gender; absent means the learner has not chosen yet, so the app uses `female` and asks once), `updatedAt`.

## History: the move to per-language data

Until 2026-12-15 a learner's library and review history lived in flat `users/{uid}/saved` and `users/{uid}/reviews`, and the profile held `defaultTargetLang`, `defaultRegister` and `show`. The per-language release copied these into `users/{uid}/langs/{lang}/...` and kept the old paths and fields legal for one release. The cleanup release (2026-12-16 plan) backed the old documents up, deleted them, removed the old profile fields and removed their rules. Nothing reads or writes those paths or fields any more. The one-off scripts that did the copy and the delete were removed afterwards; they are in git history up to the cleanup release (PR #25).

### Starter list (`src/data/starter-phrases.json`, built by the pregen script)

One row per starter phrase: `id`, `topic`, `level` (`A1`, `A2`, `B1` or `slang`), `hidden`, `isNamePhrase`, `langs` (the languages the row is offered in; a row can be left out of a language with the `exclude` column of `functions/starter/starter-phrases.csv`), `text` (per language), `keys` (per language, the shared phrase's cache key; for a gendered language this is the female form) and `maleKeys` (the male form's key, gendered languages only). Rows with a null key are not pre-made: the name phrase is made per learner.

## History: Hindi

2026-12-18: Hindi (`hi`) added. The cache key gains a speaker-gender part for gendered languages only. The profile gains an optional `speakerGender`. The starter list gains per-language rows and a B1 level.

## Storage

| Path | Written by | Read by |
|---|---|---|
| `audio/shared/{key}.mp3` | server only | any signed-in user |
| `audio/{uid}/{key}.mp3` | server only | that user |
| `audio/words/{audioKey}.mp3` | server only | any signed-in user |

Files are immutable: `Cache-Control: public, max-age=31536000, immutable`, `Content-Type: audio/mpeg`. There are no client writes anywhere in Storage.

## Access rules in words

- Anyone with a Google account can sign in. Only allow-listed users can make the function generate (checked in the function, not in the rules).
- A signed-in user can read the shared phrases and shared audio, and nothing belonging to another user.
- `phrases/**`, `users/{uid}/phrases/**`, `words/**`, both usage paths and all Storage writes are server-only. `words/**` cannot be read by a client at all; a lookup goes through the API, which checks the allow-list and the word caps.
- A user writes only their own profile, `langs/{lang}` settings, `langs/{lang}/saved` and `langs/{lang}/reviews` documents, with field lists, types and size limits enforced by the rules. A saved or review document's `targetLang` must match the language in its path.

## History: word lookup

2026-12-20: tap-a-word lookup added. New server-only `words/{key}`, a `words` counter beside `count` on both usage documents, and Storage path `audio/words/`. A word clip is made only when someone taps the speaker, and a new clip counts as one word lookup. Word caps are 200 per user and 500 overall per day, separate from the phrase caps.

## History: normal speed

2026-12-20: the profile gains an optional `normalRate`. Playback speed only: no clip is regenerated and no cache key changes. The field is optional, so an older copy of the app that saves the whole profile without it simply resets the value to the default (0.9) until it updates.

## Indexes

None. Each language is read from its own path, so there is no `where` on language. Library queries are single-collection with one `orderBy`.
