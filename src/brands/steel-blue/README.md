# Steel-blue theme (the default)

The original Da Govorit look: a muted steel blue (#2F5D8A) on a warm off-white page, with burnt-orange stress
marks. It is what `npm run build` builds. The other theme is `russian-flag`; `example` is a test fixture.

## Colours

`tokens.css` holds every colour. Roles (`--brand-*`) point at named primitives.

Original values (before the flag theme): primary, page, ink, line, stress and success. The orange is also the
wordmark accent, because the stressed vowel in the wordmark uses the stress colour.

Added when the app grew new colour roles, each checked by `npm run test:brand`:
- **muted** is a darker grey than the original #6B7280, which scored 4.47 : 1 on the page (4.5 is needed).
- **line-strong** (input and button outlines) must reach 3 : 1; the original border colour only reaches 1.2 : 1.
- **primary-pressed**, **primary-soft**, **surface-sunk**: tints and shades of the original colours.
- **error / error-soft**: amber, the same as the flag theme, so errors look the same in both themes.
- **focus** is the primary colour; **scrim** is the ink colour at 40%.

## Fonts

Same as the other themes: Noto Sans Variable in `src/index.css`. The wordmark and icons use Golos Text outlined to paths.

## Regenerating the images

    python3 -I scripts/brand/brand-assets.py <font-dir> steel-blue

See the script's docstring for the font and tool requirements.
