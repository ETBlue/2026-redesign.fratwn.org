// scripts/extract-daily-news-days.mjs
//
// Turns the 2,087 snapshotted 十分鐘知天下 day pages in legacy/daily/{YYYY}/ into
// one content file per day, src/content/daily-news/days/{YYYY}/{YYYYMMDD}.yaml.
//
// scripts/extract-daily-news.mjs builds the *index* — the list of dates. This
// script builds the days themselves. The two are separate because the index
// comes from six listing pages and the days come from 2,087 individual ones.
//
// The point of the exercise (decision 20): the old page prints 焦點 — about four
// highlights — and then prints the very same sentences again under 分區. One
// screen, every highlight twice. Here each news item is stored once, and a
// highlight is `focus: true` on that one record.
import { parseHTML } from 'linkedom';
import { readFile, readdir, writeFile, mkdir, rm } from 'node:fs/promises';

export const LEGACY_DIR = 'legacy/daily';
export const OUT_DIR = 'src/content/daily-news/days';

/**
 * Pages per year, as scripts/fetch-daily-news.mjs saved them. 2025 is one short
 * of 365 and 2020 starts in November: those gaps are in the old site too. See
 * MISSING below.
 */
export const EXPECTED_BY_YEAR = {
  2026: 222,
  2025: 364,
  2024: 366,
  2023: 365,
  2022: 365,
  2021: 356,
  2020: 49,
};

export const EXPECTED_TOTAL = 2087;

/**
 * The one day listed in the index that has no page to extract.
 * `https://www.fratwn.org/20251029.html` answers 200 with a 140-byte stub, so
 * there was never anything to download. See docs/daily-news-fetch-report.md.
 */
export const MISSING = ['2025-10-29'];

/**
 * All whitespace removed, not collapsed.
 *
 * Used for comparing a 焦點 entry with a 分區 item. The two are typed
 * separately, and the spacing around ASCII drifts between the copies — one says
 * `550 億歐元`, the other `550億歐元`. Removing whitespace outright makes that
 * difference invisible, which is what the comparison wants; `squash` below is
 * what the stored text keeps.
 */
export const tight = (s) => (s ?? '').replace(/\s+/g, '');

/**
 * Every run of whitespace becomes one space, then trim.
 *
 * `\s` covers the NBSP the pages are full of (`&nbsp;`), the literal tabs the
 * authoring tool left inside attributes and the newlines between them. Single
 * spaces inside ASCII runs — `SK 海力士`, `550 億歐元` — are real and survive.
 */
export const squash = (s) => (s ?? '').replace(/\s+/g, ' ').trim();

/**
 * 🌍 🌎 🌏 and 🌐, as characters and as the bare numeric entities the pages
 * actually use.
 *
 * The old pages write `&#127757` with **no closing semicolon**, so an HTML
 * parser is free to read it either way; linkedom decodes it. Both spellings are
 * stripped, because which one survives is not something this script should
 * depend on.
 *
 * 🌍/🌎/🌏 mark the world region on a 2020-shape 焦點 entry. 🌐 is the whole
 * visible text of a source link. Neither is content.
 */
export const GLOBES = /[\u{1F30D}-\u{1F310}]|&#12775[7-9];?|&#127760;?/gu;

export const stripGlobes = (s) => (s ?? '').replace(GLOBES, '');

/**
 * A `<b>` that labels a country, as opposed to the six other `<b>`s on a page.
 *
 * The year, month, day, 每日, 國際新聞, 焦點 and 分區 headings are all `<b>`
 * too. `font-size:30px` alone is not enough — the year is `font-size:30px;
 * font-weight:1400; color:CadetBlue` — so the colour is checked as well. That
 * pair holds on all 2,087 pages.
 */
export function countryName(el) {
  if (el.tagName !== 'B') return null;
  const style = tight(el.getAttribute('style'));
  if (!style.includes('font-size:30px') || !style.includes('color:black')) return null;
  const name = squash(el.textContent);
  return name || null;
}

/** The four world-region banners that open each 分區 block. */
export const BANNER = /(?:IndoAsia|EuroRussia|America|AsiaAfrica)\.jpg/;

export const isBanner = (el) =>
  el.tagName === 'IMG' && BANNER.test(tight(el.getAttribute('src')));

