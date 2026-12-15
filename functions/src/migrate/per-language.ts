// The pure part of the per-language migration (Docs/data-model.md, "Migration"). It decides what to
// copy where and has no database code, so it can be unit-tested. The script that reads and writes
// is functions/src/scripts/migrate-per-language.ts.
import { LANGS } from '../config.js';
import type { TargetLang } from '../types.js';

/** Anything with a millisecond value: a Firestore Timestamp fits. */
export interface Ts {
  toMillis(): number;
}

export interface LegacySaved<T extends Ts> {
  id: string;
  /** The raw stored value, not checked. */
  targetLang: unknown;
  savedAt: T | null;
  data: Record<string, unknown>;
}

export interface LegacyReview<T extends Ts> {
  id: string;
  targetLang: unknown;
  cacheKey: unknown;
  at: T | null;
  data: Record<string, unknown>;
}

export interface LegacyProfile {
  defaultTargetLang?: unknown;
  defaultRegister?: unknown;
  show?: { cyrillic?: unknown; transliteration?: unknown; respelling?: unknown } | null;
  activeLang?: unknown;
}

export interface LangDocPlan<T extends Ts> {
  lang: TargetLang;
  register: 'formal' | 'informal';
  display: { nativeScript: boolean; romanisation: boolean; pronunciation: boolean };
  /** The earliest save date in this language, or null when the script should use "now". */
  startedAt: T | null;
  lastPractisedAt: T | null;
}

export interface Plan<T extends Ts> {
  saved: { lang: TargetLang; id: string; data: Record<string, unknown> }[];
  reviews: { lang: TargetLang; id: string; data: Record<string, unknown> }[];
  langDocs: LangDocPlan<T>[];
  /** Set on the profile only when it has none yet. */
  activeLang: TargetLang | null;
  /** Documents whose targetLang is not a supported language. They are reported, never copied. */
  skipped: { kind: 'saved' | 'review'; id: string; targetLang: unknown }[];
}

export function isLang(value: unknown): value is TargetLang {
  return typeof value === 'string' && Object.hasOwn(LANGS, value);
}

const bool = (value: unknown): boolean => (typeof value === 'boolean' ? value : true);

export function planLearner<T extends Ts>(
  profile: LegacyProfile | null,
  saved: readonly LegacySaved<T>[],
  reviews: readonly LegacyReview<T>[]
): Plan<T> {
  const plan: Plan<T> = { saved: [], reviews: [], langDocs: [], activeLang: null, skipped: [] };

  // The latest review of each phrase decides its lastResult.
  const latest = new Map<string, LegacyReview<T>>();
  for (const r of reviews) {
    if (!isLang(r.targetLang)) {
      plan.skipped.push({ kind: 'review', id: r.id, targetLang: r.targetLang });
      continue;
    }
    plan.reviews.push({ lang: r.targetLang, id: r.id, data: r.data });
    if (typeof r.cacheKey !== 'string') continue;
    const slot = `${r.targetLang}|${r.cacheKey}`;
    const before = latest.get(slot);
    if (!before || (r.at?.toMillis() ?? 0) >= (before.at?.toMillis() ?? 0)) latest.set(slot, r);
  }

  for (const s of saved) {
    if (!isLang(s.targetLang)) {
      plan.skipped.push({ kind: 'saved', id: s.id, targetLang: s.targetLang });
      continue;
    }
    const last = latest.get(`${s.targetLang}|${s.id}`);
    const result = last?.data.result;
    const data = { ...s.data };
    if (data.lastResult === undefined) data.lastResult = result === 'got_it' || result === 'not_yet' ? result : null;
    plan.saved.push({ lang: s.targetLang, id: s.id, data });
  }

  // A language document for every language that has data, plus the old default language.
  const langs = new Set<TargetLang>([...plan.saved.map((s) => s.lang), ...plan.reviews.map((r) => r.lang)]);
  if (isLang(profile?.defaultTargetLang)) langs.add(profile.defaultTargetLang);
  const register = profile?.defaultRegister === 'informal' ? 'informal' : 'formal';
  const show = profile?.show ?? {};
  for (const lang of langs) {
    let startedAt: T | null = null;
    for (const s of saved) {
      if (s.targetLang === lang && s.savedAt && (!startedAt || s.savedAt.toMillis() < startedAt.toMillis())) startedAt = s.savedAt;
    }
    let lastPractisedAt: T | null = null;
    for (const r of reviews) {
      if (r.targetLang === lang && r.at && (!lastPractisedAt || r.at.toMillis() > lastPractisedAt.toMillis())) lastPractisedAt = r.at;
    }
    plan.langDocs.push({
      lang,
      register,
      display: { nativeScript: bool(show.cyrillic), romanisation: bool(show.transliteration), pronunciation: bool(show.respelling) },
      startedAt,
      lastPractisedAt
    });
  }
  plan.langDocs.sort((a, b) => a.lang.localeCompare(b.lang));

  if (!isLang(profile?.activeLang)) {
    if (isLang(profile?.defaultTargetLang)) plan.activeLang = profile.defaultTargetLang;
    else plan.activeLang = plan.langDocs[0]?.lang ?? null;
  }
  return plan;
}
