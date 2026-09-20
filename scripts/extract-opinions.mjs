// scripts/extract-opinions.mjs
//
// Turns the 保守觀點 / FRA Points of View / 保守観点 link lists at the bottom of
// legacy/Conserve{,EN,JP}.html into src/content/opinions/<locale>.yaml.
//
// Unlike events, the three lists are NOT translations of each other: zh-tw has
// 309 entries, en 57 and ja 59, and they point at largely different articles.
// So each locale gets its own independent, self-contained list and there is no
// fallback chain.
import { parseHTML } from 'linkedom';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { yamlEscape } from './migrate-legacy.mjs';
import { LEGACY_ORIGIN } from '../src/lib/site-config.mjs';

export const SOURCES = [
  { locale: 'zh-tw', file: 'legacy/Conserve.html', expected: 309 },
  { locale: 'ja', file: 'legacy/ConserveJP.html', expected: 59 },
  { locale: 'en', file: 'legacy/ConserveEN.html', expected: 57 },
];

/**
 * Re-exported only for scripts/extract-daily-news.mjs and the two tests that
 * import it through this module.
 *
 * classify() no longer uses it. The PDFs and the 2020news/ statement pages are
 * both served by this repository now (decisions 18 and 21), so nothing in the
 * opinions list points at the old origin. The daily-news extractor is the last
 * caller; Task 7 replaces its use, and Task 9 deletes the constant.
 */
export { LEGACY_ORIGIN };

/** The daily-news page, as a path to hand to getRelativeLocaleUrl(). */
export const DAILY_NEWS_PATH = 'daily-news/';

/**
 * Titles are authored with literal tabs and newlines inside the <p> — the
 * browser collapsed those to single spaces, so we do the same rather than
 * deleting them, which would join words that were visibly separated.
 */
export const squash = (s) => (s ?? '').replace(/\s+/g, ' ').trim();

/**
 * URLs and image filenames, by contrast, are padded *inside* the attribute:
 * `href="\thttps://…\t"` and `src="images/\tFraPoint\t.jpg"`. Whitespace is
 * never significant in either, and the tabs sit mid-token, so strip it all.
 * Every one of the 161 distinct thumbnails resolves under src/images/ once
 * this runs; a plain .trim() leaves 25 of them dangling.
 */
export const tighten = (s) => (s ?? '').replace(/\s+/g, '');

/**
 * Where a card points, and what that means for rendering.
 *
 * Under decision 18 nothing here may point at www.fratwn.org any more: the old
 * site is replaced on the same domain at launch, so such a link dies that day.
 * `pdf` and `local` used to be rewritten to that origin; both are now stored as
 * a key into this repository and resolved at render time.
 *
 * - `external` — an ordinary off-site article; opens in a new tab
 * - `pdf`      — a bare filename under src/assets/publications/, e.g.
 *                `OpenLetterCH.pdf`. OpinionList.astro turns it into a built
 *                URL with publicationUrl(), which throws if the file is
 *                missing, so a typo fails the build instead of 404ing.
 * - `local`    — a statement page's id, `YYYYMMDD`, migrated into
 *                src/content/articles/ (decision 21). OpinionList.astro turns
 *                it into the article's path with articlePathById().
 * - `internal` — the one promo card pointing at DailyNews.html, which the new
 *                site does have; a site-relative path, resolved per locale at
 *                render time
 * - `broken`   — one zh-tw card where the article *title* was pasted into the
 *                href. There is no URL to recover, so it renders as plain text.
 */