/**
 * The source link on an item: `<a target="_blank"><abbr title="原始新聞連結">🌐
 * </abbr></a>`, sitting after the item's text.
 *
 * Identified by the abbr, never by the href. A day page's only other outbound
 * link is the association's own Facebook page in the footer, and in 2020–2021
 * that is the *only* outbound link on the page — so anything that trusted an
 * href would file the Facebook link as a news source.
 */
export function sourceHref(el) {
  if (el.tagName !== 'A') return null;
  const abbr = el.querySelector('abbr');
  if (!abbr || squash(abbr.getAttribute('title')) !== '原始新聞連結') return null;
  // href is authored as `href ="\thttps://…\t"`, so whitespace is removed
  // rather than trimmed — same defect as the index hrefs.
  const href = tight(el.getAttribute('href'));
  return /^https?:\/\/\S+$/.test(href) ? href : null;
}

/**
 * The `<div>` holding the 焦點 entries, and the block that introduces it.
 *
 * Found through the `<b>焦點</b>` heading rather than by a CSS selector: the
 * heading's own markup is stable across all 2,087 pages, while the container's
 * style attribute is not (`height:300px` in 2020, `text-indent:-47pt` in 2026).
 * From the heading, climb to the outermost block still inside its section, and
 * take the next element — a `<div>` on every page.
 */
export function focusBlock(document) {
  const heading = [...document.querySelectorAll('b')].find(
    (b) => squash(b.textContent) === '焦點',
  );
  if (!heading) return null;

  let top = heading;
  while (
    top.parentElement &&
    !['SECTION', 'BODY', 'DIV'].includes(top.parentElement.tagName)
  ) {
    top = top.parentElement;
  }
  const container = top.nextElementSibling;
  return container && container.tagName === 'DIV' ? { heading, top, container } : null;
}

/**
 * The 焦點 highlights, in page order.
 *
 * One entry per child element: a `<div>` per highlight in the 2020 shape, a
 * `<p>` per highlight from 2021 on. The world-region marker — a `<b>🌏</b>` in
 * 2020, an `<img alt="印太">` from 2021 — carries no text worth keeping, so the
 * entry is just its text with the globes taken out.
 */
export function readFocus(container) {
  const out = [];
  for (const child of container.children) {
    const text = squash(stripGlobes(child.textContent));
    if (text) out.push(text);
  }
  return out;
}

/**
 * Every 分區 item on the page, in order, as `{region, text, href, block}`.
 *
 * A single walk over the document, because the two page shapes nest differently
 * and neither can be reached with one selector. In 2020 the banner sits in its
 * own `<section>` and the items follow in the next one; from 2021 the banner and
 * its items share a `<section>`. Walking in document order makes that
 * difference disappear.
 *
 * The state the walk keeps:
 *
 * - **started** — nothing counts until the first banner. The `分區 國際新聞`
 *   heading is loose text between the 焦點 block and the first banner, and
 *   without this it would be collected as an item.
 * - **region** — the last country `<b>` seen. A banner clears it: the first
 *   items of a world region can precede any country label.
 * - **breaks** — consecutive `<br>`s. One `<br>` separates a country label from
 *   its text; two or more separate one news item from the next. This is what
 *   makes 印度's three sentences three records rather than one paragraph.
 *
 * `block` groups the items that share one country label, and exists only for
 * the 焦點 matching below — a 2020 highlight is sometimes a whole block.
 */
export function readItems(document, skip) {
  const items = [];
  let region = null;
  let block = 0;
  let buffer = '';
  let href = null;
  let breaks = 0;
  let started = false;

  const flush = () => {
    const text = squash(buffer);
    if (text) items.push({ region, text, href, block });
    buffer = '';
    href = null;
    breaks = 0;
  };

  const walk = (node) => {
    for (const child of node.childNodes) {
      // Element.
      if (child.nodeType === 1) {
        if (child === skip || child.tagName === 'FOOTER') continue;

        if (isBanner(child)) {
          flush();
          region = null;
          block += 1;
          started = true;
          continue;
        }
        if (!started) {
          walk(child);
          continue;
        }

        const name = countryName(child);
        if (name) {
          flush();
          region = name;
          block += 1;
          continue;
        }
        if (child.tagName === 'BR') {
          breaks += 1;
          continue;
        }
        const src = sourceHref(child);
        if (src) {
          // Belongs to the text already in the buffer, and its own text is a
          // globe, so the anchor is not descended into.
          href = src;
          continue;
        }
        walk(child);
        continue;
      }

      // Text.
      if (child.nodeType === 3) {
        if (!started) continue;
        const text = squash(stripGlobes(child.data));
        if (!text) continue;
        if (breaks >= 2) flush();
        buffer = buffer ? `${buffer} ${text}` : text;
        breaks = 0;
      }
    }
  };

  walk(document.body ?? document);
  flush();
  return items;
}

