import { Timestamp, doc, onSnapshot, serverTimestamp, setDoc, type Unsubscribe } from 'firebase/firestore';
import { db } from './firebase';
import { isLanguageCode } from './languages';
import { DEFAULT_NORMAL_RATE, readNormalRate } from './rates';
import type { Profile, SpeakerGender } from '../types';

export type ProfileValues = Omit<Profile, 'updatedAt'>;

export const DEFAULT_PROFILE: ProfileValues = {
  learnerName: '',
  slowRate: 0.8,
  normalRate: DEFAULT_NORMAL_RATE,
  activeLang: null,
  speakerGender: null
};

function isSpeakerGender(v: unknown): v is SpeakerGender {
  return v === 'female' || v === 'male';
}

/** Live profile. A person who has never saved settings gets the defaults. */
export function watchProfile(uid: string, cb: (p: Profile) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      const stored = snap.exists() ? (snap.data() as Partial<Record<keyof Profile, unknown>>) : {};
      cb({
        learnerName: typeof stored.learnerName === 'string' ? stored.learnerName : DEFAULT_PROFILE.learnerName,
        slowRate: typeof stored.slowRate === 'number' ? stored.slowRate : DEFAULT_PROFILE.slowRate,
        normalRate: readNormalRate(stored.normalRate),
        activeLang: isLanguageCode(stored.activeLang) ? stored.activeLang : null,
        speakerGender: isSpeakerGender(stored.speakerGender) ? stored.speakerGender : null,
        updatedAt: stored.updatedAt instanceof Timestamp ? stored.updatedAt : Timestamp.now()
      });
    },
    () => cb({ ...DEFAULT_PROFILE, updatedAt: Timestamp.now() })
  );
}

/** Write the whole profile: the security rules validate the complete document, not a patch. */
export function updateProfile(uid: string, next: ProfileValues): Promise<void> {
  const { activeLang, speakerGender, ...rest } = next;
  // activeLang and speakerGender are left out until chosen, because the rules only accept a real value.
  return setDoc(doc(db, 'users', uid), {
    ...rest,
    ...(activeLang ? { activeLang } : {}),
    ...(speakerGender ? { speakerGender } : {}),
    updatedAt: serverTimestamp()
  });
}

/** The editable part of a profile, without the server timestamp. */
export function profileValues(p: Profile): ProfileValues {
  const { updatedAt: _ignored, ...values } = p;
  void _ignored;
  return values;
}