export function classify(rawHref) {
  const href = squash(rawHref);

  if (/^https?:\/\//i.test(href)) return { kind: 'external', href: tighten(href) };

  const tight = tighten(href);

  const pdf = tight.match(/^images\/(.+\.pdf)$/i);
  if (pdf) return { kind: 'pdf', href: pdf[1] };

  const local = tight.match(/^2020news\/Z(\d{8})\.html$/i);
  if (local) return { kind: 'local', href: local[1] };

  if (/^DailyNews\.html$/i.test(tight)) return { kind: 'internal', href: DAILY_NEWS_PATH };

  return { kind: 'broken' };
}

/**
 * The only date these cards carry is a YYYYMMDD buried in the thumbnail
 * filename (`20260804.jpg`, `ITN20240227.jpg`, `20190317_0.jpg`). 59% of cards
 * have no thumbnail or an undated one; those simply have no date, and we do not
 * invent one.
 *
 * The scan is deliberately overlapping and validating rather than "first eight
 * digits": one real filename is `202000529_1.jpg` — nine digits, evidently a
 * typo for 20200529 — and a naive reader turns it into month 00, day 52.
 * Refusing to guess which zero is spurious leaves that one card undated.
 */
export function dateFromThumb(file) {
  if (!file) return null;
  for (const m of file.matchAll(/(?=(\d{8}))/g)) {
    const [y, mo, d] = [+m[1].slice(0, 4), +m[1].slice(4, 6), +m[1].slice(6, 8)];
    if (y < 2000 || y > 2099) continue;
    const t = new Date(Date.UTC(y, mo - 1, d));
    // Rejects 2021-02-30 and friends: Date rolls them over to March.
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) continue;
    return `${m[1].slice(0, 4)}-${m[1].slice(4, 6)}-${m[1].slice(6, 8)}`;
  }
  return null;
}

/**
 * The cards, and nothing else on the page.
 *
 * `p.colp` is the class the legacy stylesheet gives an opinion card's caption,
 * and it appears nowhere else in any of the three files — including inside the
 * nav, whose <a>s would otherwise be indistinguishable. Verified against all
 * three: 309 / 57 / 59 matches, zero false positives.
 */
export function parseOpinions(html) {
  const { document } = parseHTML(html);
  const cards = [...document.querySelectorAll('a')].filter((a) => a.querySelector('p.colp'));

  return cards.map((a) => {
    const p = a.querySelector('p.colp');
    const img = a.querySelector('img');

    // Everything in the caption except the thumbnail is the title. 173 of the
    // 309 Chinese cards have no thumbnail at all, so this cannot assume one.
    const title = squash(
      [...p.childNodes]
        .filter((n) => !(n.nodeType === 1 && n.tagName === 'IMG'))
        .map((n) => n.textContent)
        .join(''),
    );

    const image = tighten(img?.getAttribute('src')).replace(/^images\//i, '') || null;
    const { kind, href } = classify(a.getAttribute('href'));

    return { title, kind, href: href ?? null, image, date: dateFromThumb(image) };
  });
}

/**
 * Hand-rolled rather than via a YAML serialiser for one reason: dates must come
 * out quoted. An unquoted 2026-08-04 is a native timestamp under YAML 1.1, the
 * schema rejects Date objects on purpose, and a serialiser that decides to emit
 * it bare would break the build in a way that looks like a schema bug.
 */
export function toYaml(locale, source, items) {
  const lines = [
    `# src/content/opinions/${locale}.yaml`,
    `# Generated by scripts/extract-opinions.mjs from ${source}. Do not edit by hand.`,
    "# Order is the legacy page's order: reverse-chronological, and the only",
    '# ordering available given 59% of the cards carry no date at all.',
    'items:',
  ];
  for (const o of items) {
    lines.push(`  - title: ${yamlEscape(o.title)}`);
    lines.push(`    kind: ${o.kind}`);
    if (o.href) lines.push(`    href: ${JSON.stringify(o.href)}`);
    if (o.image) lines.push(`    image: ${yamlEscape(o.image)}`);
    // Always quoted. See above.
    if (o.date) lines.push(`    date: "${o.date}"`);
  }
  return lines.join('\n') + '\n';
}

export async function extract() {
  await mkdir('src/content/opinions', { recursive: true });
  const report = [];

  for (const { locale, file, expected } of SOURCES) {
    const items = parseOpinions(await readFile(file, 'utf8'));

    if (items.length !== expected) {
      throw new Error(
        `${file}: found ${items.length} opinion cards, expected ${expected}. ` +
          `Either the legacy snapshot changed or the p.colp selector stopped matching.`,
      );
    }

    await writeFile(`src/content/opinions/${locale}.yaml`, toYaml(locale, file, items));

    const byKind = items.reduce((acc, o) => ({ ...acc, [o.kind]: (acc[o.kind] ?? 0) + 1 }), {});
    report.push({ locale, cards: items.length, dated: items.filter((o) => o.date).length, byKind });
  }

  for (const r of report) {
    console.log(
      `${r.locale}: ${r.cards} cards, ${r.dated} dated, ` +
        Object.entries(r.byKind).map(([k, n]) => `${k}=${n}`).join(' '),
    );
  }
  return report;
}

if (import.meta.url === `file://${process.argv[1]}`) await extract();
