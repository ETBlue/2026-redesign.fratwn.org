// scripts/migrate-legacy.mjs
import { parseHTML } from 'linkedom';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const iso = (y, m, d) =>
  `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

const RANGE_SEP = '[~～\\-–—、和及至到]';

/**
 * A date, optionally with a compact same-month end day: the source writes
 * "2026年04月11-13日", "2021年3月27~28日", "2023年8月24~28日", "2025年4月26-27日"
 * and "2021年3月27、28兩日" — note 日 appears only once, after the second day.
 *
 * An earlier draft required 日 immediately after the first day. That silently
 * dropped all five of those events, because the regex simply did not match and
 * the block was skipped as undated. The optional group is what prevents that.
 */
// The 、-separated compact form additionally inserts "兩" ("two") right before
// the final 日 — "27、28兩日" — where the other compact forms ("27~28日") do not.
// The optional (?:兩)? absorbs it without affecting any other case.
const FULL_DATE = new RegExp(
  `(\\d{4})年\\s*(\\d{1,2})月\\s*(\\d{1,2})(?:\\s*${RANGE_SEP}\\s*(\\d{1,2}))?\\s*(?:兩)?\\s*日`,
);

/**
 * An end date, if one follows immediately. The end may omit the year, or the year
 * and the month: the source writes "2019年2月27日~2019年3月2日", "2019年2月17日 至3月2日"
 * and "2026年4月11日至13日".
 *
 * Anchored with ^ against the text *after* the first date, so a date mentioned
 * later in the prose is never mistaken for the end of the event.
 */
const TRAILING_END = new RegExp(
  `^[\\s${RANGE_SEP.slice(1, -1)}]+(?:(\\d{4})年\\s*)?(?:(\\d{1,2})月\\s*)?(\\d{1,2})日`,
);

/**
 * The dot format used on translated (EN/JP) pages, which never use 年月日:
 * "2025.10.18", "2019.02.27" (zero-padded), "2025.1.6." (trailing dot),
 * and "2025.4.26-27" (compact same-month end day, same idea as FULL_DATE's
 * compact group). Tried only when FULL_DATE does not match, so Chinese
 * pages are parsed exactly as before.
 *
 * The 4-digit year is required so a version-like string such as "1.2.3"
 * is never mistaken for a date.
 */
const DOT_DATE = /(\d{4})\.(\d{1,2})\.(\d{1,2})(?:-(\d{1,2}))?\.?/;

export function parseChineseDate(text) {
  return parseChineseDates(text)?.date ?? null;
}

export function parseChineseDates(text) {
  const m = text?.match(FULL_DATE) ?? text?.match(DOT_DATE);
  if (!m) return null;

  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = iso(y, mo, d);

  const forward = (end) => (end && end > date ? end : null);

  // Compact form: "2026年04月11-13日" — the end day rides inside the same match.
  if (m[4]) return { date, dateEnd: forward(iso(y, mo, Number(m[4]))) };

  // Expanded form: "2019年2月27日~2019年3月2日", "2019年2月17日 至3月2日".
  const tail = text.slice(m.index + m[0].length);
  const e = tail.match(TRAILING_END);
  if (!e) return { date, dateEnd: null };

  const endY = e[1] ? Number(e[1]) : y;
  const endM = e[2] ? Number(e[2]) : mo;
  return { date, dateEnd: forward(iso(endY, endM, Number(e[3]))) };
}

const stripComments = (html) => html.replace(/<!--[\s\S]*?-->/g, '');

const imageName = (src) => src?.split('/').pop() ?? null;

function parseOne(block, section) {
  const titleEl = block.querySelector('p.title');
  if (!titleEl) return null;
  const title = titleEl.textContent.trim();
  if (!title || /^_+$/.test(title)) return null;

  const article = block.querySelector('article');
  const dates = parseChineseDates(article?.querySelector('b')?.textContent ?? '');
  if (!dates) return null;
  const { date, dateEnd } = dates;

  const body = [...(article?.querySelectorAll('p') ?? [])]
    .map((p) => p.textContent.trim())
    .filter(Boolean);

  // Report links: anchors inside <article>, excluding gallery anchors. Labels
  // sometimes wrap across a line break in the source markup (e.g. "新唐人電視
  // 台報導·\n之一"); collapse that to a single space so it survives as one
  // YAML scalar line instead of an embedded newline.
  const links = [...(article?.querySelectorAll('a[href]') ?? [])]
    .filter((a) => /^https?:/i.test(a.getAttribute('href')))
    .map((a) => ({ url: a.getAttribute('href'), source: a.textContent.replace(/\s+/g, ' ').trim() }))
    .filter((l) => l.source);

  // Hero: the img that is NOT class="thumbnail".
  const imgs = [...block.querySelectorAll('img')];
  const hero = imageName(
    imgs.find((i) => !i.classList.contains('thumbnail'))?.getAttribute('src'),
  );
  const thumbs = imgs
    .filter((i) => i.classList.contains('thumbnail'))
    .map((i) => imageName(i.getAttribute('src')));

  const gallery = [...new Set([hero, ...thumbs].filter(Boolean))];
  if (gallery.length === 0) return null;

  // Layout containers ("PCT", "mobileT") also carry an id attribute, and every
  // event block nested directly inside one inherits that id unless it has its
  // own — which is never true for the true containers, only for events. A
  // plausible legacy event id always starts with a run of digits (the date,
  // e.g. "20230413", "2026041113", "20251018-2"); a bare word like "PCT" does
  // not. Treating those container ids as legacyId collided two unrelated
  // events together in the byLegacyId lookup used for translation-matching.
  const rawId = block.getAttribute('id') || '';
  return {
    legacyId: /^\d{6,}/.test(rawId) ? rawId : null,
    // Provisional slug, derived from the start date. assignSlugs() fully
    // recomputes this once the whole corpus is known (it needs to see every
    // event to resolve cross-file collisions) — but a standalone parseEvents()
    // call, e.g. in a unit test, never reaches assignSlugs, so this can't be
    // left null or every caller that skips assignSlugs gets an unusable event.
    slug: date.replaceAll('-', ''),
    section, date, dateEnd, title,
    body: body.join('\n\n'),
    links, hero, gallery,
    drift: false,
  };
}

/**
 * Merge desktop/mobile duplicates of the same event within one file.
 *
 * A single signal is not enough. The legacy markup gives us three, each
 * unreliable on its own:
 *   - legacyId: authoritative when both copies have it, but frequently only
 *     one copy does — the other has no id, or carried a layout-container id
 *     ("PCT"/"mobileT") that parseOne already nulled out above.
 *   - gallery[0] (the lead photo): steady even when the title has drifted
 *     by a character ("龐培歐" vs "培歐"), but not always — some copies of
 *     the same event reference *different* lead images (20200428's two
 *     copies use 20190428_1.jpg and 20190428_3.jpg, an apparent legacy
 *     filename typo carried into both).
 *   - title: steady when the images differ, but not when the title itself
 *     drifted, and unsafe on its own across different events.
 *
 * Two blocks are the same event if they share a date and section AND agree
 * on *any one* of: legacyId, gallery[0], or title. Union-find over all
 * blocks in the file captures this without picking one signal as primary and
 * silently failing whenever that particular pair disagrees on it.
 */
export function parseEvents(html, section) {
  const { document } = parseHTML(`<body>${stripComments(html)}</body>`);

  // Blocks are <div id="…"> wrappers where present; otherwise the nearest
  // ancestor of a p.title.
  const blocks = [...document.querySelectorAll('div')].filter((d) => d.querySelector(':scope > p.title'));

  const events = [];
  for (const block of blocks) {
    const ev = parseOne(block, section);
    if (ev) events.push(ev);
  }

  const parent = events.map((_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  };
  const union = (i, j) => {
    const a = find(i);
    const b = find(j);
    if (a !== b) parent[a] = b;
  };

  const bySignal = new Map(); // signal string -> first index seen with it
  const link = (signal, i) => {
    if (signal == null) return;
    const prev = bySignal.get(signal);
    if (prev === undefined) bySignal.set(signal, i);
    else union(i, prev);
  };

  events.forEach((ev, i) => {
    if (ev.legacyId) link(`id::${ev.legacyId}`, i);
    if (ev.gallery[0]) link(`gal::${ev.date}::${ev.section}::${ev.gallery[0]}`, i);
    link(`title::${ev.date}::${ev.section}::${ev.title}`, i);
  });

  const groups = new Map();
  events.forEach((ev, i) => {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(ev);
  });

  const merged = [];
  for (const group of groups.values()) {
    // Keep the copy that carries the real legacy id, so assignSlugs and the
    // alias map see it; otherwise keep the first occurrence.
    const canonical = group.find((e) => e.legacyId) ?? group[0];
    for (const ev of group) {
      if (ev !== canonical && (ev.body !== canonical.body || ev.title !== canonical.title)) {
        canonical.drift = true;
      }
    }
    merged.push(canonical);
  }

  return merged;
}

/**
 * Assign slugs across the whole corpus. Must run once over every event, not
 * per file, because collisions cross section boundaries: 「民主之盾」論壇 lives in
 * International.html as id="20260411" and 民防聯合演訓 lives in Domestic.html as
 * id="2026041113" — different files, same start date.
 *
 * Rule 1: an event whose legacy id is exactly its start date keeps that slug.
 *   This is not cosmetic. International.html#20260411 is a real inbound deep
 *   link, and giving that slug to the other event would break it.
 * Rule 2: everything else takes -2, -3 …, ordered by section then title, so the
 *   assignment is stable across runs instead of depending on traversal order.
 */
/**
 * The English slug already in `src/content/events/<dir>/event.yaml`.
 *
 * Empty when the file is missing (a new event) or has no slug line yet. Same
 * rule, and same reason, as currentSlug() in scripts/migrate-articles.mjs.
 */
async function currentSlug(dir) {
  const text = await readFile(`src/content/events/${dir}/event.yaml`, 'utf8').catch(() => '');
  return text.match(/^slug:\s*"([^"]*)"\s*$/m)?.[1] ?? '';
}

export function assignSlugs(events) {
  const byDate = new Map();
  for (const ev of events) {
    const base = ev.date.replaceAll('-', '');
    if (!byDate.has(base)) byDate.set(base, []);
    byDate.get(base).push(ev);
  }

  const aliases = {};
  for (const [base, group] of byDate) {
    const exact = group.filter((e) => e.legacyId === base);
    const rest = group
      .filter((e) => e.legacyId !== base)
      .sort((a, b) => a.section.localeCompare(b.section) || a.title.localeCompare(b.title));

    let n = 1;
    for (const ev of [...exact, ...rest]) {
      ev.slug = n === 1 ? base : `${base}-${n}`;
      n++;
      // Record an alias for any legacy id that is not already the slug, so the
      // redirect stubs can still resolve #2026041113.
      if (ev.legacyId && ev.legacyId !== ev.slug) aliases[ev.legacyId] = ev.slug;
    }
  }
  return aliases;
}

export const SOURCES = [
  ['legacy/Domestic.html', 'domestic', 'zh-tw'],
  ['legacy/DomesticEN.html', 'domestic', 'en'],
  ['legacy/DomesticJP.html', 'domestic', 'ja'],
  ['legacy/International.html', 'international', 'zh-tw'],
  ['legacy/InternationalEN.html', 'international', 'en'],
  ['legacy/InternationalJP.html', 'international', 'ja'],
  ...Array.from({ length: 8 }, (_, i) => [`legacy/Domestic${2018 + i}.html`, 'domestic', 'zh-tw']),
  ...Array.from({ length: 6 }, (_, i) => [`legacy/International${2019 + i}.html`, 'international', 'zh-tw']),
  ['legacy/International2020JP.html', 'international', 'ja'],
];

// \x00-\x1f covers control characters, including a literal newline or tab
// that a source label might still carry — belt-and-suspenders alongside
// normalising link-label whitespace at the point of extraction.
export const yamlEscape = (s) => (/[\x00-\x1f:#\-?[\]{},&*!|>'"%@`]/.test(s) ? JSON.stringify(s) : s);

