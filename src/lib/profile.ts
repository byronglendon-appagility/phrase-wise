import { Timestamp, doc, onSnapshot, serverTimestamp, setDoc, type Unsubscribe } from 'firebase/firestore';
import { db } from './firebase';
import type { Profile } from '../types';

export type ProfileValues = Omit<Profile, 'updatedAt'>;

export const DEFAULT_PROFILE: ProfileValues = {
  learnerName: '',
  defaultTargetLang: 'ru',
  defaultRegister: 'formal',
  slowRate: 0.8,
  show: { cyrillic: true, transliteration: true, respelling: true }
};

/** Live profile. A person who has never saved settings gets the defaults. */
export function watchProfile(uid: string, cb: (p: Profile) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      const stored = snap.exists() ? (snap.data() as Partial<Profile>) : {};
      cb({
        ...DEFAULT_PROFILE,
        ...stored,
        show: { ...DEFAULT_PROFILE.show, ...stored.show },
        updatedAt: stored.updatedAt ?? Timestamp.now()
      });
    },
    () => cb({ ...DEFAULT_PROFILE, updatedAt: Timestamp.now() })
  );
}

/** Write the whole profile: the security rules validate the complete document, not a patch. */
export function updateProfile(uid: string, next: ProfileValues): Promise<void> {
  return setDoc(doc(db, 'users', uid), { ...next, updatedAt: serverTimestamp() });
}

/** The editable part of a profile, without the server timestamp. */
export function profileValues(p: Profile): ProfileValues {
  const { updatedAt: _ignored, ...values } = p;
  void _ignored;
  return values;
}
