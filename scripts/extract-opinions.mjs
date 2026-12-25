// scripts/extract-opinions.mjs
//
// Turns the 保守觀點 / FRA Points of View / 保守観点 link lists at the bottom of
// legacy/Conserve{,EN,JP}.html into src/content/opinions/<locale>.yaml.
//
// Unlike events, the three lists are NOT translations of each other: zh-tw has
// 309 entries, en 57 and ja 59, and they point at largely different articles.
// So each locale gets its own independent, self-contained list and there is no
// fallback chain.
//
// The English and Japanese lists also get the pieces the old site shows on its
// home page only. See HOME_ONLY below.
//
// One of the 309 zh-tw cards is not an opinion — it is a link to another page
// of this site — and it is not written out. See isSectionNavCard below for what
// it is and why it is dropped here rather than in parseOpinions().
import { parseHTML } from 'linkedom';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { yamlEscape } from './migrate-legacy.mjs';

/**
 * The three lists.
 *
 * `expected` is what the legacy page holds — the selector check, and the number
 * scripts/build-coverage-inventory.mjs counts the old site by.
 *
 * `written` is what the YAML gets. It is one lower for zh-tw, because one card
 * there is not an opinion; see SECTION_NAV_CARD below.
 */
export const SOURCES = [
  { locale: 'zh-tw', file: 'legacy/Conserve.html', expected: 329, written: 328 },
  { locale: 'ja', file: 'legacy/ConserveJP.html', expected: 59, written: 59 },
  { locale: 'en', file: 'legacy/ConserveEN.html', expected: 57, written: 56 },
];

/**
 * Pieces the old site shows on a home page only.
 *
 * The old English and Japanese home pages each show three newest pieces. Two
 * of them are on no 保守價值 page: the old site added them to the home pages
 * and not to ConserveEN.html or ConserveJP.html. They are written into the
 * list of the same locale, at their place by date, so the new site does not
 * lose them. docs/open-questions.md asks whether that is the right place.
 *
 * Each home page holds its cards twice, once for the desktop and once for the
 * phone. On indexEN.html the phone copy still carries the titles of older
 * pieces over the new links, so the first copy is the one that is read.
 *
 * `hrefs` names the pieces. A card of a home page that is not named here is
 * already in the list, read from the 保守價值 page.
 */
export const HOME_ONLY = [
  {
    locale: 'ja',
    file: 'legacy/indexJP.html',
    hrefs: [
      'https://www.taipeitimes.com/News/editorials/archives/2026/09/04/2003863645',
      'https://www.taipeitimes.com/News/editorials/archives/2026/03/26/2003854475',
    ],
  },
  {
    locale: 'en',
    file: 'legacy/indexEN.html',
    hrefs: [
      'https://www.taipeitimes.com/News/editorials/archives/2026/09/04/2003863645',
      'https://www.taipeitimes.com/News/editorials/archives/2026/03/26/2003854475',
    ],
  },
];

/**
 * The daily-news page, as a path to hand to getRelativeLocaleUrl().
 *
 * It nests under 保守價值 since decision 31. Written out here rather than
 * imported from src/lib/daily-news.ts because this is a plain Node script and
 * that module is TypeScript; tests/opinions.test.ts pins the two agree.
 */
export const DAILY_NEWS_PATH = 'conservative-values/daily-news/';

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
 * The one card that is navigation, not an opinion.
 *
 * `legacy/Conserve.html` opens its list with a promo card for
 * 福和會「十分鐘知天下」每日國際新聞集錦, pointing at `DailyNews.html`. It is a
 * link to another page of the site sitting in a list of published articles.
 *
 * Owner decision 30, 2026-09-23 drops it from the written list: 十分鐘知天下 is
 * a tab of the 保守價值 strip now (src/lib/values-tabs.ts), so the section links
 * that page from every one of its pages, and the list holds articles only.
 *
 * It is dropped here, at the writing step, and NOT inside parseOpinions().
 * parseOpinions() is what scripts/build-coverage-inventory.mjs reads the old
 * site with, and the old site really does serve 309 cards. Filtering there
 * would make the card vanish from both sides of the coverage diff and the loss
 * would go unrecorded. As it is, the diff reports it, and KNOWN_LOSSES in that
 * file holds it as a named exception with this reason.
 *
 * `classify()` still maps `DailyNews.html` to `{kind: 'internal'}` — the check
 * below needs it, and so would any second card of the kind.
 */
export const isSectionNavCard = (card) =>
  card.kind === 'internal' && card.href === DAILY_NEWS_PATH;

/**
 * Drops a card whose link already appeared earlier in the same list.
 *
 * `legacy/ConserveEN.html` has the card "Pelosi has succeeded in highlighting
 * Taiwan" twice, next to each other, with the same link. The old page showed it
 * twice. The list here shows it once. The first card is kept, so the order does
 * not change. A card with no link is never treated as a repeat.
 *
 * Like the navigation card above, this runs at the writing step and NOT inside
 * parseOpinions(). The coverage inventory still reads 57 English cards, and
 * KNOWN_LOSSES in scripts/build-coverage-inventory.mjs holds the second copy as
 * a named exception.
 *
 * Returns the kept cards and the dropped ones.
 */