/**
 * Collapse the cross-file duplicates that parseEvents() cannot see.
 *
 * parseEvents() only dedupes within a single source file. Some events (e.g.
 * id="20240521") are cross-posted verbatim, with the same explicit legacy id,
 * onto *two* category pages (Domestic2024.html and International2024.html) — a
 * real duplication in the original site, not a desktop/mobile split. Nothing
 * catches that until the whole corpus is in hand, so same-legacy-id duplicates
 * are merged here, keeping the first occurrence (SOURCES lists Domestic files
 * before International ones, so the domestic copy wins, matching how these were
 * resolved by hand previously). Events without a legacy id are left untouched:
 * two different real events can legitimately share a date (and even a section)
 * without sharing an id, and merging on title/gallery alone across the whole
 * corpus risks collapsing them.
 *
 * Exported because scripts/build-coverage-inventory.mjs has to count the same
 * events this writes, and a second copy of the rule would drift.
 */
export function mergeCrossFileDuplicates(events) {
  const byLegacyId = new Map();
  const canonical = [];
  for (const ev of events) {
    if (!ev.legacyId) { canonical.push(ev); continue; }
    const seen = byLegacyId.get(ev.legacyId);
    if (!seen) {
      byLegacyId.set(ev.legacyId, ev);
      canonical.push(ev);
    } else if (seen.body !== ev.body || seen.title !== ev.title) {
      seen.drift = true;
    }
  }
  return canonical;
}

