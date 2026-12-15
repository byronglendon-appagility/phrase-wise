// Copies each learner's flat library and review history into per-language collections
// (Docs/data-model.md, "Migration"). It never deletes anything, skips documents that already exist
// at the new path, and checks that every old document has a copy before it reports success.
//
//   npm --prefix functions run migrate-langs                 (dry run: shows the plan, writes nothing)
//   npm --prefix functions run migrate-langs -- --apply      (copy)
//
// Against production it must run as the phrase-api service account (see PROJECT.md, Stack rules).
// Against the emulator (FIRESTORE_EMULATOR_HOST set) it needs no credentials.
import { readFileSync } from 'node:fs';
import { initializeApp } from 'firebase-admin/app';
import { Timestamp, getFirestore, type DocumentData, type DocumentReference } from 'firebase-admin/firestore';
import { PROJECT_ID } from '../config.js';
import { planLearner, type LegacyReview, type LegacySaved } from '../migrate/per-language.js';

const REQUIRED_IDENTITY = 'phrase-api@phrase-wise.iam.gserviceaccount.com';
const ALREADY_EXISTS = 6;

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

const asTs = (v: unknown): Timestamp | null => (v instanceof Timestamp ? v : null);

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  requireIdentity();
  initializeApp({ projectId: PROJECT_ID });
  const db = getFirestore();
  console.log(apply ? 'APPLY: writing copies.' : 'DRY RUN: nothing will be written. Add --apply to copy.');

  const writer = db.bulkWriter();
  let written = 0;
  let existing = 0;
  let missing = 0;
  let skippedDocs = 0;

  /** Create a document, counting it as already there when it exists (so a re-run changes nothing). */
  const create = (ref: DocumentReference, data: DocumentData): Promise<void> =>
    writer.create(ref, data).then(
      () => {
        written += 1;
      },
      (err: unknown) => {
        if (typeof err === 'object' && err !== null && 'code' in err && err.code === ALREADY_EXISTS) existing += 1;
        else throw err;
      }
    );

  const users = await db.collection('users').listDocuments();
  console.log(`${users.length} learners.`);
  const pending: Promise<void>[] = [];
  const verify: { uid: string; refs: DocumentReference[] }[] = [];

  for (const userRef of users) {
    const [profileSnap, savedSnap, reviewsSnap] = await Promise.all([
      userRef.get(),
      userRef.collection('saved').get(),
      userRef.collection('reviews').get()
    ]);
    const saved: LegacySaved<Timestamp>[] = savedSnap.docs.map((d) => ({
      id: d.id,
      targetLang: d.get('targetLang'),
      savedAt: asTs(d.get('savedAt')),
      data: d.data()
    }));
    const reviews: LegacyReview<Timestamp>[] = reviewsSnap.docs.map((d) => ({
      id: d.id,
      targetLang: d.get('targetLang'),
      cacheKey: d.get('cacheKey'),
      at: asTs(d.get('at')),
      data: d.data()
    }));
    const profile = profileSnap.exists ? (profileSnap.data() as Record<string, unknown>) : null;
    const plan = planLearner(profile, saved, reviews);

    const count = (items: { lang: string }[]): string => {
      const by = new Map<string, number>();
      for (const i of items) by.set(i.lang, (by.get(i.lang) ?? 0) + 1);
      return [...by.entries()].map(([l, n]) => `${l} ${n}`).join(', ') || 'none';
    };
    console.log(
      `${userRef.id}: saved ${count(plan.saved)} | reviews ${count(plan.reviews)} | languages ${plan.langDocs.map((l) => l.lang).join(', ') || 'none'} | active ${plan.activeLang ?? 'unchanged'}`
    );
    for (const s of plan.skipped) {
      skippedDocs += 1;
      console.warn(`  skipped ${s.kind} ${s.id}: unsupported targetLang ${JSON.stringify(s.targetLang)}`);
    }

    const refs: DocumentReference[] = [];
    const langRef = (lang: string): DocumentReference => userRef.collection('langs').doc(lang);
    for (const l of plan.langDocs) {
      refs.push(langRef(l.lang));
      if (apply) {
        pending.push(
          create(langRef(l.lang), {
            register: l.register,
            display: l.display,
            startedAt: l.startedAt ?? Timestamp.now(),
            lastPractisedAt: l.lastPractisedAt,
            updatedAt: Timestamp.now()
          })
        );
      }
    }
    for (const s of plan.saved) {
      const ref = langRef(s.lang).collection('saved').doc(s.id);
      refs.push(ref);
      if (apply) pending.push(create(ref, s.data));
    }
    for (const r of plan.reviews) {
      const ref = langRef(r.lang).collection('reviews').doc(r.id);
      refs.push(ref);
      if (apply) pending.push(create(ref, r.data));
    }
    if (apply && plan.activeLang) {
      // Only when the profile has none, so a choice the learner already made is never overwritten.
      pending.push(
        db.runTransaction(async (tx) => {
          const snap = await tx.get(userRef);
          if (!snap.exists || snap.get('activeLang') === undefined) tx.set(userRef, { activeLang: plan.activeLang }, { merge: true });
        })
      );
    }
    verify.push({ uid: userRef.id, refs });
  }

  // close() flushes. BulkWriter only sends a batch by itself once it holds 20 operations, so waiting
  // on `pending` first would hang (and Node would exit silently) whenever the last batch is smaller.
  await writer.close();
  await Promise.all(pending);

  if (apply) {
    for (const v of verify) {
      const snaps = v.refs.length ? await db.getAll(...v.refs) : [];
      const gone = snaps.filter((s) => !s.exists);
      missing += gone.length;
      for (const g of gone) console.error(`  MISSING after copy: ${g.ref.path}`);
    }
  }

  console.log(
    apply
      ? `Done. Written ${written}, already there ${existing}, unsupported ${skippedDocs}, missing after copy ${missing}.`
      : `Dry run finished. Unsupported documents: ${skippedDocs}.`
  );
  if (missing > 0) {
    console.error('Verification failed: some copies are missing. Do not release until this is fixed.');
    process.exit(1);
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
