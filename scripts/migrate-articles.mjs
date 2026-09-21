// scripts/migrate-articles.mjs
//
// Turns the 8 statement pages in legacy/2020news/Z<YYYYMMDD>.html into the
// `articles` content collection.
//
//   src/content/articles/<YYYYMMDD>/
//   ├── article.yaml   date, slug, images, cta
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

/**
 * The five pictures the old pages loaded from somebody else's server.
 *
 * Task 3 left all five out and reported them. Task 3b is the owner's answer,
 * one row per source URL. Key: the `src` exactly as the legacy markup writes
 * it, `http://` and all.
 *
 *   file   — copied into src/images/ by scripts/fetch-article-images.mjs and
 *            served by this site.
 *   src    — still loaded from the other organisation, at https.
 *   credit — printed under the picture. Only the two public-domain pictures
 *            have one; see the Open item in docs/decisions.md for the FAO
 *            photo, which has no licence statement to quote.
 */
const THIRD_PARTY = {
  // FAO's own photo of the Codex Alimentarius Commission, on the three 萊豬
  // statements. Owner decision of 2026-09-21: keep loading it from FAO for now
  // and settle it with 福和會 later. The legacy `http://` redirects to https,
  // so the https URL is what goes in the content file.
  'http://www.fao.org/typo3temp/pics/6b3db05a23.jpg': {
    src: 'https://www.fao.org/typo3temp/pics/6b3db05a23.jpg',
  },

  // The legacy src is a 220 px thumbnail of a .tif that Wikimedia no longer
  // renders, which is why the old page shows a broken image. The original was
  // fetched and converted instead.
  'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/Deng_Xiaoping_and_Jimmy_Carter_during_the_Sino-American_signing_ceremony._-_NARA_-_183300.tif/lossy-page1-220px-Deng_Xiaoping_and_Jimmy_Carter_during_the_Sino-American_signing_ceremony._-_NARA_-_183300.tif.jpg':
    {
      file: 'DengXiaopingCarter_NARA_183300.jpg',
      credit: {
        title: 'Deng Xiaoping and Jimmy Carter during the Sino-American signing ceremony',
        source: 'U.S. National Archives and Records Administration',
        licence: 'public domain',
        href: 'https://commons.wikimedia.org/wiki/File:Deng_Xiaoping_and_Jimmy_Carter_during_the_Sino-American_signing_ceremony._-_NARA_-_183300.tif',
      },
    },

  'https://upload.wikimedia.org/wikipedia/commons/8/82/Christ_and_the_Pharisees%2C_from_Das_Plenarium_MET_DP849957.jpg':
    {
      file: 'ChristAndThePharisees_MET_DP849957.jpg',
      credit: {
        title: 'Christ and the Pharisees, from Das Plenarium',
        source: 'The Metropolitan Museum of Art',
        licence: 'public domain (CC0)',
        href: 'https://commons.wikimedia.org/wiki/File:Christ_and_the_Pharisees,_from_Das_Plenarium_MET_DP849957.jpg',
      },
    },
};

/**
 * Banners that advertise something other than the article they sit on.
 *
 * One exists: `20190317_0.jpg` at the foot of Z20201110.html, linking to the
 * booklet 迷失的台灣財經政策·福和會座談文集. It is not an illustration of that
 * statement, so it does not belong in the prose (owner decision, 2026-09-21).
 * It becomes a section of its own above the footer.
 *
 * **The text below is a transcription of the text drawn inside the picture**,
 * so it can be read, searched and translated. Every name was checked against
 * src/assets/publications/20190317.pdf — the section openers on pages 8, 25 and
 * 37, and the table of contents on page 5.
 *
 * Two places where the booklet and the banner artwork differ, both settled by
 * the booklet:
 *   - 主題二: the artwork prints 禁止福島食品與美豬, the booklet 禁福島食品與美豬
 *     (pages 5 and 25). The booklet's wording is used.
 *   - 范良棟: the table of contents on page 5 drops the 長 from 秘書長. The
 *     section opener on page 37 and his own section on page 45 both print
 *     秘書長, which is also what the artwork prints, so 秘書長 is used.
 */
