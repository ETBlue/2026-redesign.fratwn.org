// scripts/migrate-articles.mjs
//
// Turns the 8 statement pages in legacy/2020news/Z<YYYYMMDD>.html into the
// `articles` content collection.
//
//   src/content/articles/<YYYYMMDD>/
//   ├── article.yaml   date, slug (empty until Task 4), images
//   └── zh-tw.md       title, summary, byline, prose
//
// Why articles and not events: decision 21. An event is something 福和會 did; an
// article is one piece of writing. These eight are the organisation's own
// statements and opinion pieces, linked from the 保守觀點 list on Conserve.html.
//
// Why a script and not eight hand-written files: the old site is the source and
// this has to be re-runnable, like every other migration here.
//
// Run: `node scripts/migrate-articles.mjs`, or `npm run articles`.
import { parseHTML } from 'linkedom';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { yamlEscape } from './migrate-legacy.mjs';

export const SOURCE_DIR = 'legacy/2020news';
export const OUT_DIR = 'src/content/articles';
export const INDEX_PATH = 'src/lib/article-index.json';

/**
 * Page furniture, not content: the 福和觀點 banner that links back to
 * Conserve.html. It sits inside <section> on all eight pages and is the only
 * image there that is part of the template rather than the article.
 */
const FURNITURE = new Set(['FraPoint.jpg']);

const squash = (s) => (s ?? '').replace(/\s+/g, ' ').trim();

/** `Z20210121.html` -> `20210121`. */
export function articleId(file) {
  const id = file.match(/Z(\d{8})\.html$/)?.[1];
  if (!id) throw new Error(`${file}: not a Z<YYYYMMDD>.html statement page`);
  return id;
}

/** `20210121` -> `2021-01-21`. A calendar date, never a Date object. */
export const isoDate = (id) => `${id.slice(0, 4)}-${id.slice(4, 6)}-${id.slice(6, 8)}`;

/**
 * Collect the text of a node tree as Markdown.
 *
 * The body of these pages is one <div> of bare text, with <br><br> between
 * paragraphs, <b> for emphasis, and <img> floated into the flow. There is no
 * <p> anywhere inside it, so the paragraph split has to come from the <br>
 * runs: two or more newlines start a new paragraph.
 *
 * Images are pulled out into `images` rather than left inline. They are
 * language-neutral, so they belong in article.yaml beside `date`, the same
 * split decision 8 made for an event's gallery.
 */
function collect(node, out) {
  for (const child of node.childNodes) {
    // Text node.
    if (child.nodeType === 3) {
      out.text += child.textContent;
      continue;
    }
    if (child.nodeType !== 1) continue;

    const tag = child.tagName.toLowerCase();
    if (tag === 'br') {
      out.text += '\n';
    } else if (tag === 'img') {
      out.images.push(child.getAttribute('src') ?? '');
    } else if (tag === 'b' || tag === 'strong') {
      const inner = squash(child.textContent);
      // An empty or whitespace-only <b> would emit `****`, which Markdown
      // renders literally. Z20210309 closes a <b> that was never opened.
      if (inner) out.text += `**${inner}**`;
    } else if (tag === 'a') {
      out.links.push(child.getAttribute('href') ?? '');
      collect(child, out);
    } else {
      collect(child, out);
    }
  }
}

/**
 * Markdown treats a few characters as structure when they open a line. None of
 * these paragraphs means them that way — one legacy title even carries a stray
 * `>` mid-sentence — so escape them rather than silently emitting a blockquote
 * or a list item.
 */