/**
 * The form two pieces of text are compared in: whitespace gone, and no trailing
 * sentence punctuation.
 *
 * The 焦點 copy and the 分區 copy are typed separately, so the final 。 is
 * present in one and missing in the other often enough to matter. Dropping it
 * from both ends is the only edit made to the text before comparing — nothing
 * inside a sentence is touched, so two different items can never be made equal
 * by it.
 */
export const key = (s) => tight(s).replace(/[。，、；;,.]+$/u, '');

/**
 * All the spellings under which one 分區 item can be quoted in 焦點.
 *
 * The country label is markup on the 分區 side and prose on the 焦點 side, and
 * the editors moved it around when they wrote the highlight:
 *
 * | 分區 | 焦點 | key that matches |
 * |---|---|---|
 * | 南韓 · 12月出口大增… | 12月出口大增… | the text alone |
 * | 英國 · 下議院以521:73票通過脫歐協議。 | 英國下議院以521:73票通過脫歐協議。 | country + text |
 * | 葉門 · 阿聯撤出所有殘餘部隊。 | 阿聯撤出所有葉門殘餘部隊。 | text, country deleted from the entry |
 */
export function itemKeys(item) {
  const region = tight(item.region ?? '');
  const text = tight(item.text);
  const out = new Set([key(text), key(region + text)]);
  if (region) out.add(key(text.split(region).join('')));
  out.delete('');
  return out;
}

/**
 * The items of a country block, joined — the 2020 highlight that quotes a whole
 * block rather than one sentence. Returns a `key` → indices map.
 */
export function blockKeys(items) {
  const blocks = new Map();
  for (let i = 0; i < items.length; i += 1) {
    if (!blocks.has(items[i].block)) blocks.set(items[i].block, []);
    blocks.get(items[i].block).push(i);
  }
  const out = new Map();
  for (const idx of blocks.values()) {
    if (idx.length < 2) continue;
    const joined = idx.map((i) => items[i].text).join('');
    const region = tight(items[idx[0]].region ?? '');
    for (const k of [key(joined), key(region + joined)]) {
      if (k && !out.has(k)) out.set(k, idx);
    }
  }
  return out;
}

/**
 * Turns one 焦點 entry into a flag on the item or items it duplicates.
 *
 * Returns the indices the entry covers, or `null` when it covers none. Four
 * rules are tried in order, each of them an **equality** on `key` — never a
 * prefix, a substring or a similarity score. A near-match would flag the wrong
 * record, and that is worse than not matching: an unmatched entry is kept as
 * its own item and counted in the report, so nothing is lost either way.
 *
 * 1. one item, under any of its `itemKeys`;
 * 2. one country block, joined;
 * 3. one item, after the country name is deleted from the *entry*;
 * 4. an entry that is several items joined with `；`, where **every** part
 *    matches rule 1 or 2. A part that matches nothing fails the whole entry.
 */
export function matchFocus(entry, items, index, blocks) {
  const k = key(entry);
  if (!k) return null;

  if (index.has(k)) return [index.get(k)];
  if (blocks.has(k)) return blocks.get(k);

  for (let i = 0; i < items.length; i += 1) {
    const region = tight(items[i].region ?? '');
    if (!region) continue;
    const stripped = key(tight(entry).split(region).join(''));
    if (stripped && stripped === key(items[i].text)) return [i];
  }

  const parts = entry.split(/[；;]/).map(key).filter(Boolean);
  if (parts.length >= 2) {
    const hits = [];
    for (const part of parts) {
      if (index.has(part)) hits.push(index.get(part));
      else if (blocks.has(part)) hits.push(...blocks.get(part));
      else return null;
    }
    return [...new Set(hits)];
  }
  return null;
}

