import { useEffect, useRef, useState, type ReactNode } from 'react';
import BrandWordmark from '../components/BrandWordmark';
import ErrorNote from '../components/ErrorNote';
import { BackIcon } from '../components/icons';
import InstallSheet from '../components/InstallSheet';
import { brand } from '../lib/brand';
import { signOutUser } from '../lib/firebase';
import { useInstall } from '../lib/installPrompt';
import { WISPR_FLOW_URL } from '../lib/links';
import { LANGUAGES } from '../lib/languages';
import { updateLangSettings } from '../lib/langs';
import { profileValues, updateProfile, type ProfileValues } from '../lib/profile';
import { NORMAL_RATE_MAX, NORMAL_RATE_MIN } from '../lib/rates';
import { DEFAULT_SPEAKER } from '../lib/speaker';
import type { DisplaySettings, LangSettings, Profile, Register, SpeakerGender, TargetLang } from '../types';

interface Props {
  uid: string;
  profile: Profile;
  /** The active language and its settings. The first group below belongs to it. */
  lang: TargetLang;
  settings: LangSettings;
  onBack: () => void;
}

/** What a card can show by default, in this language's own terms. Rows that do not apply to the language are left out. */
function displayRows(lang: TargetLang): { field: keyof DisplaySettings; label: string }[] {
  const info = LANGUAGES[lang];
  const rows: { field: keyof DisplaySettings; label: string }[] = [];
  if (info.hasNativeScript) rows.push({ field: 'nativeScript', label: info.nativeScriptLabel });
  if (info.hasRomanisation) rows.push({ field: 'romanisation', label: info.romanisationLabel });
  rows.push({ field: 'pronunciation', label: 'Pronunciation help' });
  return rows;
}

