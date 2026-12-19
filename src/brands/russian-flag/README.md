# Russian-flag theme

The flag-blue look that shipped on 14 December 2026, kept as a theme. The default theme is `steel-blue`; build this one with `VITE_BRAND=russian-flag`.

The files in this folder are the whole identity of this theme. The app reads them through the
`@brand` alias (see `vite.config.ts`); nothing else in `src/` names a colour or the product.

## Colours

`tokens.css` holds every colour. Roles (`--brand-*`) point at named primitives. Russian flag blue is the
primary colour; flag red is used only for the wordmark accent and, slightly deepened, for stress marks.
Errors are amber, never red, so red keeps one meaning in the app.

## Fonts

Text is set in Noto Sans Variable (`@fontsource-variable/noto-sans`, SIL Open Font License 1.1), Latin and
Cyrillic subsets only, declared in `src/index.css`. The wordmark and icons use Golos Text Bold and
SemiBold (SIL Open Font License 1.1) **outlined to paths**, so the font is not a dependency and is not
committed.

## Regenerating the images

`scripts/brand/brand-assets.py` builds `wordmark.svg`, `favicon.svg` and the four PNG icons from
`tokens.css`. It needs Python 3 with fontTools, `hb-shape` (HarfBuzz) and `rsvg-convert`, plus static
`GolosText-Bold.ttf` and `GolosText-SemiBold.ttf` in a folder you pass in:

    python3 -I scripts/brand/brand-assets.py <font-dir> russian-flag

Text is shaped with `--script=latn` on purpose: Golos Text's Cyrillic shaping table has no mark
positioning, so the stress accent would land beside the letter instead of over it.
