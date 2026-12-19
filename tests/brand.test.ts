// Brand contract tests. Run with `npm run test:brand`.
// Proves that (1) every brand folder is complete, (2) every brand's colours are readable,
// (3) building with VITE_BRAND=example produces an app with no Da Govorit left in it, and
// (4) nothing outside src/brands/ hard-codes a colour or the product name.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRAND_FILES, ROLES, brandColour, brandDir, readBrandConfig } from '../scripts/lib/brand-tokens.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const BRANDS = readdirSync(join(ROOT, 'src/brands'), { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name);

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (channels[0] ?? 0) + 0.7152 * (channels[1] ?? 0) + 0.0722 * (channels[2] ?? 0);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

/** [foreground role, background role, minimum ratio]. 4.5 is WCAG AA for text; 3 is for control outlines. */
const PAIRS: ReadonlyArray<readonly [string, string, number]> = [
  ['ink', 'page', 4.5],
  ['ink', 'surface', 4.5],
  ['muted', 'page', 4.5],
  ['muted', 'surface', 4.5],
  ['muted', 'surface-sunk', 4.5],
  ['on-primary', 'primary', 4.5],
  ['primary', 'surface', 4.5],
  ['primary', 'primary-soft', 4.5],
  ['stress', 'surface', 4.5],
  ['stress', 'page', 4.5],
  ['error', 'surface', 4.5],
  ['error', 'error-soft', 4.5],
  ['on-success', 'success', 4.5],
  ['line-strong', 'surface', 3],
  ['line-strong', 'page', 3]
];

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

describe('brand contract', () => {
  it('finds the two shipped themes and the test brand', () => {
    assert.ok(BRANDS.includes('steel-blue'));
    assert.ok(BRANDS.includes('russian-flag'));
    assert.ok(BRANDS.includes('example'));
  });

  for (const id of BRANDS) {
    it(`${id}: has every required file and role`, () => {
      const dir = brandDir(id);
      for (const file of BRAND_FILES) assert.ok(existsSync(join(dir, file)), `${id} is missing ${file}`);
      const config = readBrandConfig(id); // throws on an unsupported or duplicate language, or a default that is not offered
      assert.ok(config.languages.length > 0);
      const css = readFileSync(join(dir, 'tokens.css'), 'utf8');
      for (const role of ROLES) assert.match(css, new RegExp(`--brand-${role}\\s*:`), `${id} does not define --brand-${role}`);
    });

    it(`${id}: colours are readable (WCAG contrast)`, () => {
      for (const [fg, bg, min] of PAIRS) {
        const ratio = contrast(brandColour(id, fg), brandColour(id, bg));
        assert.ok(ratio >= min, `${id}: ${fg} on ${bg} is ${ratio.toFixed(2)}, needs ${min}`);
      }
    });
  }
});

describe('re-skinning', () => {
  it('a build with VITE_BRAND=example has no Da Govorit in it', () => {
    const out = mkdtempSync(join(tmpdir(), 'brand-example-'));
    try {
      execFileSync('npx', ['vite', 'build', '--outDir', out, '--emptyOutDir'], {
        cwd: ROOT,
        env: { ...process.env, VITE_BRAND: 'example' },
        stdio: 'pipe'
      });
      const example = readBrandConfig('example');
      const html = readFileSync(join(out, 'index.html'), 'utf8');
      assert.match(html, new RegExp(`<title>${example.appName}</title>`));
      assert.ok(html.includes(`content="${brandColour('example', 'primary')}"`), 'theme-color is the example primary');

      const manifest = JSON.parse(readFileSync(join(out, 'manifest.webmanifest'), 'utf8')) as Record<string, unknown>;
      assert.equal(manifest.name, example.appName);
      assert.equal(manifest.short_name, example.shortName);
      assert.equal(manifest.theme_color, brandColour('example', 'primary'));
      assert.equal(manifest.background_color, brandColour('example', 'page'));

      for (const file of ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon.svg', 'privacy.html']) {
        assert.ok(existsSync(join(out, file)), `build is missing ${file}`);
      }

      const text = [join(out, 'index.html'), join(out, 'manifest.webmanifest'), ...filesUnder(join(out, 'assets')).filter((f) => f.endsWith('.js'))];
      for (const file of text) {
        assert.ok(!readFileSync(file, 'utf8').includes('Da Govorit'), `"Da Govorit" found in ${relative(out, file)}`);
      }
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});

describe('brand-free source', () => {
  it('no product name or hex colour under src/ outside src/brands/', () => {
    const files = filesUnder(join(ROOT, 'src')).filter((f) => {
      const rel = relative(join(ROOT, 'src'), f);
      return !rel.startsWith('brands') && !rel.endsWith('starter-phrases.json') && /\.(ts|tsx|css|html|json)$/.test(rel);
    });
    const problems: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      const rel = relative(ROOT, file);
      if (text.includes('Da Govorit')) problems.push(`${rel}: product name`);
      if (/#[0-9a-fA-F]{6}\b/.test(text)) problems.push(`${rel}: hex colour`);
    }
    assert.deepEqual(problems, []);
  });
});
