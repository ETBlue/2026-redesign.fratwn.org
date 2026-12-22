// docs/concepts/tools/check.mjs
// Static checks for one concept.
//   node docs/concepts/tools/check.mjs <concept>
// Prints one line per problem and exits 1 if there is any. Checks:
//   1. No text file contains wsrv.nl or fratwn.org/images.
//   2. Every page has <html lang>, exactly one <h1>, and a <title>.
//   3. Every <img> has an alt attribute (empty is fine for decoration).
//   4. Every local src, srcset and href points at a file that exists.
//   5. Home page weight (index.html plus the local files it loads) is under 1.5 MB.
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, dirname, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';

const concept = process.argv[2];
if (!concept) { console.error('usage: node docs/concepts/tools/check.mjs <concept>'); process.exit(2); }
const dir = fileURLToPath(new URL(`../${concept}/`, import.meta.url));
const TEXT = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.md', '.txt']);
const LIMIT = 1.5 * 1024 * 1024;
const problems = [];
const say = (msg) => problems.push(msg);

async function walk(d) {
  const out = [];
  for (const e of await readdir(d, { withFileTypes: true })) {
    if (e.name === 'shots' || e.name.startsWith('.')) continue;
    const p = join(d, e.name);
    if (e.isDirectory()) out.push(...await walk(p)); else out.push(p);
  }
  return out;
}

const isLocal = (u) => u && !/^(https?:|\/\/|#|mailto:|tel:|data:|javascript:)/i.test(u);
const clean = (u) => decodeURIComponent(u.split('#')[0].split('?')[0]);
const exists = async (p) => { try { await stat(p); return true; } catch { return false; } };
const srcsetUrls = (v) => v.split(',').map((s) => s.trim().split(/\s+/)[0]).filter(Boolean);

// Resolve a local URL from a file to a path on disk. A URL that starts with "/"
// is taken from the concept folder, because each concept is hosted on its own.
function resolve(from, url) {
  const u = clean(url);
  if (!u) return null;
  return u.startsWith('/') ? join(dir, u) : join(dirname(from), u);
}

const files = await walk(dir);
const pages = files.filter((f) => f.endsWith('.html')).sort();

// 1. Image hosts.
for (const f of files) {
  if (!TEXT.has(extname(f))) continue;
  const text = await readFile(f, 'utf8');
  for (const bad of ['wsrv.nl', 'fratwn.org/images']) {
    if (text.includes(bad)) say(`${relative(dir, f)}: contains ${bad}`);
  }
}

// CSS url(...) references, for weight and for missing files.
async function cssRefs(file) {
  const text = await readFile(file, 'utf8');
  return [...text.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)].map((m) => m[1]).filter(isLocal);
}

// The local files a page loads (not the pages it links to), found recursively
// through CSS. Returns a Set of absolute paths.
async function loads(page, document) {
  const found = new Set();
  const add = async (from, url) => {
    const p = resolve(from, url);
    if (!p || found.has(p) || !(await exists(p))) return;
    found.add(p);
    if (p.endsWith('.css')) for (const u of await cssRefs(p)) await add(p, u);
  };
  for (const el of document.querySelectorAll('img, script, source, video, audio, link, iframe')) {
    if (el.tagName === 'LINK') {
      const rel = (el.getAttribute('rel') || '').toLowerCase();
      if (!/stylesheet|icon|preload|modulepreload|manifest/.test(rel)) continue;
    }
    for (const a of ['src', 'href', 'poster']) {
      const v = el.getAttribute(a);
      if (isLocal(v)) await add(page, v);
    }
    const ss = el.getAttribute('srcset');
    if (ss) for (const u of srcsetUrls(ss)) if (isLocal(u)) await add(page, u);
  }
  return found;
}

const weights = [];
for (const page of pages) {
  const name = relative(dir, page);
  const html = await readFile(page, 'utf8');
  const { document } = parseHTML(html);

  // 2. lang, h1, title.
  if (!document.documentElement?.getAttribute('lang')) say(`${name}: <html> has no lang`);
  const h1 = document.querySelectorAll('h1').length;
  if (h1 !== 1) say(`${name}: ${h1} <h1> elements, expected 1`);
  if (!document.querySelector('title')?.textContent.trim()) say(`${name}: no <title>`);

  // 3. alt.
  document.querySelectorAll('img').forEach((img, i) => {
    if (!img.hasAttribute('alt')) say(`${name}: <img> #${i + 1} (${img.getAttribute('src')}) has no alt`);
  });

  // 4. Local links and sources exist.
  for (const el of document.querySelectorAll('[src], [href], [srcset], [poster]')) {
    const urls = [el.getAttribute('src'), el.getAttribute('href'), el.getAttribute('poster'),
      ...(el.getAttribute('srcset') ? srcsetUrls(el.getAttribute('srcset')) : [])];
    for (const u of urls) {
      if (!isLocal(u)) continue;
      const p = resolve(page, u);
      if (p && !(await exists(p))) say(`${name}: missing file ${u}`);
    }
  }

  // 5. Weight.
  let bytes = Buffer.byteLength(html);
  for (const p of await loads(page, document)) bytes += (await stat(p)).size;
  weights.push([name, bytes]);
}

// Missing files referenced from CSS.
for (const f of files.filter((x) => x.endsWith('.css'))) {
  for (const u of await cssRefs(f)) {
    const p = resolve(f, u);
    if (p && !(await exists(p))) say(`${relative(dir, f)}: missing file ${u}`);
  }
}

const kb = (b) => Math.round(b / 1024);
for (const [name, b] of weights) console.log(`  ${name}: ${kb(b)} KB`);
const home = weights.find(([n]) => n === 'index.html');
if (!home) say('index.html: missing');
else if (home[1] >= LIMIT) say(`index.html: weighs ${kb(home[1])} KB, limit 1536 KB`);

for (const p of problems) console.log(p);
if (problems.length) process.exit(1);
console.log(`OK ${concept}: ${pages.length} pages, home ${kb(home[1])} KB`);
