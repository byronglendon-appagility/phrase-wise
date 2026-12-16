// Deletes the legacy flat library and review history, and the legacy profile fields, once the
// per-language copies exist (Docs/features/26.12.16-legacy-data-cleanup.md). One-off.
//
//   npm --prefix functions run cleanup-legacy                       (dry run: shows the plan, writes nothing)
//   npm --prefix functions run cleanup-legacy -- --apply            (backup, delete, strip, verify)
//   ... -- --apply --backup-dir /some/folder                        (default: ~/da-govorit-backups)
//
// It only deletes a legacy document whose copy already exists at its new path. A learner with any
// document that has no copy, or no supported language, is skipped entirely and the run exits 1.
// Against production it must run as the phrase-api service account (see PROJECT.md, Stack rules).
// Against the emulator (FIRESTORE_EMULATOR_HOST set) it needs no credentials.
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, Timestamp, getFirestore, type DocumentReference } from 'firebase-admin/firestore';
import { PROJECT_ID } from '../config.js';
import type { TargetLang } from '../types.js';
import { legacyProfileFieldsPresent, planCleanup, type LegacyCollection, type LegacyDoc } from '../migrate/cleanup.js';

const REQUIRED_IDENTITY = 'phrase-api@phrase-wise.iam.gserviceaccount.com';

function requireIdentity(): void {
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    console.log(`Using the Firestore emulator at ${process.env.FIRESTORE_EMULATOR_HOST}, project ${PROJECT_ID}.`);
    return;
  }
  const file = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  let url = '';
  try {
    if (file) {
      const d = JSON.parse(readFileSync(file, 'utf8')) as { service_account_impersonation_url?: string };
      url = d.service_account_impersonation_url ?? '';
    }
  } catch {
    // fall through to the refusal below
  }
  if (!url.includes(REQUIRED_IDENTITY)) {
    console.error(
      `Refusing to run. These credentials do not impersonate ${REQUIRED_IDENTITY}.\n` +
        'Use the isolated config folder described in PROJECT.md (Stack rules):\n' +
        '  CLOUDSDK_CONFIG=$HOME/.config/gcloud-phrase-wise\n' +
        '  GOOGLE_APPLICATION_CREDENTIALS=$HOME/.config/gcloud-phrase-wise/application_default_credentials.json'
    );
    process.exit(1);
  }
  console.log(`Running as ${REQUIRED_IDENTITY}, project ${PROJECT_ID}.`);
}

/** Firestore values to plain JSON: Timestamps become ISO strings. */
function toJson(v: unknown): unknown {
  if (v instanceof Timestamp) return v.toDate().toISOString();
  if (Array.isArray(v)) return v.map(toJson);
  if (typeof v === 'object' && v !== null) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toJson(x)]));
  }
  return v;
}

interface BackupDoc {
  path: string;
  data: unknown;
}

interface Learner {
  uid: string;
  userPath: string;
  legacy: { ref: DocumentReference; doc: LegacyDoc }[];
  fields: string[];
  deletable: DocumentReference[];
  blocked: number;
  profileData: Record<string, unknown> | null;
  backup: BackupDoc[];
}

