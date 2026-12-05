# PhraseWise — original project brief

**Captured:** 2026-12-05 (from the project kickoff conversation). This is the starting idea, not a spec. PROJECT.md holds the decisions made from it.

---

PhraseWise is an app where Gemini TTS voices are used together with translation to help a person learn new phrases in a different language.

## The core idea: a three-step chain

1. **Translate:** Google Translate (or Gemini itself) turns "Where's the train station?" into the target language.
2. **Speak:** Gemini TTS reads the translation aloud in a natural voice. You can tell it "say this slowly and clearly" for learners.
3. **Learn:** show the text, a pronunciation guide and a replay button. Add a slow/normal toggle.

**Shortcut:** Gemini can translate and write the pronunciation guide in one call, so Google Translate may not be needed at all.

## Handy extras (later)

- **Slow then normal:** play the phrase slowly, pause so the learner can repeat it, then play it at normal speed.
- **Role-play:** Gemini TTS can do two voices in one clip, e.g. a shopkeeper and a customer.
- **Style prompts:** "polite and formal" or "chatty with friends" teaches tone as well as words.

## Watch-outs

- **Languages:** check Gemini TTS supports the target language. Its list is shorter than Translate's.
- **Idioms:** machine translation can sound stiff. Don't trust it blindly on idioms.
- **Cost:** billed per clip, so cache the audio for common phrases rather than regenerating it.

## Example shape (not carved in stone)

A small phrasebook app. The learner types or picks a phrase and a target language, and gets the translation, a pronunciation guide, and audio they can replay slow or normal.

**Screens**

- **Phrase:** the translation, a pronunciation guide, and play, slow and replay buttons.
- **Saved:** the learner's phrases as flashcards. Tap one to hear it, hide the text to test yourself.
- **Practice:** play the phrase, pause for the learner to say it, then play it again.

**Behind the scenes (one server call)**

1. The app sends the phrase and language to the server.
2. Gemini translates it and returns the pronunciation guide as text.
3. Gemini TTS reads the translation, once normal and once slow.
4. The server saves the audio and returns the text plus audio links.

**Setup**

- **Hosting:** a simple web app (PWA) is the quickest start, and it works on phones.
- **Key:** a new Gemini-only key in our own Google project, kept on the server, never in the app. See [evergreen/GEMINI_TTS_VOICES_GENERIC.md](evergreen/GEMINI_TTS_VOICES_GENERIC.md).
- **Storage:** save audio by phrase and language, so a repeated phrase never costs twice. This is the main cost saver.

**Version 1:** one source language, 3 to 5 target languages, and saved phrases. Leave out accounts, role-play and tone options for later.

**Check first:** whether Gemini TTS covers the target languages, and whether the voices sound right. Listen to a few on the Google demo page before building anything.
