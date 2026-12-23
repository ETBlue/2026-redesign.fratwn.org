// integrations/display-fonts.mjs
// An Astro integration. After the pages are built it makes the font files of
// the display type, so `npm run build` needs no other step:
//
// 1. It reads every built page and collects the characters of its display
//    text, for each family and weight (display-text.mjs).
// 2. It cuts each font down to those characters (subset-font), as woff2.
//    Each family and weight gets a `core` file (the characters of the three
//    home pages, and those that many pages share) and a `rest` file (all
//    other characters). A page that needs no `rest` character never loads it.
// 3. It writes dist/fonts/: the woff2 files and one stylesheet, all with a
//    content hash in the name, and manifest.json (a record for the tests).
// 4. It puts into each page the link to the stylesheet and a preload link
//    for each font file that the page uses, in place of the
//    <meta name="display-fonts"> that BaseLayout.astro leaves in <head>.
//
// The full fonts come from the @expo-google-fonts packages (SIL Open Font
// License 1.1). They are used at build time only. No page asks another host
// for a font.
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import { Blob, Face } from 'harfbuzzjs';
import { displayChars, facesFor, unicodeRange } from './display-text.mjs';

const require = createRequire(import.meta.url);
const source = (pkg, file) => join(dirname(require.resolve(`@expo-google-fonts/${pkg}/package.json`)), file);

/** The CSS names of the families. Not the fonts' own names, so no font on a reader's device is taken for them. */
export const FAMILIES = { tc: 'FRA Display TC', jp: 'FRA Display JP', latin: 'FRA Display Latin' };
/** face key → the full font file. */
export const SOURCES = {
  'tc-400': source('noto-serif-tc', '400Regular/NotoSerifTC_400Regular.ttf'),
  'tc-700': source('noto-serif-tc', '700Bold/NotoSerifTC_700Bold.ttf'),
  'jp-400': source('noto-serif-jp', '400Regular/NotoSerifJP_400Regular.ttf'),
  'jp-700': source('noto-serif-jp', '700Bold/NotoSerifJP_700Bold.ttf'),
  'latin-400': source('spectral', '400Regular/Spectral_400Regular.ttf'),
  'latin-400i': source('spectral', '400Regular_Italic/Spectral_400Regular_Italic.ttf'),
  'latin-700': source('spectral', '700Bold/Spectral_700Bold.ttf'),
  'latin-700i': source('spectral', '700Bold_Italic/Spectral_700Bold_Italic.ttf'),
};
/** The placeholder that BaseLayout.astro leaves in <head>. */
export const PLACEHOLDER = '<meta name="display-fonts">';
/** A character on this many pages or more goes into the core file. */
export const CORE_PAGES = 20;
/** The space and the digits are always in a core file. */
const ALWAYS = [...' 0123456789'].map((c) => c.codePointAt(0));
const HOME = /^\/(zh-tw|ja|en)\/index\.html$/;

async function htmlFiles(dir, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) await htmlFiles(p, out);
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

/** family → Set of the code points the full font holds (the regular weight speaks for the family). */
export async function coverage() {
  const out = {};
  for (const family of Object.keys(FAMILIES)) out[family] = new Set(new Face(new Blob(await readFile(SOURCES[`${family}-400`])), 0).collectUnicodes());
  return out;
}

const fontFace = (f, base) => `@font-face{font-family:'${FAMILIES[f.family]}';font-style:${f.italic ? 'italic' : 'normal'};font-weight:${f.weight};` +
  `font-display:swap;src:url(${base}/fonts/${f.file}) format('woff2');unicode-range:${f.range}}`;

/**
 * Makes the font files for the built site in `dist` and links them from the
 * pages. `base` is the site's base path without a slash at the end.
 */
