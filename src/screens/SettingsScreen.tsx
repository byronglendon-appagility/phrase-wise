import { useEffect, useRef, useState, type ReactNode } from 'react';
import BrandWordmark from '../components/BrandWordmark';
import ErrorNote from '../components/ErrorNote';
import LangToggle from '../components/LangToggle';
import { brand } from '../lib/brand';
import { signOutUser } from '../lib/firebase';
import { profileValues, updateProfile, type ProfileValues } from '../lib/profile';
import type { Profile, Register } from '../types';

interface Props {
  uid: string;
  profile: Profile;
}

export default function SettingsScreen({ uid, profile }: Props): ReactNode {
  const [name, setName] = useState(profile.learnerName);
  const [rate, setRate] = useState(profile.slowRate);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const savedTimer = useRef<number | undefined>(undefined);
  const current = profileValues(profile);

  useEffect(() => () => window.clearTimeout(savedTimer.current), []);

  async function save(next: ProfileValues): Promise<void> {
    setFailed(false);
    setSaved(false);
    try {
      await updateProfile(uid, next);
      setSaved(true);
      window.clearTimeout(savedTimer.current);
      savedTimer.current = window.setTimeout(() => setSaved(false), 2000);
    } catch {
      setFailed(true);
    }
  }

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <p role="status" className="min-h-5 text-sm text-success">
        {saved ? 'Saved' : ''}
      </p>
      {failed && <ErrorNote>That did not save. Please try again.</ErrorNote>}

      <div className="space-y-2">
        <label htmlFor="learner-name" className="block font-medium">
          Your name
        </label>
        <p className="text-sm text-muted">Used for the "My name is..." starter phrase.</p>
        <input
          id="learner-name"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            const trimmed = name.trim();
            if (trimmed !== profile.learnerName) void save({ ...current, learnerName: trimmed });
          }}
          className="w-full rounded-lg border border-line-strong bg-surface p-3"
        />
      </div>

      <div className="space-y-2">
        <span className="block font-medium">Default language</span>
        <LangToggle value={profile.defaultTargetLang} onChange={(l) => void save({ ...current, defaultTargetLang: l })} />
      </div>

      <div className="space-y-2">
        <span className="block font-medium">Default register</span>
        <p className="text-sm text-muted">Formal uses вы and Sie. Informal is made only when you ask for it.</p>
        <div role="radiogroup" aria-label="Register" className="flex gap-2">
          {(['formal', 'informal'] as const satisfies readonly Register[]).map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={profile.defaultRegister === r}
              onClick={() => void save({ ...current, defaultRegister: r })}
              className={
                profile.defaultRegister === r
                  ? 'min-h-11 flex-1 rounded-lg bg-primary px-4 font-medium capitalize text-on-primary'
                  : 'min-h-11 flex-1 rounded-lg border border-line-strong px-4 capitalize'
              }
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="slow-rate" className="block font-medium">
          Slow speed: {rate.toFixed(2)}x
        </label>
        <input
          id="slow-rate"
          type="range"
          min={0.5}
          max={1}
          step={0.05}
          value={rate}
          onChange={(e) => setRate(Number(e.target.value))}
          // Save when the slider is let go, not on every step of the drag.
          onPointerUp={() => void save({ ...current, slowRate: rate })}
          onKeyUp={() => void save({ ...current, slowRate: rate })}
          className="w-full accent-primary"
        />
      </div>

      <div className="space-y-2">
        <span className="block font-medium">Show by default</span>
        {(
          [
            ['cyrillic', 'Russian letters'],
            ['transliteration', 'Latin letters for Russian'],
            ['respelling', 'Pronunciation help']
          ] as const
        ).map(([field, label]) => (
          <label key={field} className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              checked={profile.show[field]}
              onChange={(e) => void save({ ...current, show: { ...current.show, [field]: e.target.checked } })}
              className="size-5 accent-primary"
            />
            {label}
          </label>
        ))}
      </div>

      <button type="button" onClick={() => void signOutUser()} className="min-h-11 text-primary underline">
        Sign out
      </button>

      <div className="space-y-2 border-t border-line pt-6">
        <BrandWordmark className="h-12 w-auto" />
        <p className="text-sm text-muted">{brand.tagline}</p>
        <p className="text-sm text-muted">Translations and audio are machine-generated. Check important phrases.</p>
        <a href="/privacy.html" target="_blank" rel="noopener" className="inline-block min-h-11 py-2 text-sm text-primary underline">
          Privacy
        </a>
      </div>
    </section>
  );
}
