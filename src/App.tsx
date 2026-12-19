import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import Banners from './components/Banners';
import Header from './components/Header';
import LanguageSheet from './components/LanguageSheet';
import TabBar, { type Tab } from './components/TabBar';
import Toast, { type ToastData } from './components/Toast';
import { cacheMissingClips } from './lib/audio';
import { armExitGuard, dropLayer, pushLayer } from './lib/backStack';
import { brand } from './lib/brand';
import { initAuth } from './lib/firebase';
import { languageName } from './lib/languages';
import { resolveActiveLang, setActiveLang, startLanguage, storeActiveLang, watchLangs } from './lib/langs';
import { watchLibrary } from './lib/library';
import { watchProfile } from './lib/profile';
import { playbackRates } from './lib/rates';
import LibraryScreen from './screens/LibraryScreen';
import Onboarding from './screens/Onboarding';
import PracticeScreen from './screens/PracticeScreen';
import SayScreen from './screens/SayScreen';
import SettingsScreen from './screens/SettingsScreen';
import SignIn from './screens/SignIn';
import type { LangSettings, Profile, SavedPhrase, TargetLang } from './types';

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

let nextToastId = 1;

/** Everything after sign-in. One live profile, the learner's languages and the active language's library are shared by all the screens. */
function Signed({ uid }: { uid: string }): ReactNode {
  const [tab, setTab] = useState<Tab>('say');
  const [profile, setProfile] = useState<Profile | null>(null);
  // null means "not answered yet", so first run (an empty map) can be told from still loading.
  const [langs, setLangs] = useState<Map<TargetLang, LangSettings> | null>(null);
  const [langsError, setLangsError] = useState(false);
  // The library is kept with the language it was read for, so a switch never shows the old language's phrases for a frame.
  const [libState, setLibState] = useState<{ lang: TargetLang; items: SavedPhrase[] } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [practiceRunning, setPracticeRunning] = useState(false);
  const [story, setStory] = useState<TargetLang | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  // The back-stack layer for "off the Say tab". Say is the root, so Back from any other tab goes there.
  const tabLayer = useRef<number | null>(null);
  // The layer for the Settings page, which sits on top of whichever tab is open.
  const settingsLayer = useRef<number | null>(null);
  const autoStarted = useRef(false);
  // Removes the "Press Back again to exit" guard. Null in a browser tab, where there is none.
  const exitGuard = useRef<(() => void) | null>(null);

  useEffect(() => watchProfile(uid, setProfile), [uid]);
  useEffect(
    () =>
      watchLangs(
        uid,
        setLangs,
        (err) => {
          console.error('Could not read the languages', err);
          setLangsError(true);
        }
      ),
    [uid]
  );

  const activeLang = profile && langs ? resolveActiveLang(profile.activeLang, langs) : null;
  const settings = activeLang && langs ? langs.get(activeLang) : undefined;

  // Remember the language on this device so the next cold start opens in it before the data arrives.
  useEffect(() => {
    if (activeLang) storeActiveLang(activeLang);
  }, [activeLang]);

  useEffect(() => {
    if (!activeLang) return;
    return watchLibrary(
      uid,
      activeLang,
      (items) => setLibState({ lang: activeLang, items }),
      (err) => console.error('Could not read the library', err)
    );
  }, [uid, activeLang]);
  const library = libState?.lang === activeLang ? libState.items : [];

  // A brand with a default language skips the picker: a learner with no languages is started in it.
  useEffect(() => {
    const first = brand.defaultLanguage;
    if (!profile || !langs || langs.size > 0 || !first || autoStarted.current) return;
    autoStarted.current = true;
    startLanguage(uid, first)
      .then(() => setActiveLang(uid, profile, first))
      .catch((err: unknown) => {
        autoStarted.current = false;
        console.error('Could not start the default language', err);
      });
  }, [uid, profile, langs]);

  // Saved clips are kept on the device so they play offline. Anything missing is fetched here,
  // whichever tab is open, whenever the library changes while there is a connection.
  useEffect(() => {
    void cacheMissingClips(library.map((item) => item.audioPath));
  }, [library]);

  // Signing out unmounts this component; take its history entries with it. The refs are still null on
  // StrictMode's simulated unmount, so that pass does nothing.
  useEffect(
    () => () => {
      if (settingsLayer.current !== null) dropLayer(settingsLayer.current);
      if (tabLayer.current !== null) dropLayer(tabLayer.current);
    },
    []
  );

  const dismissToast = useCallback(() => setToast(null), []);
  const showToast = useCallback((next: Omit<ToastData, 'id'>): void => {
    setToast((old) => {
      // A toast that is replaced still owes its follow-up (for example dropping a removed clip's offline copy).
      old?.onExpire?.();
      return { ...next, id: nextToastId++ };
    });
  }, []);

  // In the installed app, the first Back from the bottom screen warns instead of closing the app. This is
  // armed before any other layer is pushed, so it sits underneath all of them. Signing out removes it.
  useEffect(() => {
    exitGuard.current = armExitGuard(() => showToast({ message: 'Press Back again to exit', ms: 2500 }));
    return () => {
      exitGuard.current?.();
      exitGuard.current = null;
    };
  }, [showToast]);

  function closeSettings(): void {
    if (settingsLayer.current !== null) {
      dropLayer(settingsLayer.current);
      settingsLayer.current = null;
    }
    setSettingsOpen(false);
  }

  function openSettings(): void {
    if (settingsLayer.current !== null) return;
    settingsLayer.current = pushLayer(() => {
      settingsLayer.current = null;
      setSettingsOpen(false);
    });
    setSettingsOpen(true);
  }

  function changeTab(next: Tab): void {
    closeSettings();
    if (next === 'say') {
      if (tabLayer.current !== null) {
        dropLayer(tabLayer.current); // also drops a practice session layer sitting above it
        tabLayer.current = null;
      }
    } else if (tabLayer.current === null) {
      // Only the first step away from Say adds a history entry, so hopping between other
      // tabs does not make Back retrace every one of them.
      tabLayer.current = pushLayer(() => {
        tabLayer.current = null;
        setTab('say');
      });
    }
    setTab(next);
  }

  async function switchTo(lang: TargetLang): Promise<void> {
    if (!profile) return;
    setSheetOpen(false);
    try {
      await setActiveLang(uid, profile, lang);
      showToast({ message: `Now learning ${languageName(lang)}` });
    } catch {
      showToast({ message: 'That did not save. Please try again.' });
    }
  }

  async function addLanguage(lang: TargetLang): Promise<void> {
    if (!profile) return;
    setSheetOpen(false);
    try {
      await startLanguage(uid, lang);
      await setActiveLang(uid, profile, lang);
      showToast({ message: `Now learning ${languageName(lang)}` });
    } catch {
      showToast({ message: 'That did not save. Please try again.' });
    }
  }

  if (langsError) {
    return <p className="p-6 text-muted">Could not load your languages. Check your connection and reload.</p>;
  }
  if (!profile || !langs) {
    return <p className="p-6 text-muted">Loading...</p>;
  }

  // First run: no language yet, or the line shown right after picking one.
  if (!activeLang || story) {
    if (!story && brand.defaultLanguage) return <p className="p-6 text-muted">Loading...</p>;
    return (
      <Onboarding
        uid={uid}
        profile={profile}
        offered={brand.languages}
        chosen={story}
        onChosen={setStory}
        onContinue={() => {
          setStory(null);
          setTab('say');
        }}
      />
    );
  }
  if (!settings) {
    return <p className="p-6 text-muted">Loading...</p>;
  }

  return (
    <>
      <Header lang={activeLang} onOpenLanguages={() => setSheetOpen(true)} onOpenSettings={openSettings} />
      <main className="mx-auto max-w-2xl p-4 pb-24">
        {settingsOpen && (
          <SettingsScreen uid={uid} profile={profile} lang={activeLang} settings={settings} onBack={closeSettings} />
        )}
        {/* The screens stay mounted under Settings, and the Say screen under the other tabs, so a result or a
            practice session is still there when you come back. A new key on a language switch discards all of it. */}
        <div hidden={settingsOpen || tab !== 'say'}>
          <SayScreen
            key={activeLang}
            uid={uid}
            lang={activeLang}
            profile={profile}
            settings={settings}
            library={library}
            libraryReady={libState?.lang === activeLang}
            showToast={showToast}
          />
        </div>
        {tab === 'library' && (
          <div hidden={settingsOpen}>
            <LibraryScreen
              key={activeLang}
              uid={uid}
              lang={activeLang}
              library={library}
              rates={playbackRates(profile)}
              display={settings.display}
              showToast={showToast}
              onGoSay={() => changeTab('say')}
            />
          </div>
        )}
        {tab === 'practice' && (
          <div hidden={settingsOpen}>
            <PracticeScreen
              key={activeLang}
              uid={uid}
              lang={activeLang}
              rates={playbackRates(profile)}
              display={settings.display}
              library={library}
              onSessionChange={setPracticeRunning}
            />
          </div>
        )}
      </main>
      <TabBar active={tab} onChange={changeTab} />
      <LanguageSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        langs={langs}
        active={activeLang}
        offered={brand.languages}
        practiceRunning={practiceRunning}
        onSelect={(lang) => void switchTo(lang)}
        onAdd={(lang) => void addLanguage(lang)}
      />
      <Toast toast={toast} onDismiss={dismissToast} />
    </>
  );
}
