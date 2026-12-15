import { Timestamp, doc, onSnapshot, serverTimestamp, setDoc, type Unsubscribe } from 'firebase/firestore';
import { db } from './firebase';
import { isLanguageCode } from './languages';
import type { Profile } from '../types';

export type ProfileValues = Omit<Profile, 'updatedAt'>;

export const DEFAULT_PROFILE: ProfileValues = {
  learnerName: '',
  slowRate: 0.8,
  activeLang: null
};

/**
 * Live profile. A person who has never saved settings gets the defaults. The legacy fields an older
 * copy of the app wrote (defaultTargetLang, defaultRegister, show) are ignored: the migration script
 * copies them into the per-language settings.
 */
export function watchProfile(uid: string, cb: (p: Profile) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      const stored = snap.exists() ? (snap.data() as Partial<Record<keyof Profile, unknown>>) : {};
      cb({
        learnerName: typeof stored.learnerName === 'string' ? stored.learnerName : DEFAULT_PROFILE.learnerName,
        slowRate: typeof stored.slowRate === 'number' ? stored.slowRate : DEFAULT_PROFILE.slowRate,
        activeLang: isLanguageCode(stored.activeLang) ? stored.activeLang : null,
        updatedAt: stored.updatedAt instanceof Timestamp ? stored.updatedAt : Timestamp.now()
      });
    },
    () => cb({ ...DEFAULT_PROFILE, updatedAt: Timestamp.now() })
  );
}

/** Write the whole profile: the security rules validate the complete document, not a patch. */
export function updateProfile(uid: string, next: ProfileValues): Promise<void> {
  const { activeLang, ...rest } = next;
  // activeLang is left out until a language is chosen, because the rules only accept a real language code.
  return setDoc(doc(db, 'users', uid), { ...rest, ...(activeLang ? { activeLang } : {}), updatedAt: serverTimestamp() });
}

/** The editable part of a profile, without the server timestamp. */
export function profileValues(p: Profile): ProfileValues {
  const { updatedAt: _ignored, ...values } = p;
  void _ignored;
  return values;
}
