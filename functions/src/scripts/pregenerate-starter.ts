// Builds the shared starter phrases. Run from the laptop as the phrase-api service account
// (see PROJECT.md, Stack rules). It refuses to run on any other identity, so cost can only
// land on phrase-wise.
//
//   npm --prefix functions run pregen -- --dry-run     (no API calls, shows the plan)
//   npm --prefix functions run pregen -- --limit 2     (first two phrases, then check metrics)
//   npm --prefix functions run pregen                  (everything not already generated)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { LANGS, PROJECT_ID } from '../config.js';
import { generatePhrase } from '../generate.js';
import { cacheKey, normaliseText } from '../normalise.js';
import { sameWords, transcribe } from '../roundtrip.js';
import { audioPathFor, readPhrase } from '../store.js';
import type { Register, TargetLang } from '../types.js';

const REQUIRED_IDENTITY = 'phrase-api@phrase-wise.iam.gserviceaccount.com';
const BUCKET = 'phrase-wise.firebasestorage.app';
const MAX_ATTEMPTS = 3;
const REGISTER: Register = 'formal';

const here = dirname(fileURLToPath(import.meta.url));
const CSV_PATH = resolve(here, '../../starter/starter-phrases.csv');
const JSON_PATH = resolve(here, '../../../src/data/starter-phrases.json');

interface Row {
  id: string;
  english: string;
  topic: string;
  level: 'A1' | 'A2' | 'slang';
  hidden: boolean;
  isNamePhrase: boolean;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let field = '';
  let row: string[] = [];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (quoted) {
      if (c === '"' && text.charAt(i + 1) === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (c !== '\r') {
      field += c;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function loadRows(): Row[] {
  const [, ...body] = parseCsv(readFileSync(CSV_PATH, 'utf8'));
  return body
    .filter((r) => r.length >= 5)
    .map((r) => ({
      id: r[0] ?? '',
      english: r[1] ?? '',
      topic: r[2] ?? '',
      level: (r[3] ?? 'A1') as Row['level'],
      hidden: r[4] === 'true',
      isNamePhrase: (r[1] ?? '').includes('{name}')
    }));
}

/** Fill "{target language}" with the language name. */
function textFor(row: Row, lang: TargetLang): string {
  return row.english.replace('{target language}', LANGS[lang].name);
}

/** Refuse to run unless the credentials impersonate phrase-api, so spend lands on phrase-wise. */
function requireIdentity(): void {
  const file = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  let url = '';
  try {
    if (file) {
      const d = JSON.parse(readFileSync(file, 'utf8')) as {
        service_account_impersonation_url?: string;
      };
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

/** Remove a phrase that failed the round trip so it can be regenerated. */
async function discardPhrase(key: string): Promise<void> {
  await getFirestore().doc(`phrases/${key}`).delete();
  await getStorage()
    .bucket()
    .file(audioPathFor('shared', null, key))
    .delete({ ignoreNotFound: true });
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const limitIdx = args.indexOf('--limit');
  const limit = limitIdx >= 0 ? Number(args[limitIdx + 1]) : Infinity;

  const rows = loadRows();
  const shared = rows.filter((r) => !r.isNamePhrase);
  const jobs = shared.flatMap((row) =>
    (Object.keys(LANGS) as TargetLang[]).map((lang) => {
      const text = textFor(row, lang);
      const key = cacheKey({
        targetLang: lang,
        normalisedText: normaliseText(text),
        register: REGISTER
      });
      return { row, lang, text, key };
    })
  );
  console.log(
    `${rows.length} rows: ${shared.length} shared + ${rows.length - shared.length} private name phrase. ` +
      `${jobs.length} generations (about NZ$${(jobs.length * 0.0026).toFixed(2)} plus round trip).`
  );
  if (dryRun) {
    console.log('Dry run: no API calls made.');
    return;
  }

  // No quota-project override: the credentials impersonate a phrase-wise service account, so
  // usage is attributed to phrase-wise by construction. Forcing one would also demand an
  // extra permission (serviceusage.services.use) that phrase-api deliberately does not hold.
  process.env.GOOGLE_CLOUD_PROJECT = PROJECT_ID;
  requireIdentity();
  initializeApp({ projectId: PROJECT_ID, storageBucket: BUCKET });

  let made = 0;
  const failures: string[] = [];
  for (const job of jobs) {
    if (made >= limit) {
      console.log(`Stopped after ${made} (limit). Check the request counts, then run again.`);
      break;
    }
    if (await readPhrase('shared', null, job.key)) continue;

    let passed = false;
    let heard = '';
    let attempts = 0;
    while (attempts < MAX_ATTEMPTS && !passed) {
      attempts++;
      const phrase = await generatePhrase({
        text: job.text,
        lang: job.lang,
        register: REGISTER,
        scope: 'shared',
        uid: null,
        key: job.key,
        slang: job.row.level === 'slang'
      });
      const [mp3] = await getStorage().bucket().file(phrase.audioPath).download();
      heard = await transcribe(mp3, job.lang);
      passed = sameWords(heard, phrase.translationPlain);
      if (!passed && attempts < MAX_ATTEMPTS) await discardPhrase(job.key);
    }
    await getFirestore()
      .doc(`phrases/${job.key}`)
      .update({ roundTrip: { passed, heard, attempts } });
    made++;
    console.log(
      `${passed ? 'ok  ' : 'FAIL'} ${job.lang} ${job.row.id} "${job.text}" (attempts ${attempts})`
    );
    if (!passed) failures.push(`${job.lang} ${job.row.id} "${job.text}" heard "${heard}"`);
  }

  const out = rows.map((row) => ({
    id: row.id,
    topic: row.topic,
    level: row.level,
    hidden: row.hidden,
    isNamePhrase: row.isNamePhrase,
    text: { ru: textFor(row, 'ru'), de: textFor(row, 'de') },
    keys: Object.fromEntries(
      (Object.keys(LANGS) as TargetLang[]).map((lang) => [
        lang,
        row.isNamePhrase
          ? null
          : cacheKey({
              targetLang: lang,
              normalisedText: normaliseText(textFor(row, lang)),
              register: REGISTER
            })
      ])
    )
  }));
  writeFileSync(JSON_PATH, JSON.stringify(out, null, 2) + '\n');
  console.log(`Wrote ${JSON_PATH}`);
  if (failures.length > 0) {
    console.log('\nStill failing the round trip after retries (review these by hand):');
    for (const f of failures) console.log(' -', f);
  }
}

main().catch((err: unknown) => {
  console.error('pregen failed:', err instanceof Error ? err.message : 'unknown');
  process.exit(1);
});