export default function SettingsScreen({ uid, profile, lang, settings, onBack }: Props): ReactNode {
  const [name, setName] = useState(profile.learnerName);
  const [normal, setNormal] = useState(profile.normalRate);
  const [rate, setRate] = useState(profile.slowRate);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const { installed, canPrompt, browser, install } = useInstall();
  const [stepsOpen, setStepsOpen] = useState(false);
  const savedTimer = useRef<number | undefined>(undefined);
  const current = profileValues(profile);
  const info = LANGUAGES[lang];

  useEffect(() => () => window.clearTimeout(savedTimer.current), []);

  /** Run a write and show "Saved" or the failure note. */
  async function run(write: () => Promise<void>): Promise<void> {
    setFailed(false);
    setSaved(false);
    try {
      await write();
      setSaved(true);
      window.clearTimeout(savedTimer.current);
      savedTimer.current = window.setTimeout(() => setSaved(false), 2000);
    } catch {
      setFailed(true);
    }
  }

  const saveProfile = (next: ProfileValues): Promise<void> => run(() => updateProfile(uid, next));
  const saveLang = (patch: Partial<Pick<LangSettings, 'register' | 'display'>>): Promise<void> =>
    run(() => updateLangSettings(uid, lang, settings, patch));

  return (
    <section className="space-y-6">
      <div className="flex items-center gap-1">
        <button type="button" onClick={onBack} aria-label="Back" className="-ml-2 flex size-11 items-center justify-center rounded-lg">
          <BackIcon />
        </button>
        <h1 className="text-2xl font-semibold">Settings</h1>
      </div>
      <p role="status" className="min-h-5 text-sm text-success">
        {saved ? 'Saved' : ''}
      </p>
      {failed && <ErrorNote>That did not save. Please try again.</ErrorNote>}

      <div className="space-y-6">
        <h2 className="text-lg font-semibold">{info.englishName} settings</h2>

        <div className="space-y-2">
          <span className="block font-medium">Show by default</span>
          {displayRows(lang).map(({ field, label }) => (
            <label key={field} className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                checked={settings.display[field]}
                onChange={(e) => void saveLang({ display: { ...settings.display, [field]: e.target.checked } })}
                className="size-5 accent-primary"
              />
              {label}
            </label>
          ))}
        </div>

        <div className="space-y-2">
          <span className="block font-medium">Default register</span>
          <p className="text-sm text-muted">
            Formal uses {info.registers.formal}. Informal ({info.registers.informal}) is made only when you ask for it.
          </p>
          <div role="radiogroup" aria-label="Register" className="flex gap-2">
            {(['formal', 'informal'] as const satisfies readonly Register[]).map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={settings.register === r}
                onClick={() => void saveLang({ register: r })}
                className={
                  settings.register === r
                    ? 'min-h-11 flex-1 rounded-lg border border-primary bg-primary-soft px-4 font-medium text-primary'
                    : 'min-h-11 flex-1 rounded-lg border border-line-strong px-4'
                }
              >
                <span className="capitalize">{r}</span> ({info.registers[r]})
              </button>
            ))}
          </div>
        </div>

        {info.gendered && (
          <div className="space-y-2">
            <span className="block font-medium">Who is speaking</span>
            <p className="text-sm text-muted">
              {info.englishName} changes some verbs and adjectives to match the speaker. Phrases you have already saved keep
              their form.
            </p>
            <div role="radiogroup" aria-label="Who is speaking" className="flex gap-2">
              {(['female', 'male'] as const satisfies readonly SpeakerGender[]).map((g) => {
                const chosen = (profile.speakerGender ?? DEFAULT_SPEAKER) === g;
                return (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={chosen}
                    onClick={() => void saveProfile({ ...current, speakerGender: g })}
                    className={
                      chosen
                        ? 'min-h-11 flex-1 rounded-lg border border-primary bg-primary-soft px-4 font-medium text-primary'
                        : 'min-h-11 flex-1 rounded-lg border border-line-strong px-4'
                    }
                  >
                    <span className="capitalize">{g}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-6 border-t border-line pt-6">
        <h2 className="text-lg font-semibold">App settings</h2>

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
              if (trimmed !== profile.learnerName) void saveProfile({ ...current, learnerName: trimmed });
            }}
            className="w-full rounded-lg border border-line-strong bg-surface p-3"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="normal-rate" className="block font-medium">
            Normal speed: {normal.toFixed(2)}x
          </label>
          <input
            id="normal-rate"
            type="range"
            min={NORMAL_RATE_MIN}
            max={NORMAL_RATE_MAX}
            step={0.05}
            value={normal}
            onChange={(e) => setNormal(Number(e.target.value))}
            // Save when the slider is let go, not on every step of the drag.
            onPointerUp={() => void saveProfile({ ...current, normalRate: normal })}
            onKeyUp={() => void saveProfile({ ...current, normalRate: normal })}
            className="w-full accent-primary"
          />
          <p className="text-sm text-muted">How fast Play sounds. Lower is slower.</p>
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
            onPointerUp={() => void saveProfile({ ...current, slowRate: rate })}
            onKeyUp={() => void saveProfile({ ...current, slowRate: rate })}
            className="w-full accent-primary"
          />
        </div>

        <div className="space-y-2">
          <p className="font-medium">Voice typing</p>
          <p className="text-sm text-muted">
            Dictate your English phrase instead of typing it. Wispr Flow is a separate app from another company, with its
            own privacy terms.
          </p>
          <a href={WISPR_FLOW_URL} target="_blank" rel="noopener noreferrer" className="inline-block min-h-11 py-2 text-primary underline">
            Get Wispr Flow
          </a>
        </div>

        {!installed && (
          <div className="space-y-2">
            <p className="font-medium">Install the app</p>
            <p className="text-sm text-muted">Add {brand.appName} to your home screen. It opens like an app.</p>
            <button
              type="button"
              onClick={() => (canPrompt ? void install() : setStepsOpen(true))}
              className="min-h-11 rounded-lg border border-line-strong px-4 font-medium"
            >
              Install
            </button>
            <InstallSheet open={stepsOpen} onClose={() => setStepsOpen(false)} browser={browser} />
          </div>
        )}

        <button type="button" onClick={() => void signOutUser()} className="min-h-11 text-primary underline">
          Sign out
        </button>
      </div>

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
