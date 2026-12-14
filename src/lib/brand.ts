import configJson from '@brand/config.json';
import type { BrandConfig } from '../brands/types';

/** The active brand, chosen at build time by VITE_BRAND (see vite.config.ts). */
export const brand: BrandConfig = configJson;
