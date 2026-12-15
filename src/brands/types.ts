import type { TargetLang } from '../types';

/** A brand's wording and language choices. The look is in tokens.css and the images have fixed file names (see BRAND_FILES in scripts/lib/brand-tokens.ts). */
export interface BrandConfig {
  /** "Da Govorit": headings, alt text, manifest name, page title. */
  appName: string;
  /** Home-screen label, 12 characters or fewer. */
  shortName: string;
  /** "Da. Ja. Yes." */
  tagline: string;
  /** Manifest and meta description. */
  description: string;
  /** One line under the wordmark on the sign-in screen. */
  signInBlurb: string;
  /** The languages this brand offers, in display order. Each must exist in src/lib/languages.ts. */
  languages: TargetLang[];
  /** When set, a new learner starts in this language and skips the picker. Must be one of `languages`. */
  defaultLanguage?: TargetLang;
}