const BANNERS = {
  '20201110': {
    image: '20190317_0.jpg',
    href: '20190317.pdf',
    headline: '迷失的台灣財經政策',
    subhead: '福和會座談文集',
    items: [
      {
        title: '蹉跎財稅體制，減損經濟活力',
        people: '主談人：顏慶章博士　與談人：吳德豐副所長　與談人：林桓博士',
      },
      {
        title: '禁福島食品與美豬，自毀經貿結盟',
        people: '主談人：李淳博士　與談人：張武修博士　與談人：顏慧欣博士',
      },
      {
        title: '僵化勞動制度，徒增企業負擔',
        people: '主談人：高為邦博士　與談人：蔡練生秘書長　與談人：范良棟秘書長',
      },
    ],
  },
};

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
      // The alt too: the three pictures loaded from another server are the only
      // ones whose alt text says anything, and it is the old site's own words
      // rather than something invented here.
      out.images.push({
        src: child.getAttribute('src') ?? '',
        alt: squash(child.getAttribute('alt') ?? ''),
      });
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

  // Sort the pictures into the article's own figures, the one call-to-action
  // banner, and the page furniture that is dropped.
  const cta = BANNERS[id];
  const images = [];
  const remote = [];
  const seen = new Set();
  for (const { src, alt } of out.images) {
    if (!src) continue;

    const own = src.match(/^\.\.\/images\/(.+)$/);
    if (own) {
      const name = own[1].replace(/\s+/g, '');
      // Dropped here, shown by CallToAction.astro instead.
      if (FURNITURE.has(name) || name === cta?.image) continue;
      if (seen.has(name)) continue;
      seen.add(name);
      images.push({ file: name, alt: '' });
      continue;
    }

    const rule = THIRD_PARTY[src];
    if (!rule) throw new Error(`${file}: unknown third-party image ${src}`);
    const key = rule.file ?? rule.src;
    if (seen.has(key)) continue;
    seen.add(key);
    // The legacy alt is kept only where it says something. A picture with a
    // credit line prints its own title as visible text, and every 福和會 photo's
    // alt is a copy-and-paste mistake — three unrelated ones read "CODEX".
    images.push({
      ...(rule.file ? { file: rule.file } : { src: rule.src }),
      alt: rule.credit ? '' : alt,
      ...(rule.credit ? { credit: rule.credit } : {}),
    });
    if (!rule.file) remote.push(rule.src);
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
    images,
    cta,
    // Pictures this site still asks another organisation's server for.
    remote,
    // Links that leave the prose and are not carried over. The one that used to
    // be here, the booklet PDF on Z20201110, is now the call to action's own
    // href, so this should stay empty — it is reported so a new one is not lost
    // quietly.
    links: out.links.filter(
      (h) => h && !/^\.\.\/Conserve\.html$/.test(h) && h !== `../images/${cta?.href}`,
    ),
    paragraphs,
  };
}

export async function sourceFiles() {
  const names = (await readdir(SOURCE_DIR))
    .filter((f) => /^Z\d{8}\.html$/.test(f))
    .sort();
  return names.map((f) => `${SOURCE_DIR}/${f}`);
}

/**
 * The slug already written into `src/content/articles/<id>/article.yaml`.
 *
 * The legacy HTML has no slug in it, so this is the one field that comes out of
 * the content file rather than out of the source. Task 4 writes it after the
 * owner has reviewed the proposals; re-running this script must give it back
 * unchanged. Empty when the file is missing or has no slug line.
 */
async function currentSlug(id) {
  const text = await readFile(`${OUT_DIR}/${id}/article.yaml`, 'utf8').catch(() => '');
  return text.match(/^slug:\s*"([^"]*)"\s*$/m)?.[1] ?? '';
}

export async function parseAll() {
  const files = await sourceFiles();
  const articles = [];
  for (const file of files) {
    const article = { ...parseArticle(file, await readFile(file, 'utf8')), source: file };
    article.slug = await currentSlug(article.id);
    articles.push(article);
  }
  return articles;
}