const escapeLeader = (line) => line.replace(/^([>#*+-]|\d+\.)/, '\\$1');

export function parseArticle(file, html) {
  const id = articleId(file);
  const { document } = parseHTML(html.replace(/<!--[\s\S]*?-->/g, ''));

  const section = document.querySelector('section');
  if (!section) throw new Error(`${file}: no <section>`);

  // The headline. These pages carry no <p class="title"> and their <title> tag
  // is the site-wide "福和會官方網站，FRA Taiwan", so the first <p> in the
  // section is the only headline there is. Its two halves are separated by a
  // <br>; the 保守觀點 list joins them with a full-width comma, so we do too.
  const headline = [...section.querySelectorAll('p')][0];
  if (!headline) throw new Error(`${file}: no headline <p>`);
  const title = [...headline.childNodes]
    .map((n) => (n.nodeType === 1 && n.tagName.toLowerCase() === 'br' ? '\n' : n.textContent))
    .join('')
    .split('\n')
    .map(squash)
    .filter(Boolean)
    .join('，');
  if (!title) throw new Error(`${file}: empty headline`);

  const divs = [...section.querySelectorAll('div')];
  const body = divs.find((d) => !/height:\s*30px/.test(d.getAttribute('style') ?? ''));
  if (!body) throw new Error(`${file}: no body <div>`);

  const out = { text: '', images: [], links: [] };
  collect(body, out);

  const paragraphs = out.text
    .split(/\n{2,}/)
    .map((p) => squash(p))
    .filter(Boolean)
    .map(escapeLeader);
  if (paragraphs.length === 0) throw new Error(`${file}: body parsed to no prose`);

  // The signature block: "福和會，2021年1月21日", or on Z20210309 an author
  // credit and a date that is two days before the filename's. Kept verbatim —
  // it is the only place the author of a signed piece is named.
  // The <br> inside it separates the author from the date; the other seven
  // pages write that same pair as "福和會，<date>", so join with the same comma.
  const tail = divs.find((d) => /height:\s*30px/.test(d.getAttribute('style') ?? ''));
  const byline = tail
    ? [...tail.childNodes]
        .map((n) => (n.nodeType === 1 && n.tagName.toLowerCase() === 'br' ? '\n' : n.textContent))
        .join('')
        .split('\n')
        .map(squash)
        .filter(Boolean)
        .join('，')
    : '';

  // Only the banner is dropped. Everything under ../images/ is a file the old
  // site served and this repository already carries in src/images/.
  const local = [];
  const external = [];
  for (const src of out.images) {
    const own = src.match(/^\.\.\/images\/(.+)$/);
    if (!own) {
      if (src) external.push(src);
      continue;
    }
    const name = own[1].replace(/\s+/g, '');
    if (!FURNITURE.has(name)) local.push(name);
  }

  const description = squash(
    document.querySelector('meta[property="og:description"]')?.getAttribute('content') ?? '',
  );

  return {
    id,
    date: isoDate(id),
    title,
    summary: description,
    byline,
    images: [...new Set(local)],
    external,
    // Links that leave the prose. Only one exists (a publications PDF on
    // Z20201110); reported so a second one is not lost quietly.
    links: out.links.filter((h) => h && !/^\.\.\/Conserve\.html$/.test(h)),
    paragraphs,
  };
}

export async function sourceFiles() {
  const names = (await readdir(SOURCE_DIR))
    .filter((f) => /^Z\d{8}\.html$/.test(f))
    .sort();
  return names.map((f) => `${SOURCE_DIR}/${f}`);
}

export async function parseAll() {
  const files = await sourceFiles();
  const articles = [];
  for (const file of files) {
    articles.push({ ...parseArticle(file, await readFile(file, 'utf8')), source: file });
  }
  return articles;
}

export function toYaml(article) {
  return (
    [
      // Quoted on purpose: YAML 1.1 resolves a bare YYYY-MM-DD to a native
      // timestamp, and the schema rejects Date objects. Same rule as event.yaml.
      `date: "${article.date}"`,
      // Task 4 fills this after the owner reviews the proposed English slugs.
      // Until then the route uses the date alone.
      'slug: ""',
      ...(article.images.length
        ? ['images:', ...article.images.map((i) => `  - ${yamlEscape(i)}`)]
        : ['images: []']),
      '',
    ].join('\n')
  );
}

export function toMarkdown(article) {
  return (
    [
      '---',
      `title: ${yamlEscape(article.title)}`,
      ...(article.summary ? [`summary: ${yamlEscape(article.summary)}`] : []),
      ...(article.byline ? [`byline: ${yamlEscape(article.byline)}`] : []),
      'translation: human',
      '---',
      '',
      article.paragraphs.join('\n\n'),
      '',
    ].join('\n')
  );
}

export async function migrateArticles() {
  const articles = await parseAll();
  await mkdir(OUT_DIR, { recursive: true });

  for (const a of articles) {
    const dir = `${OUT_DIR}/${a.id}`;
    await mkdir(dir, { recursive: true });
    await writeFile(`${dir}/article.yaml`, toYaml(a));
    await writeFile(`${dir}/zh-tw.md`, toMarkdown(a));
  }

  // The route, the 保守觀點 list and the redirect stubs all need id -> URL, and
  // none of them can read a content collection: legacy-map.ts is plain
  // TypeScript that the tests import without an Astro runtime. Same solution as
  // events, which publish src/lib/legacy-aliases.json from migrate-legacy.mjs.
  const index = articles.map((a) => ({ id: a.id, date: a.date, slug: '' }));
  await writeFile(INDEX_PATH, JSON.stringify(index, null, 2) + '\n');

  const missingImages = [];
  const present = new Set(await readdir('src/images').catch(() => []));
  for (const a of articles) {
    for (const img of a.images) if (!present.has(img)) missingImages.push(`${a.id}/${img}`);
  }

  console.log(`wrote ${articles.length} articles to ${OUT_DIR}`);
  for (const a of articles) {
    console.log(
      `  ${a.id} ${a.images.length} image(s), ${a.paragraphs.length} paragraph(s) — ${a.title}`,
    );
  }
  if (missingImages.length) {
    console.log('\nimages referenced but not in src/images/ (run `npm run images`):');
    for (const m of missingImages) console.log(`  MISSING ${m}`);
  }

  const external = articles.flatMap((a) => a.external.map((u) => [a.id, u]));
  if (external.length) {
    console.log('\nthird-party images left out (not 福和會 files, not re-hosted):');
    for (const [id, u] of external) console.log(`  ${id} ${u}`);
  }

  const links = articles.flatMap((a) => a.links.map((u) => [a.id, u]));
  if (links.length) {
    console.log('\nlinks that were in the prose and are not carried over:');
    for (const [id, u] of links) console.log(`  ${id} ${u}`);
  }

  return { articles, missingImages, external };
}

if (import.meta.url === `file://${process.argv[1]}`) await migrateArticles();