/**
 * One page's HTML → `{date, items, unmatched}`.
 *
 * `unmatched` holds the 焦點 entries that matched no 分區 item. They are not
 * dropped: each becomes an item of its own with no region, exactly as spec §6.2
 * says, and the count is reported so the loss stays visible.
 */
export function parseDay(html, date) {
  const { document } = parseHTML(html);

  const block = focusBlock(document);
  if (!block) throw new Error(`${date}: no 焦點 heading — the page shape changed`);

  const focus = readFocus(block.container);
  const items = readItems(document, block.container);

  const index = new Map();
  for (let i = 0; i < items.length; i += 1) {
    for (const k of itemKeys(items[i])) if (!index.has(k)) index.set(k, i);
  }
  const blocks = blockKeys(items);

  const unmatched = [];
  for (const entry of focus) {
    const hit = matchFocus(entry, items, index, blocks);
    if (hit) for (const i of hit) items[i].focus = true;
    else unmatched.push(entry);
  }
  for (const entry of unmatched) {
    items.push({ region: null, text: entry, href: null, focus: true, block: -1 });
  }

  // Two records with the same text would put the same sentence on screen twice
  // — the defect this whole task exists to remove. It happens when a page
  // repeats an item under two world regions. The first record wins and keeps
  // whichever href and focus flag the pair has between them.
  const seen = new Map();
  const unique = [];
  let duplicates = 0;
  for (const item of items) {
    const key = tight(item.text);
    const first = seen.get(key);
    if (first) {
      first.href ??= item.href;
      if (item.focus) first.focus = true;
      duplicates += 1;
      continue;
    }
    seen.set(key, item);
    unique.push(item);
  }

  if (unique.length === 0) throw new Error(`${date}: parsed to no items at all`);

  return {
    date,
    items: unique.map(({ region, text, href, focus }) => ({
      ...(region ? { region } : {}),
      text,
      ...(href ? { href } : {}),
      ...(focus ? { focus: true } : {}),
    })),
    focusEntries: focus.length,
    unmatched,
    duplicates,
  };
}

/**
 * Hand-rolled, for the same reason as the index: a date must come out quoted.
 * Unquoted, `2026-08-10` is a native timestamp under YAML 1.1, and the schema
 * rejects Date objects on purpose. Every other value goes through
 * JSON.stringify, which is valid YAML double-quoted scalar syntax and is the
 * only thing here that can survive a `#`, a `:` or a quote inside the text.
 */
export function toYaml(day) {
  const lines = [
    `# ${OUT_DIR}/${day.date.slice(0, 4)}/${day.date.replaceAll('-', '')}.yaml`,
    '# Generated by scripts/extract-daily-news-days.mjs from',
    `# ${LEGACY_DIR}/${day.date.slice(0, 4)}/${day.date.replaceAll('-', '')}.html.`,
    '# Do not edit by hand.',
    '#',
    '# Each news item appears once. `focus: true` marks what the old page',
    '# repeated in its 焦點 block (decision 20).',
    `date: "${day.date}"`,
    'items:',
  ];
  for (const it of day.items) {
    if (it.region) {
      lines.push(`  - region: ${JSON.stringify(it.region)}`);
      lines.push(`    text: ${JSON.stringify(it.text)}`);
    } else {
      lines.push(`  - text: ${JSON.stringify(it.text)}`);
    }
    if (it.href) lines.push(`    href: ${JSON.stringify(it.href)}`);
    if (it.focus) lines.push('    focus: true');
  }
  return lines.join('\n') + '\n';
}

/** `legacy/daily/2026/20260810.html` → `2026-08-10`. */
export function dateOf(file) {
  const m = file.match(/^(\d{4})(\d{2})(\d{2})\.html$/);
  if (!m) throw new Error(`${file}: not a day page filename`);
  return `${m[1]}-${m[2]}-${m[3]}`;
}