/** One entry of `images:`, indented two spaces, as a list of lines. */
function imageLines(image) {
  const lines = [
    image.file ? `  - file: ${yamlEscape(image.file)}` : `  - src: ${yamlEscape(image.src)}`,
  ];
  if (image.alt) lines.push(`    alt: ${yamlEscape(image.alt)}`);
  if (image.credit) {
    lines.push('    credit:');
    lines.push(`      title: ${yamlEscape(image.credit.title)}`);
    lines.push(`      source: ${yamlEscape(image.credit.source)}`);
    lines.push(`      licence: ${yamlEscape(image.credit.licence)}`);
    if (image.credit.href) lines.push(`      href: ${yamlEscape(image.credit.href)}`);
  }
  return lines;
}

/** The optional `cta:` block, as a list of lines. */
function ctaLines(cta) {
  return [
    'cta:',
    `  image: ${yamlEscape(cta.image)}`,
    `  href: ${yamlEscape(cta.href)}`,
    `  headline: ${yamlEscape(cta.headline)}`,
    ...(cta.subhead ? [`  subhead: ${yamlEscape(cta.subhead)}`] : []),
    ...(cta.items?.length
      ? [
          '  items:',
          ...cta.items.flatMap((i) => [
            `    - title: ${yamlEscape(i.title)}`,
            `      people: ${yamlEscape(i.people)}`,
          ]),
        ]
      : []),
  ];
}

export function toYaml(article) {
  return (
    [
      // Quoted on purpose: YAML 1.1 resolves a bare YYYY-MM-DD to a native
      // timestamp, and the schema rejects Date objects. Same rule as event.yaml.
      `date: "${article.date}"`,
      // Read back from the file, never chosen here. The slugs are Task 4's:
      // the owner reviews them and they are then frozen in the content files.
      // A re-run of this script must not undo that, so the value on disk wins.
      // Empty means "no title half yet", and the route is the date alone.
      `slug: "${article.slug ?? ''}"`,
      ...(article.images.length
        ? ['images:', ...article.images.flatMap(imageLines)]
        : ['images: []']),
      ...(article.cta ? ctaLines(article.cta) : []),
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
  const index = articles.map((a) => ({ id: a.id, date: a.date, slug: a.slug ?? '' }));
  await writeFile(INDEX_PATH, JSON.stringify(index, null, 2) + '\n');

  const missingImages = [];
  const present = new Set(await readdir('src/images').catch(() => []));
  const wanted = (a) => [...a.images.map((i) => i.file), a.cta?.image].filter(Boolean);
  for (const a of articles) {
    for (const file of wanted(a)) if (!present.has(file)) missingImages.push(`${a.id}/${file}`);
  }

  console.log(`wrote ${articles.length} articles to ${OUT_DIR}`);
  for (const a of articles) {
    console.log(
      `  ${a.id} ${a.images.length} image(s), ${a.paragraphs.length} paragraph(s)` +
        `${a.cta ? ', 1 call to action' : ''} — ${a.title}`,
    );
  }
  if (missingImages.length) {
    console.log(
      '\nimages referenced but not in src/images/ (run `npm run images`, or, for the' +
        '\ntwo Wikimedia pictures, `node scripts/fetch-article-images.mjs`):',
    );
    for (const m of missingImages) console.log(`  MISSING ${m}`);
  }

  const remote = articles.flatMap((a) => a.remote.map((u) => [a.id, u]));
  if (remote.length) {
    console.log("\nimages still loaded from another organisation's server:");
    for (const [id, u] of remote) console.log(`  ${id} ${u}`);
  }

  const links = articles.flatMap((a) => a.links.map((u) => [a.id, u]));
  if (links.length) {
    console.log('\nlinks that were in the prose and are not carried over:');
    for (const [id, u] of links) console.log(`  ${id} ${u}`);
  }

  return { articles, missingImages, remote };
}

if (import.meta.url === `file://${process.argv[1]}`) await migrateArticles();