function backupDir(): string {
  const i = process.argv.indexOf('--backup-dir');
  const given = i >= 0 ? process.argv[i + 1] : undefined;
  return given ?? join(homedir(), 'da-govorit-backups');
}

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  requireIdentity();
  initializeApp({ projectId: PROJECT_ID });
  const db = getFirestore();
  console.log(apply ? 'APPLY: backing up, then deleting.' : 'DRY RUN: nothing will be written or deleted. Add --apply to run it.');

  const learners: Learner[] = [];
  const users = await db.collection('users').listDocuments();
  console.log(`${users.length} learners.`);

  for (const userRef of users) {
    const [profileSnap, savedSnap, reviewsSnap] = await Promise.all([
      userRef.get(),
      userRef.collection('saved').get(),
      userRef.collection('reviews').get()
    ]);
    const legacy: Learner['legacy'] = [
      ...savedSnap.docs.map((d) => ({ ref: d.ref, doc: { collection: 'saved' as const, id: d.id, targetLang: d.get('targetLang') as unknown } })),
      ...reviewsSnap.docs.map((d) => ({ ref: d.ref, doc: { collection: 'reviews' as const, id: d.id, targetLang: d.get('targetLang') as unknown } }))
    ];
    const profileData = profileSnap.exists ? (profileSnap.data() as Record<string, unknown>) : null;
    const fields = legacyProfileFieldsPresent(profileData);

    // Look up the copy of every document that has a supported language.
    const newRef = (c: LegacyCollection, lang: TargetLang, id: string): DocumentReference =>
      userRef.collection('langs').doc(lang).collection(c).doc(id);
    const supported = legacy.filter((l) => l.doc.targetLang === 'ru' || l.doc.targetLang === 'de');
    const copyRefs = supported.map((l) => newRef(l.doc.collection, l.doc.targetLang as TargetLang, l.doc.id));
    const copySnaps = copyRefs.length ? await db.getAll(...copyRefs) : [];
    const present = new Set(copySnaps.filter((s) => s.exists).map((s) => s.ref.path));
    const plan = planCleanup(
      legacy.map((l) => l.doc),
      (c, lang, id) => present.has(newRef(c, lang, id).path)
    );

    const key = (c: string, id: string): string => `${c}/${id}`;
    const deletableKeys = new Set(plan.deletable.map((d) => key(d.collection, d.id)));
    const learner: Learner = {
      uid: userRef.id,
      userPath: userRef.path,
      legacy,
      fields,
      deletable: legacy.filter((l) => deletableKeys.has(key(l.doc.collection, l.doc.id))).map((l) => l.ref),
      blocked: plan.blocked.length,
      profileData,
      backup: [
        ...savedSnap.docs.map((d) => ({ path: d.ref.path, data: toJson(d.data()) })),
        ...reviewsSnap.docs.map((d) => ({ path: d.ref.path, data: toJson(d.data()) })),
        ...(fields.length && profileData
          ? [{ path: `${userRef.path} (legacy fields only)`, data: toJson(Object.fromEntries(fields.map((f) => [f, profileData[f]]))) }]
          : [])
      ]
    };
    learners.push(learner);

    const savedN = savedSnap.size;
    const reviewsN = reviewsSnap.size;
    console.log(
      `${userRef.id}: legacy saved ${savedN}, legacy reviews ${reviewsN}, legacy profile fields ${fields.join(', ') || 'none'} | ` +
        `${plan.deletable.length} have a copy, ${plan.blocked.length} blocked${plan.blocked.length ? ' (learner skipped)' : ''}`
    );
    for (const b of plan.blocked) console.warn(`  BLOCKED ${b.collection}/${b.id}: ${b.reason}`);
  }

  const blockedTotal = learners.reduce((n, l) => n + l.blocked, 0);
  const toDelete = learners.filter((l) => l.blocked === 0);

  if (!apply) {
    const docs = toDelete.reduce((n, l) => n + l.deletable.length, 0);
    const fieldsTotal = toDelete.reduce((n, l) => n + l.fields.length, 0);
    console.log(`Dry run finished. Would delete ${docs} documents and strip ${fieldsTotal} profile fields. Blocked: ${blockedTotal}.`);
    if (blockedTotal > 0) process.exit(1);
    return;
  }

  // 1. Backup, written and read back before the first delete.
  const all = learners.flatMap((l) => l.backup);
  const dir = backupDir();
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, `legacy-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  writeFileSync(file, JSON.stringify({ project: PROJECT_ID, documents: all }, null, 2), { mode: 0o600 });
  chmodSync(file, 0o600);
  const back = JSON.parse(readFileSync(file, 'utf8')) as { documents: unknown[] };
  if (back.documents.length !== all.length) {
    console.error(`Backup check failed: wrote ${all.length} documents, read back ${back.documents.length}. Nothing was deleted.`);
    process.exit(1);
  }
  console.log(`Backup written and checked: ${all.length} documents in ${file}`);

  // 2. Delete. close() flushes: BulkWriter only sends a batch by itself at 20 operations, so waiting on
  // the writes first would hang (and Node would exit silently) when the last batch is smaller.
  const writer = db.bulkWriter();
  let deleted = 0;
  const pending: Promise<void>[] = [];
  for (const l of toDelete) {
    for (const ref of l.deletable) {
      pending.push(
        writer.delete(ref).then(() => {
          deleted += 1;
        })
      );
    }
  }
  await writer.close();
  await Promise.all(pending);

  // 3. Strip the legacy profile fields.
  let stripped = 0;
  for (const l of toDelete) {
    if (l.fields.length === 0) continue;
    await db.doc(l.userPath).update(Object.fromEntries(l.fields.map((f) => [f, FieldValue.delete()])));
    stripped += l.fields.length;
  }

  // 4. Verify.
  let leftOver = 0;
  for (const l of toDelete) {
    const userRef = db.doc(l.userPath);
    const [s, r, p] = await Promise.all([userRef.collection('saved').get(), userRef.collection('reviews').get(), userRef.get()]);
    leftOver += s.size + r.size;
    leftOver += legacyProfileFieldsPresent(p.exists ? (p.data() as Record<string, unknown>) : null).length;
  }

  console.log(`Done. Deleted ${deleted}, profile fields removed ${stripped}, blocked ${blockedTotal}, left over ${leftOver}.`);
  if (blockedTotal > 0 || leftOver > 0) {
    console.error('Not clean: see the blocked documents above and the left-over count. Do not treat the cleanup as finished.');
    process.exit(1);
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