export async function buildDisplayFonts(dist, base, log = () => {}) {
  const started = Date.now();
  const cover = await coverage();
  const covers = (family, cp) => cover[family].has(cp);
  const pages = new Map(); // path under dist → Map(face → Set)
  const all = new Map(); // face → Map(code point → number of pages)
  const core = new Map(); // face → Set
  const missing = new Set();
  const files = await htmlFiles(dist);
  for (const file of files) {
    const html = await readFile(file, 'utf8');
    if (!html.includes('class=')) continue;
    const { faces, missing: m } = facesFor(displayChars(html), covers);
    for (const cp of m) missing.add(cp);
    if (!faces.size) continue;
    const path = file.slice(dist.length).replace(/^(?!\/)/, '/');
    pages.set(path, faces);
    for (const [face, set] of faces) {
      if (!all.has(face)) { all.set(face, new Map()); core.set(face, new Set()); }
      const counts = all.get(face);
      for (const cp of set) counts.set(cp, (counts.get(cp) ?? 0) + 1);
      if (HOME.test(path)) for (const cp of set) core.get(face).add(cp);
    }
  }
  for (const [face, counts] of all) {
    const family = face.split('-')[0];
    for (const [cp, n] of counts) if (n >= CORE_PAGES) core.get(face).add(cp);
    if (!face.endsWith('i')) for (const cp of ALWAYS) if (covers(family, cp)) core.get(face).add(cp);
  }

  await rm(join(dist, 'fonts'), { recursive: true, force: true });
  await mkdir(join(dist, 'fonts'), { recursive: true });
  const made = [];
  for (const face of [...all.keys()].sort()) {
    const [family, style] = face.split('-');
    const groups = { core: core.get(face), rest: new Set([...all.get(face).keys()].filter((cp) => !core.get(face).has(cp))) };
    for (const [group, set] of Object.entries(groups)) {
      if (!set.size) continue;
      const woff2 = await subsetFont(await readFile(SOURCES[face]), String.fromCodePoint(...set), { targetFormat: 'woff2' });
      const hash = createHash('sha256').update(woff2).digest('hex').slice(0, 8);
      const file = `${face}-${group}.${hash}.woff2`;
      await writeFile(join(dist, 'fonts', file), woff2);
      made.push({ file, face, family, weight: parseInt(style, 10), italic: style.endsWith('i'), group, bytes: woff2.length, chars: set.size, range: unicodeRange(set), set });
    }
  }
  const css = made.map((f) => fontFace(f, base)).join('\n') + '\n';
  const cssFile = `display.${createHash('sha256').update(css).digest('hex').slice(0, 8)}.css`;
  await writeFile(join(dist, 'fonts', cssFile), css);

  // Each page: the stylesheet, and a preload for each font file it uses.
  let linked = 0;
  for (const file of files) {
    const html = await readFile(file, 'utf8');
    if (!html.includes(PLACEHOLDER)) continue;
    const faces = pages.get(file.slice(dist.length).replace(/^(?!\/)/, '/'));
    let links = '';
    if (faces) {
      const used = made.filter((f) => [...(faces.get(f.face) ?? [])].some((cp) => f.set.has(cp)));
      links = `<link rel="stylesheet" href="${base}/fonts/${cssFile}">` +
        used.map((f) => `<link rel="preload" as="font" type="font/woff2" href="${base}/fonts/${f.file}" crossorigin>`).join('');
      linked++;
    }
    await writeFile(file, html.replace(PLACEHOLDER, links));
  }
  const manifest = {
    css: cssFile, corePages: CORE_PAGES, pages: files.length, pagesWithDisplayText: pages.size, pagesLinked: linked,
    missing: [...missing].sort((a, b) => a - b).map((cp) => `U+${cp.toString(16)} ${String.fromCodePoint(cp)}`),
    files: made.map(({ set, ...f }) => f),
    bytes: made.reduce((n, f) => n + f.bytes, 0) + css.length,
  };
  await writeFile(join(dist, 'fonts', 'manifest.json'), JSON.stringify(manifest, null, 1));
  log(`display fonts: ${made.length} files, ${Math.round(manifest.bytes / 1024)} kB, for ${pages.size} of ${files.length} pages, in ${((Date.now() - started) / 1000).toFixed(1)} s` +
    (missing.size ? `; ${missing.size} characters are in no font: ${manifest.missing.join(', ')}` : ''));
  return manifest;
}

export default function displayFonts() {
  let base = '';
  return {
    name: 'display-fonts',
    hooks: {
      'astro:config:done': ({ config }) => { base = config.base.replace(/\/$/, ''); },
      'astro:build:done': async ({ dir, logger }) => { await buildDisplayFonts(fileURLToPath(dir).replace(/\/$/, ''), base, (m) => logger.info(m)); },
    },
  };
}
