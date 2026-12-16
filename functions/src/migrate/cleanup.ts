// The pure part of the legacy-data cleanup (Docs/features/26.12.16-legacy-data-cleanup.md). It decides
// which old documents are safe to delete and has no database code, so it can be unit-tested. The script
// that reads and deletes is functions/src/scripts/cleanup-legacy.ts.
import type { TargetLang } from '../types.js';
import { isLang } from './per-language.js';

export type LegacyCollection = 'saved' | 'reviews';

export interface LegacyDoc {
  collection: LegacyCollection;
  id: string;
  /** The raw stored value, not checked. */
  targetLang: unknown;
}

export interface CleanupPlan {
  /** Documents whose copy at the new path exists: safe to delete. */
  deletable: { collection: LegacyCollection; id: string; lang: TargetLang }[];
  /** Documents that must never be deleted. Any entry blocks the whole learner. */
  blocked: { collection: LegacyCollection; id: string; reason: 'unsupported-language' | 'no-copy' }[];
}

export function planCleanup(
  legacy: readonly LegacyDoc[],
  existsAtNew: (collection: LegacyCollection, lang: TargetLang, id: string) => boolean
): CleanupPlan {
  const plan: CleanupPlan = { deletable: [], blocked: [] };
  for (const d of legacy) {
    if (!isLang(d.targetLang)) {
      plan.blocked.push({ collection: d.collection, id: d.id, reason: 'unsupported-language' });
    } else if (!existsAtNew(d.collection, d.targetLang, d.id)) {
      plan.blocked.push({ collection: d.collection, id: d.id, reason: 'no-copy' });
    } else {
      plan.deletable.push({ collection: d.collection, id: d.id, lang: d.targetLang });
    }
  }
  return plan;
}

export const LEGACY_PROFILE_FIELDS = ['defaultTargetLang', 'defaultRegister', 'show'] as const;

/** The legacy profile fields a stored profile still carries. */
export function legacyProfileFieldsPresent(profile: Record<string, unknown> | null): string[] {
  if (!profile) return [];
  return LEGACY_PROFILE_FIELDS.filter((f) => Object.hasOwn(profile, f));
}
