import brandJson from '@brand/brand.json';
import type { Brand } from '../brands/types';

/** The active brand, chosen at build time by VITE_BRAND (see vite.config.ts). */
export const brand: Brand = brandJson;