export function dropRepeatedLinks(cards) {
  const seen = new Set();
  const kept = [];
  const dropped = [];
  for (const card of cards) {
    const key = card.href ? `${card.kind}|${card.href}` : null;
    if (key && seen.has(key)) {
      dropped.push(card);
      continue;
    }
    if (key) seen.add(key);
    kept.push(card);
  }
  return { kept, dropped };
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
 * The cards of a home page that link one of `hrefs`, in the order of `hrefs`.
 *
 * A home page card is `<a href><img><p>title</p></a>`, with no `p.colp`. The
 * first card with a given link is taken; see HOME_ONLY for why. Throws when a
 * link is not on the page, because that means the old page changed.
 */
export function parseHomeCards(html, hrefs) {
  const { document } = parseHTML(html);
  const anchors = [...document.querySelectorAll('a[href]')].filter(
    (a) => a.querySelector('img') && a.querySelector('p'),
  );
  return hrefs.map((wanted) => {
    const a = anchors.find((el) => tighten(el.getAttribute('href')) === wanted);
    if (!a) throw new Error(`no home page card links ${wanted}`);
    const image = tighten(a.querySelector('img').getAttribute('src')).replace(/^images\//i, '') || null;
    const { kind, href } = classify(a.getAttribute('href'));
    return {
      title: squash(a.querySelector('p').textContent),
      kind,
      href: href ?? null,
      image,
      date: dateFromThumb(image),
    };
  });
}

/** The home-only cards of one locale, read from legacy/. Empty for a locale with none. */
export async function homeOnlyCards(locale) {
  const out = [];
  for (const source of HOME_ONLY.filter((s) => s.locale === locale)) {
    for (const card of parseHomeCards(await readFile(source.file, 'utf8'), source.hrefs)) {
      out.push({ ...card, source: source.file });
    }
  }
  return out;
}

/**
 * Puts each extra card into a newest-first list at its place by date: before
 * the first dated card that is older. A card whose link the list already has
 * is not added again. An extra card with no date goes to the top.
 */
export function insertByDate(list, extras) {
  const out = [...list];
  for (const card of extras) {
    if (card.href && out.some((o) => o.kind === card.kind && o.href === card.href)) continue;
    const at = card.date ? out.findIndex((o) => o.date && o.date < card.date) : 0;
    out.splice(at === -1 ? out.length : at, 0, card);
  }
  return out;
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

  for (const { locale, file, expected, written } of SOURCES) {
    const items = parseOpinions(await readFile(file, 'utf8'));

    if (items.length !== expected) {
      throw new Error(
        `${file}: found ${items.length} opinion cards, expected ${expected}. ` +
          `Either the legacy snapshot changed or the p.colp selector stopped matching.`,
      );
    }

    const notNav = items.filter((o) => !isSectionNavCard(o));
    const { kept, dropped: repeats } = dropRepeatedLinks(notNav);
    if (kept.length !== written) {
      throw new Error(
        `${file}: ${items.length - notNav.length} navigation cards and ` +
          `${repeats.length} repeated links dropped, leaving ` +
          `${kept.length}, but SOURCES says ${written}. Either the legacy page changed ` +
          'or a card the list should keep is being read as navigation or as a repeat.',
      );
    }

    const home = await homeOnlyCards(locale);
    const all = insertByDate(kept, home);
    if (all.length !== kept.length + home.length) {
      throw new Error(
        `${locale}: a home-only card is already in ${file}. Take its link out of HOME_ONLY.`,
      );
    }
    const sources = [file, ...new Set(home.map((c) => c.source))].join(' and ');
    await writeFile(`src/content/opinions/${locale}.yaml`, toYaml(locale, sources, all));

    const byKind = all.reduce((acc, o) => ({ ...acc, [o.kind]: (acc[o.kind] ?? 0) + 1 }), {});
    report.push({
      locale,
      cards: items.length,
      written: kept.length,
      home: home.length,
      nav: items.length - notNav.length,
      repeats: repeats.length,
      dated: all.filter((o) => o.date).length,
      byKind,
    });
  }

  for (const r of report) {
    console.log(
      `${r.locale}: ${r.cards} cards on the legacy page, ${r.written} written ` +
        `(${r.nav} navigation and ${r.repeats} repeated links dropped), ` +
        (r.home ? `${r.home} more from the home page, ` : '') +
        `${r.dated} dated, ` +
        Object.entries(r.byKind).map(([k, n]) => `${k}=${n}`).join(' '),
    );
  }
  return report;
}

if (import.meta.url === `file://${process.argv[1]}`) await extract();
