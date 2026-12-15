import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { BrandConfig } from '../../src/brands/types.ts';
import { isLanguageCode } from '../../src/lib/languages.ts';

// Node only: shared by vite.config.ts and the tests. The app itself never imports this file.

/** Every brand folder must contain exactly these files, under these names. */
export const BRAND_FILES: readonly string[] = [
  'config.json',
  'tokens.css',
  'wordmark.svg',
  'favicon.svg',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
  'privacy.html'
];

/** The colour roles a brand's tokens.css must define as --brand-<role>. */
export const ROLES: readonly string[] = [
  'page',
  'surface',
  'surface-sunk',
  'ink',
  'muted',
  'line',
  'line-strong',
  'primary',
  'primary-pressed',
  'primary-soft',
  'on-primary',
  'accent',
  'stress',
  'success',
  'on-success',
  'error',
  'error-soft',
  'focus',
  'scrim'
];

const BRANDS_ROOT = new URL('../../src/brands/', import.meta.url);
const MAX_DEPTH = 5;

/** Absolute path of a brand's folder. The id becomes part of a path, so it is checked first. */
export function brandDir(id: string): string {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Invalid brand "${id}": use lower-case letters, digits and hyphens.`);
  const dir = fileURLToPath(new URL(`${id}/`, BRANDS_ROOT));
  if (!existsSync(dir)) throw new Error(`Brand "${id}" has no folder at src/brands/${id}/.`);
  return dir;
}

/** The brand's text, with every key checked. */
export function readBrandConfig(id: string): BrandConfig {
  const file = `${brandDir(id)}config.json`;
  const data: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (typeof data !== 'object' || data === null) throw new Error(`${file} must be a JSON object.`);
  const record = data as Record<string, unknown>;
  const text = (key: string): string => {
    const value = record[key];
    if (typeof value !== 'string' || value.trim() === '') throw new Error(`${file}: "${key}" must be a non-empty string.`);
    return value;
  };
  const languages = record.languages;
  if (!Array.isArray(languages) || languages.length === 0 || !languages.every(isLanguageCode)) {
    throw new Error(`${file}: "languages" must be a non-empty list of language codes the app supports.`);
  }
  if (new Set(languages).size !== languages.length) throw new Error(`${file}: "languages" lists a language twice.`);
  const brand: BrandConfig = {
    appName: text('appName'),
    shortName: text('shortName'),
    tagline: text('tagline'),
    description: text('description'),
    signInBlurb: text('signInBlurb'),
    languages
  };
  if (record.defaultLanguage !== undefined) {
    if (!isLanguageCode(record.defaultLanguage) || !languages.includes(record.defaultLanguage)) {
      throw new Error(`${file}: "defaultLanguage" must be one of "languages".`);
    }
    brand.defaultLanguage = record.defaultLanguage;
  }
  if (brand.shortName.length > 12) throw new Error(`${file}: "shortName" must be 12 characters or fewer.`);
  return brand;
}

/** The six-digit hex value of a role, following var(--x) references (for example --brand-primary → --flag-blue). */
export function brandColour(id: string, role: string): string {
  const file = `${brandDir(id)}tokens.css`;
  const css = readFileSync(file, 'utf8');
  let name = `--brand-${role}`;
  for (let depth = 0; depth < MAX_DEPTH; depth++) {
    const found = css.match(new RegExp(`${name}\\s*:\\s*([^;]+);`));
    const value = found?.[1]?.trim();
    if (!value) throw new Error(`${file} does not define ${name}.`);
    const ref = value.match(/^var\((--[\w-]+)\)$/);
    if (ref?.[1]) {
      name = ref[1];
      continue;
    }
    if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(value)) return value.slice(0, 7).toUpperCase();
    throw new Error(`${file}: ${name} is "${value}", expected a hex colour or var(--other).`);
  }
  throw new Error(`${file}: --brand-${role} is nested more than ${MAX_DEPTH} levels deep.`);
}
