import { useEffect, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import Banners from './components/Banners';
import TabBar, { type Tab } from './components/TabBar';
import { cacheMissingClips } from './lib/audio';
import { initAuth } from './lib/firebase';
import { watchLibrary } from './lib/library';
import { watchProfile } from './lib/profile';
import LibraryScreen from './screens/LibraryScreen';
import PhraseScreen from './screens/PhraseScreen';
import PracticeScreen from './screens/PracticeScreen';
import SettingsScreen from './screens/SettingsScreen';
import SignIn from './screens/SignIn';
import StarterScreen from './screens/StarterScreen';
import type { Profile, SavedPhrase } from './types';

export default function App(): ReactNode {
  // undefined means "still checking", null means "signed out".
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => initAuth(setUser), []);

  // The banners (and the service worker registration inside them) live above the sign-in
  // check, so the app is installed and kept for offline use even before anyone signs in.
  return (
    <>
      <Banners />
      {user === undefined ? (
        <p className="p-6 text-muted">Loading...</p>
      ) : user === null ? (
        <SignIn />
      ) : (
        <Signed uid={user.uid} />
      )}
    </>
  );
}

/** Everything after sign-in. One live profile and one live library are shared by all the screens. */
function Signed({ uid }: { uid: string }): ReactNode {
  const [tab, setTab] = useState<Tab>('phrase');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [library, setLibrary] = useState<SavedPhrase[]>([]);

  useEffect(() => watchProfile(uid, setProfile), [uid]);
  useEffect(
    () => watchLibrary(uid, setLibrary, (err) => console.error('Could not read the library', err)),
    [uid]
  );

  // Saved clips are kept on the device so they play offline. Anything missing is fetched here,
  // whichever tab is open, whenever the library changes while there is a connection.
  useEffect(() => {
    void cacheMissingClips(library.map((item) => item.audioPath));
  }, [library]);

  if (!profile) {
    return <p className="p-6 text-muted">Loading...</p>;
  }

  return (
    <>
      <main className="mx-auto max-w-2xl p-4 pb-24">
        {/* The Phrase screen stays mounted so a result is still there when you come back to it. */}
        <div hidden={tab !== 'phrase'}>
          <PhraseScreen uid={uid} profile={profile} library={library} />
        </div>
        {tab === 'starter' && <StarterScreen uid={uid} profile={profile} library={library} />}
        {tab === 'library' && <LibraryScreen uid={uid} profile={profile} library={library} />}
        {tab === 'practice' && <PracticeScreen uid={uid} profile={profile} library={library} />}
        {tab === 'settings' && <SettingsScreen uid={uid} profile={profile} />}
      </main>
      <TabBar active={tab} onChange={setTab} />
    </>
  );
}
