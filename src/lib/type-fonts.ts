// src/lib/type-fonts.ts
// TEMPORARY, with src/lib/type.ts: the self-hosted serif fonts of the type trial.
// The fonts come from the @fontsource packages (SIL Open Font License 1.1).
// Each family is split into many small files by unicode-range, so a page
// downloads only the files that hold its characters.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { SerifSet } from './type';

const require = createRequire(import.meta.url);

/** The package and the styles of each family. Two weights, and one italic for Latin quotations. */
export const SERIF_FONTS: Record<SerifSet, { pkg: string; family: string; styles: string[] }> = {
  latin: { pkg: '@fontsource/spectral', family: 'Spectral', styles: ['400', '400-italic', '700'] },
  tc: { pkg: '@fontsource/noto-serif-tc', family: 'Noto Serif TC', styles: ['400', '700'] },
  jp: { pkg: '@fontsource/noto-serif-jp', family: 'Noto Serif JP', styles: ['400', '700'] },
};

const dir = (set: SerifSet) => dirname(require.resolve(`${SERIF_FONTS[set].pkg}/package.json`));

/**
 * The @font-face rules of one family. Only woff2, and every file under
 * `<base>/fonts/` of this site: no request goes to another host.
 */
export function serifCss(set: SerifSet, base: string): string {
  return SERIF_FONTS[set].styles.map((style) => readFileSync(join(dir(set), `${style}.css`), 'utf8')
    .replace(/\/\*[^*]*\*\/\n?/g, '')
    .replace(/src: url\(\.\/files\/([\w-]+\.woff2)\) format\('woff2'\), url\([^)]+\) format\('woff'\);/g, `src: url(${base}/fonts/$1) format('woff2');`)
    .replace(/\n\s*/g, '').replace(/\s*\{\s*/g, '{').replace(/:\s+/g, ':').replace(/;\}/g, '}')).join('');
}

/** Every font file the three stylesheets name: its name without `.woff2`, and its path on disk. */
export function serifFontFiles(): { name: string; path: string }[] {
  const out = new Map<string, string>();
  for (const set of Object.keys(SERIF_FONTS) as SerifSet[]) {
    for (const m of serifCss(set, '').matchAll(/url\(\/fonts\/([\w-]+)\.woff2\)/g)) out.set(m[1], join(dir(set), 'files', `${m[1]}.woff2`));
  }
  return [...out].map(([name, path]) => ({ name, path }));
}
