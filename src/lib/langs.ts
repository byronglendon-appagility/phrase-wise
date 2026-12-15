import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe
} from 'firebase/firestore';
import { db } from './firebase';
import { isLanguageCode } from './languages';
import { updateProfile, profileValues } from './profile';
import type { DisplaySettings, LangSettings, Profile, Register, TargetLang } from '../types';

export const DEFAULT_DISPLAY: DisplaySettings = { nativeScript: true, romanisation: true, pronunciation: true };
export const DEFAULT_REGISTER: Register = 'formal';

const STORED_LANG_KEY = 'dg.activeLang';

function langRef(uid: string, lang: TargetLang) {
  return doc(db, 'users', uid, 'langs', lang);
}

/** The languages this learner has added, with their settings. Renders from the local cache when offline. */
export function watchLangs(
  uid: string,
  cb: (langs: Map<TargetLang, LangSettings>) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'users', uid, 'langs'),
    (snap) => {
      const out = new Map<TargetLang, LangSettings>();
      for (const d of snap.docs) {
        if (isLanguageCode(d.id)) out.set(d.id, d.data({ serverTimestamps: 'estimate' }) as LangSettings);
      }
      cb(out);
    },
    onError
  );
}

/**
 * Add a language with default settings. Only call this for a language that is not in the learner's
 * list yet: it writes the whole document, so it would reset the settings of one that exists.
 */
export function startLanguage(uid: string, lang: TargetLang, register: Register = DEFAULT_REGISTER): Promise<void> {
  return setDoc(langRef(uid, lang), {
    register,
    display: DEFAULT_DISPLAY,
    startedAt: serverTimestamp(),
    lastPractisedAt: null,
    updatedAt: serverTimestamp()
  });
}

/** Change a language's settings. The rules validate the whole document, so the unchanged parts are sent again. */
export function updateLangSettings(
  uid: string,
  lang: TargetLang,
  current: LangSettings,
  patch: Partial<Pick<LangSettings, 'register' | 'display'>>
): Promise<void> {
  return setDoc(langRef(uid, lang), {
    register: patch.register ?? current.register,
    display: patch.display ?? current.display,
    startedAt: current.startedAt,
    lastPractisedAt: current.lastPractisedAt,
    updatedAt: serverTimestamp()
  });
}

/** Switch the language the whole app works in. Also remembered on this device so a cold start shows it at once. */
export function setActiveLang(uid: string, profile: Profile, lang: TargetLang): Promise<void> {
  storeActiveLang(lang);
  return updateProfile(uid, { ...profileValues(profile), activeLang: lang });
}

export function readStoredActiveLang(): TargetLang | null {
  try {
    const value = localStorage.getItem(STORED_LANG_KEY);
    return isLanguageCode(value) ? value : null;
  } catch {
    return null;
  }
}

export function storeActiveLang(lang: TargetLang): void {
  try {
    localStorage.setItem(STORED_LANG_KEY, lang);
  } catch {
    // Private browsing can refuse storage. The profile still holds the choice.
  }
}

/**
 * Which language the app opens in. The profile's choice wins, then this device's remembered one,
 * then the most recently practised, then the first one added. Only languages the learner has added
 * count. Null means none has been added yet (first run).
 */
export function resolveActiveLang(profileLang: TargetLang | null, langs: Map<TargetLang, LangSettings>): TargetLang | null {
  if (profileLang && langs.has(profileLang)) return profileLang;
  const stored = readStoredActiveLang();
  if (stored && langs.has(stored)) return stored;
  const ranked = [...langs.entries()].sort(([, a], [, b]) => {
    const pa = a.lastPractisedAt?.toMillis() ?? -1;
    const pb = b.lastPractisedAt?.toMillis() ?? -1;
    if (pa !== pb) return pb - pa;
    return a.startedAt.toMillis() - b.startedAt.toMillis();
  });
  return ranked[0]?.[0] ?? null;
}