export async function migrate() {
  const report = [];
  const parsed = [];

  // Pass 1: parse every source. Slugs are not assigned yet, because collisions
  // cross file boundaries and can only be resolved with the whole corpus in hand.
  for (const [file, section, locale] of SOURCES) {
    let html;
    try { html = await readFile(file, 'utf8'); }
    catch { report.push(`- MISSING SOURCE \`${file}\``); continue; }

    const events = parseEvents(html, section);
    report.push(`- \`${file}\` → ${events.length} events (${locale})`);
    for (const ev of events) parsed.push({ ev, locale });
  }

  // Pass 2: assign slugs from the Chinese corpus, which is the canonical one —
  // every event has zh-tw prose, and it is what other locales fall back to.
  //
  // See mergeCrossFileDuplicates() above for why a second pass is needed.
  const canonical = mergeCrossFileDuplicates(
    parsed.filter((p) => p.locale === 'zh-tw').map((p) => p.ev),
  );
  const aliases = assignSlugs(canonical);

  // Pass 3: attach translations. legacyId is the only reliable cross-locale link,
  // since titles differ by definition; un-anchored events fall back to
  // section+date, which is ambiguous only when two same-day events in one section
  // both lack ids. That case is reported rather than guessed.
  const bySlug = new Map();
  for (const ev of canonical) {
    bySlug.set(ev.slug, { data: ev, prose: { 'zh-tw': { title: ev.title, body: ev.body, drift: ev.drift } } });
  }

  const byLegacyId = new Map(canonical.filter((e) => e.legacyId).map((e) => [e.legacyId, e]));
  const bySectionDate = new Map();
  for (const e of canonical) {
    const k = `${e.section}::${e.date}`;
    bySectionDate.set(k, (bySectionDate.get(k) ?? []).concat(e));
  }

  const unmatched = [];
  for (const { ev, locale } of parsed) {
    if (locale === 'zh-tw') continue;
    const sameDay = bySectionDate.get(`${ev.section}::${ev.date}`) ?? [];
    const match =
      (ev.legacyId && byLegacyId.get(ev.legacyId)) ||
      (sameDay.length === 1 ? sameDay[0] : null);

    if (!match) { unmatched.push({ ev, locale }); continue; }
    bySlug.get(match.slug).prose[locale] = { title: ev.title, body: ev.body, drift: ev.drift };
  }

  for (const [slug, { data, prose }] of bySlug) {
    const dir = `src/content/events/${slug}`;
    await mkdir(dir, { recursive: true });

    const yaml = [
      // Quotes are mandatory. YAML 1.1 implicit typing resolves an unquoted
      // YYYY-MM-DD scalar to a native timestamp, so js-yaml hands Astro a Date
      // object and eventSchema — which rejects Date by design — fails the entry.
      `date: "${data.date}"`,
      ...(data.dateEnd ? [`dateEnd: "${data.dateEnd}"`] : []),
      // The English slug (decision 22) is the one field that does NOT come from
      // the legacy HTML. The owner reviewed it, so it is read back off disk and
      // written out unchanged. If this script invented one, a re-run would
      // silently change published URLs.
      `slug: "${await currentSlug(slug)}"`,
      `section: ${data.section}`,
      // Every block in gallery.length's guard has at least one image, but not
      // every block has a non-thumbnail one — some legacy blocks mark every
      // <img> class="thumbnail". Omit the line rather than writing `hero:
      // null`: eventSchema's hero is optional and its .transform() already
      // falls back to gallery[0], so a missing key gets the same result a
      // present one would, without handing Zod a null where it expects a
      // string.
      ...(data.hero ? [`hero: ${yamlEscape(data.hero)}`] : []),
      'gallery:',
      ...data.gallery.map((g) => `  - ${g}`),
      ...(data.links.length
        ? ['links:', ...data.links.flatMap((l) => [`  - url: ${l.url}`, `    source: ${yamlEscape(l.source)}`])]
        : []),
      '',
    ].join('\n');
    await writeFile(`${dir}/event.yaml`, yaml);

    for (const [locale, p] of Object.entries(prose)) {
      const summary = p.body.split('\n\n')[0]?.slice(0, 80) ?? '';
      const md = [
        '---',
        `title: ${yamlEscape(p.title)}`,
        summary ? `summary: ${yamlEscape(summary)}` : '',
        'translation: human',
        '---',
        '',
        p.body,
        '',
      ].filter((l) => l !== '').join('\n');
      await writeFile(`${dir}/${locale}.md`, md);
    }
  }

  // The alias map is consumed by src/lib/legacy-map.ts so #2026041113 still resolves.
  await writeFile('src/lib/legacy-aliases.json', JSON.stringify(aliases, null, 2) + '\n');

  const drifted = [...bySlug.entries()].filter(([, v]) => Object.values(v.prose).some((p) => p.drift));
  const lines = [
    '# Migration report', '',
    `Generated from ${SOURCES.length} legacy files.`, '',
    `**Events written: ${bySlug.size}**`, '',
    '## Per-source counts', '', ...report, '',
    '## Legacy id aliases', '',
    Object.keys(aliases).length
      ? Object.entries(aliases).map(([k, v]) => `- \`#${k}\` → \`${v}\``).join('\n')
      : '_None — every legacy id was already its start date._',
    '',
    '## Translations that could not be matched to a Chinese event', '',
    unmatched.length
      ? unmatched.map(({ ev, locale }) => `- ${locale} \`${ev.date}\` "${ev.title}" — no anchor id and more than one same-day event in ${ev.section}. Match it by hand.`).join('\n')
      : '_None._',
    '',
    '## Events whose duplicate copies disagreed', '',
    drifted.length
      ? drifted.map(([s]) => `- \`${s}\` — the desktop and mobile copies differ; the first was kept. Check it.`).join('\n')
      : '_None._',
    '',
  ];
  await writeFile('docs/migration-report.md', lines.join('\n'));
  console.log(
    `wrote ${bySlug.size} events; ${drifted.length} drifted, ${unmatched.length} unmatched translations`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) await migrate();
