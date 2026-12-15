import configJson from '@brand/config.json';
import type { BrandConfig } from '../brands/types';

/** The active brand, chosen at build time by VITE_BRAND (see vite.config.ts). */
// The JSON import types the language codes as plain strings. vite.config.ts validates them against the
// registry at build time (readBrandConfig), so the assertion is safe.
export const brand = configJson as BrandConfig;
