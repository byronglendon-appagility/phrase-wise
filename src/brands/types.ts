/** The text half of a brand. The look is in tokens.css; the images are fixed file names (see BRAND_FILES in scripts/lib/brand-tokens.ts). */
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
}