export async function extract({ write = true } = {}) {
  const years = (await readdir(LEGACY_DIR, { withFileTypes: true }))
    .filter((d) => d.isDirectory() && /^\d{4}$/.test(d.name))
    .map((d) => d.name)
    .sort();

  const days = [];
  const failures = [];

  for (const year of years) {
    const files = (await readdir(`${LEGACY_DIR}/${year}`))
      .filter((f) => f.endsWith('.html'))
      .sort();

    if (files.length !== EXPECTED_BY_YEAR[year]) {
      throw new Error(
        `${LEGACY_DIR}/${year}: ${files.length} pages on disk, expected ` +
          `${EXPECTED_BY_YEAR[year]}. Run \`npm run daily-news:fetch\` first.`,
      );
    }

    if (write) await mkdir(`${OUT_DIR}/${year}`, { recursive: true });

    for (const file of files) {
      const date = dateOf(file);
      try {
        const day = parseDay(await readFile(`${LEGACY_DIR}/${year}/${file}`, 'utf8'), date);
        days.push(day);
        // A page that parses to nothing throws above, so no empty file is ever
        // written — the date lands in `failures` instead.
        if (write) await writeFile(`${OUT_DIR}/${year}/${file.replace(/\.html$/, '.yaml')}`, toYaml(day));
      } catch (err) {
        failures.push({ date, message: err.message });
      }
    }
  }

  if (days.length + failures.length !== EXPECTED_TOTAL) {
    throw new Error(
      `read ${days.length + failures.length} pages in total, expected ${EXPECTED_TOTAL}`,
    );
  }

  return { days, failures, summary: summarise(days, failures) };
}

/** The numbers docs/migration-report.md prints. */
export function summarise(days, failures) {
  const items = days.reduce((n, d) => n + d.items.length, 0);
  const withHref = days.reduce((n, d) => n + d.items.filter((i) => i.href).length, 0);
  const focus = days.reduce((n, d) => n + d.items.filter((i) => i.focus).length, 0);
  const unmatched = days.reduce((n, d) => n + d.unmatched.length, 0);
  const focusEntries = days.reduce((n, d) => n + d.focusEntries, 0);
  const duplicates = days.reduce((n, d) => n + d.duplicates, 0);

  const sorted = [...days].sort((a, b) => a.items.length - b.items.length || a.date.localeCompare(b.date));
  const byYear = {};
  for (const d of days) {
    const y = d.date.slice(0, 4);
    byYear[y] ??= { days: 0, items: 0, withHref: 0, focus: 0, unmatched: 0 };
    byYear[y].days += 1;
    byYear[y].items += d.items.length;
    byYear[y].withHref += d.items.filter((i) => i.href).length;
    byYear[y].focus += d.items.filter((i) => i.focus).length;
    byYear[y].unmatched += d.unmatched.length;
  }

  return {
    days: days.length,
    items,
    withHref,
    focus,
    focusEntries,
    unmatched,
    duplicates,
    failures: failures.length,
    smallest: sorted[0],
    largest: sorted.at(-1),
    byYear,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // Written fresh every run. Without this, a day that stops parsing leaves its
  // last good file behind and the coverage table still reads 2087.
  await rm(OUT_DIR, { recursive: true, force: true });
  const { summary, failures } = await extract();
  const s = summary;
  console.log(`${s.days} days, ${s.items} items, ${s.withHref} with a source link`);
  console.log(`${s.focusEntries} 焦點 entries: ${s.focusEntries - s.unmatched} folded onto an existing item, ${s.unmatched} kept as items of their own`);
  console.log(`${s.focus} items carry focus: true`);
  console.log(`${s.duplicates} repeated texts folded into the first record`);
  console.log(`largest ${s.largest.date} (${s.largest.items.length}), smallest ${s.smallest.date} (${s.smallest.items.length})`);
  for (const [y, v] of Object.entries(s.byYear).sort((a, b) => b[0].localeCompare(a[0]))) {
    console.log(`  ${y}: ${v.days} days, ${v.items} items, ${v.withHref} with a source link, ${v.unmatched} unmatched 焦點`);
  }
  if (failures.length) {
    console.error(`\n${failures.length} pages parsed to nothing:`);
    for (const f of failures) console.error(`  ${f.date}: ${f.message}`);
    process.exitCode = 1;
  }
}
