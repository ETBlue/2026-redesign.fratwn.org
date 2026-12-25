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

/**
 * Build one event from its parts.
 *
 * The parts arrive two ways, because the old site writes events two ways. See
 * eventParts() and segmentParts() below. Everything after the parts are in hand
 * is identical, so it lives here once.
 */
function buildEvent({ titleEl, article, imgs: allImgs, rawId }, section) {
  if (!titleEl) return null;
  // A wrapper can hold the page's social icons too, when it is the last one.
  const imgs = allImgs.filter((i) => !isFurniture(i));
  const title = titleEl.textContent.trim();
  if (!title || /^_+$/.test(title)) return null;

  const dates = parseChineseDates(article?.querySelector('b')?.textContent ?? '');
  if (!dates) return null;
  const { date, dateEnd } = dates;

  // Report links: anchors inside <article>, excluding gallery anchors. Labels
  // sometimes wrap across a line break in the source markup (e.g. "新唐人電視
  // 台報導·\n之一"); collapse that to a single space so it survives as one
  // YAML scalar line instead of an embedded newline.
  const links = [...(article?.querySelectorAll('a[href]') ?? [])]
    .filter((a) => /^https?:/i.test(a.getAttribute('href')))
    .map((a) => ({ url: a.getAttribute('href'), source: a.textContent.replace(/\s+/g, ' ').trim() }))
    .filter((l) => l.source);

  // The prose: every <p> of the article, except a <p> whose words are all inside
  // press links. The old site gives each press link its own <p>, and copying
  // those too printed every label twice on the event page: as plain text at the
  // end of the story, and as links under 相關報導. The links list above already
  // holds them.
  const isPress = (a) => /^https?:/i.test(a?.getAttribute('href') ?? '');
  const isOnlyLinks = (p) => {
    // <a href><p>label</p></a>, the shape most old pages use.
    if (isPress(p.closest('a[href]'))) return true;
    // <p><a href>label</a></p>.
    const anchors = [...p.querySelectorAll('a[href]')].filter(isPress);
    if (anchors.length === 0) return false;
    const inLinks = anchors.map((a) => a.textContent).join('').replace(/\s+/g, '');
    return inLinks === p.textContent.replace(/\s+/g, '');
  };
  const body = [...(article?.querySelectorAll('p') ?? [])]
    .filter((p) => !isOnlyLinks(p))
    .map((p) => p.textContent.trim())
    .filter(Boolean);

  // Hero: the img that is NOT class="thumbnail".
  const hero = imageName(
    imgs.find((i) => !i.classList.contains('thumbnail'))?.getAttribute('src'),
  );
  // Every photo of the block, in page order, the hero first. A second or third
  // large photo has no class="thumbnail" either, so the gallery cannot be "the
  // hero plus the thumbnails": that rule dropped 20190822_1.jpg and others.
  const photos = imgs.map((i) => imageName(i.getAttribute('src')?.replace(/\s+/g, '')));

  const gallery = [...new Set([hero, ...photos].filter(Boolean))];
  if (gallery.length === 0) return null;

  // Layout containers ("PCT", "mobileT") also carry an id attribute, and every
  // event block nested directly inside one inherits that id unless it has its
  // own — which is never true for the true containers, only for events. A
  // plausible legacy event id always starts with a run of digits (the date,
  // e.g. "20230413", "2026041113", "20251018-2"); a bare word like "PCT" does
  // not. Treating those container ids as legacyId collided two unrelated
  // events together in the byLegacyId lookup used for translation-matching.
  return {
    legacyId: /^\d{6,}/.test(rawId) ? rawId : null,
    /**
     * The raw anchor, whatever shape it has: "20251018", but also "F1214",
     * "FRA1027d", "J2019". Not a legacyId — it never becomes a slug or a
     * redirect — and kept only because it is the same string in all three
     * languages.
     *
     * It settles two things nothing else can. Within one file it tells the
     * desktop and mobile copies of one event apart from two different events,
     * where the title has drifted («Strengthening vs "Strengthening) and the
     * two copies lead with different photos. Across locales it matches a
     * translation to its Chinese event: Domestic2019.html, DomesticEN2019.html
     * and DomesticJP2019.html all mark the 27 October forum FRA1027d and the
     * 27 October banquet FRA1027n. Date and section alone cannot tell those
     * two apart.
     */
    anchor: rawId || null,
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
 * The old site writes an event two ways, and only one of them is a wrapper.
 *
 * WRAPPED (the newer pages, and every page the 2026-08-10 snapshot held):
 *
 *     <div id="20251018"><p class="title">…</p><article>…</article><img …></div>
 *
 * FLAT (the 2018–2021 pages, Chinese and translated alike): the title, the
 * article and the photos are plain siblings, with nothing around them. What
 * separates one event from the next is a horizontal rule — a div styled
 * `lightseagreen`:
 *
 *     <p class="title" id="F1214">…</p>
 *     <article>…</article>
 *     <img …> <img …>
 *     <div style="…lightseagreen…"></div>          <- the only boundary
 *     <img …>                                      <- the NEXT event's lead photo
 *     <p class="title">…</p>
 *
 * Reading only wrapped blocks lost 32 event write-ups: 8 Chinese events that
 * the redesign therefore never had, and 24 English and Japanese ones. The loss
 * was invisible because scripts/build-coverage-inventory.mjs counts the old
 * site with this same function, so both sides of the coverage diff were short
 * by the same 8 and the report read "nothing missing".
 *
 * Two details of the flat shape are easy to get wrong:
 *   - the lead photo can sit BEFORE the title, so images seen since the last
 *     rule are held and handed to the title that follows;
 *   - the whole run of events sits inside one container div (`id="PCT"`), and
 *     that container has a p.title as a direct child. It looks exactly like a
 *     wrapper. Requiring a wrapper to hold EXACTLY ONE p.title is what tells
 *     them apart; without it the container parsed as a single mega-event that
 *     swallowed every photo on the page.
 */
const isRule = (el) =>
  el.tagName === 'DIV' && /lightseagreen/i.test(el.getAttribute('style') ?? '');

/** An icon or logo of the page itself: an .svg, or anything in the foot block. */
const isFurniture = (img) =>
  /\.svg$/i.test((img.getAttribute('src') ?? '').trim()) || Boolean(img.closest('.footlogo, footer'));

const isTitle = (el) => el.tagName === 'P' && el.classList.contains('title');

/** Wrappers: one p.title as a direct child, and no other p.title anywhere inside. */
function wrappedBlocks(document) {
  return [...document.querySelectorAll('div, section')].filter(
    (el) =>
      el.querySelectorAll(':scope > p.title').length === 1 &&
      el.querySelectorAll('p.title').length === 1 &&
      el.querySelector('img'),
  );
}

/**
 * Every element in document order, with each wrapper's subtree replaced by a
 * single marker.
 *
 * This walks `document.querySelectorAll('*')` rather than descending from
 * `document.body`. The legacy files are full HTML documents, and the parser is
 * handed them inside another `<body>`, so the tree ends up `BODY > HTML > BODY`
 * and `document.body.children` comes back empty. A descent from there yields
 * nothing at all, silently. `querySelectorAll('*')` is already in document
 * order and does not care which body is which.
 */
function* flatten(document, wrapped) {
  const inside = new Set();
  for (const w of wrapped) for (const d of w.querySelectorAll('*')) inside.add(d);

  for (const el of document.querySelectorAll('*')) {
    if (inside.has(el)) continue;
    if (wrapped.has(el)) yield { wrapper: el };
    else yield { el };
  }
}

/** The flat shape: one parts record per rule-delimited run that has a title. */
function segmentParts(document, wrapped, wrapperParts = new Map()) {
  const out = [];
  let current = null;
  let pending = []; // images seen since the last rule, before any title opened
  let seenTitle = false;

  for (const step of flatten(document, wrapped)) {
    if (step.wrapper) {
      // Photos that follow a wrapper, up to the next rule or title, belong to
      // the wrapper's event. The 2019 pages close the wrapper after the first
      // two photos and put the rest in a sibling div:
      //
      //     <div><p class="title">…</p><article>…</article><img><img></div>
      //     <div><img><a><img class="thumbnail"></a> …</div>
      //     <div style="…lightseagreen…"></div>
      //
      // Dropping them left those events with one photo each.
      current = wrapperParts.get(step.wrapper) ?? null;
      pending = [];
      seenTitle = true;
      continue;
    }
    const el = step.el;
    if (isRule(el)) {
      current = null;
      pending = [];
    } else if (isTitle(el)) {
      current = { titleEl: el, article: null, imgs: pending, rawId: el.getAttribute('id') || '' };
      pending = [];
      seenTitle = true;
      out.push(current);
    } else if (el.tagName === 'ARTICLE') {
      if (current && !current.article) current.article = el;
    } else if (el.tagName === 'IMG') {
      // The social icons at the foot of the page follow the last event with no
      // rule in between. They are page furniture, not photos of that event.
      if (isFurniture(el)) continue;
      if (current) current.imgs.push(el);
      // Nothing above the page's first title belongs to an event: that region
      // is the logo, the wordmark, the menu and the year buttons. Buffering it
      // put FRAlogo.png at the head of the first event's gallery, where the
      // renderer reads it as the hero photo.
      else if (seenTitle) pending.push(el);
    }
  }
  return out;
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

  // Wrapped events first; then the flat ones, from everything the wrappers
  // did not claim. A page may hold both shapes at once.
  const wrapped = new Set(wrappedBlocks(document));
  const wrapperParts = new Map(
    [...wrapped].map((block) => {
      const titleEl = block.querySelector('p.title');
      return [block, {
        titleEl,
        article: block.querySelector('article'),
        imgs: [...block.querySelectorAll('img')],
        // The wrapper's id where there is one, otherwise the title's. The old
        // site puts the anchor in either place — `<div id="20251018">` on the
        // newer pages, `<p class="title" id="FRA1027d">` on the older ones —
        // and reading only the wrapper's left every 2018–2019 event anchorless.
        rawId: block.getAttribute('id') || titleEl?.getAttribute('id') || '',
      }];
    }),
  );
  // segmentParts runs first: it also hands each wrapper the photos that follow it.
  const flat = segmentParts(document, wrapped, wrapperParts);
  const parts = [...wrapperParts.values(), ...flat];

  const events = [];
  for (const part of parts) {
    const ev = buildEvent(part, section);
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
    // The id signal carries the date. The old site reuses one id for two
    // different events: Domestic2023.html marks both the 1 July forum and the
    // 13 April visit `id="20230413"`. Merging on the id alone dropped the visit.
    if (ev.legacyId) link(`id::${ev.date}::${ev.legacyId}`, i);
    // The anchor signal carries the date for the same reason: the flat-shape
    // pages reuse one anchor for two different events, and merging on the
    // anchor alone would collapse them.
    if (ev.anchor) link(`anchor::${ev.date}::${ev.section}::${ev.anchor}`, i);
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
  ...Array.from({ length: 7 }, (_, i) => [`legacy/International${2019 + i}.html`, 'international', 'zh-tw']),

  // The translated year archives. scripts/sweep-legacy.mjs found the first 22
  // on 2026-09-21: all were live, and only International2020JP.html was in the
  // first copy. The old site added DomesticEN2022-2025.html and
  // DomesticJP2022-2025.html later in 2026.
  //
  // The file names are the reason pages were missed, and the reason this table
  // cannot be written as one loop: Domestic puts the locale BEFORE the year,
  // International puts it AFTER.
  //
  // Every combination was probed; these are the ones the origin serves.
  ...Array.from({ length: 8 }, (_, i) => [`legacy/DomesticEN${2018 + i}.html`, 'domestic', 'en']),
  ...Array.from({ length: 8 }, (_, i) => [`legacy/DomesticJP${2018 + i}.html`, 'domestic', 'ja']),
  ...Array.from({ length: 7 }, (_, i) => [`legacy/International${2019 + i}EN.html`, 'international', 'en']),
  ['legacy/International2020JP.html', 'international', 'ja'],
  ...[2019, 2021, 2022, 2023, 2024, 2025].map((y) => [`legacy/International${y}JP.html`, 'international', 'ja']),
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
    // Keyed by id AND date: two events that share an id but not a date are two
    // events (see the id signal in parseEvents).
    const key = `${ev.legacyId}::${ev.date}`;
    const seen = byLegacyId.get(key);
    if (!seen) {
      byLegacyId.set(key, ev);
      canonical.push(ev);
    } else if (seen.body !== ev.body || seen.title !== ev.title) {
      seen.drift = true;
    }
  }
  return canonical;
}

/**
 * Read every source in SOURCES and return the whole corpus, matched.
 *
 * Exported and called by scripts/build-coverage-inventory.mjs, for the same
 * reason mergeCrossFileDuplicates() is: the coverage report has to count
 * exactly what this script writes. A second copy of the matching rules would
 * drift, and a coverage report that counts the old site with different rules
 * than it counts the new one reports "nothing missing" whatever the truth is.
 * That is not hypothetical — it is how 8 Chinese events stayed missing.
 *
 * Returns:
 *   bySlug     slug -> { data, prose: { locale -> {title, body, drift} }, sources }
 *   aliases    legacy id -> slug, for the redirect stubs
 *   unmatched  translated write-ups with no Chinese event, by locale and file
 *   report     one line per source file
 *   filesUsed  every source file that yielded at least one event
 */
export async function buildCorpus() {
  const report = [];
  const parsed = [];

  /**
   * Source files that yielded at least one event.
   *
   * Not the same as "files an inventory item names as its source". Three files
   * — International2025.html and its EN and JP twins — hold only events that
   * International.html also holds, so the earlier file wins and no item points
   * at them. They are still fully read, and their content is still covered, so
   * the coverage report must not list them as unclaimed.
   */
  const filesUsed = new Set();

  // Pass 1: parse every source. Slugs are not assigned yet, because collisions
  // cross file boundaries and can only be resolved with the whole corpus in hand.
  for (const [file, section, locale] of SOURCES) {
    let html;
    try { html = await readFile(file, 'utf8'); }
    catch { report.push(`- MISSING SOURCE \`${file}\``); continue; }

    const events = parseEvents(html, section);
    report.push(`- \`${file}\` → ${events.length} events (${locale})`);
    if (events.length) filesUsed.add(file);
    for (const ev of events) parsed.push({ ev, locale, file });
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
  const sourceOf = new Map(parsed.map((p) => [p.ev, p.file]));
  const bySlug = new Map();
  for (const ev of canonical) {
    bySlug.set(ev.slug, {
      data: ev,
      prose: { 'zh-tw': { title: ev.title, body: ev.body, drift: ev.drift } },
      sources: { 'zh-tw': sourceOf.get(ev) },
    });
  }

  // An id can mark two events on different dates, so the date is tried first.
  // The id alone still counts when exactly one event carries it: a translated
  // page may print the dates of a multi-day event in another form.
  const byIdAndDate = new Map(
    canonical.filter((e) => e.legacyId).map((e) => [`${e.legacyId}::${e.date}`, e]),
  );
  const idGroups = new Map();
  for (const e of canonical) {
    if (e.legacyId) idGroups.set(e.legacyId, (idGroups.get(e.legacyId) ?? []).concat(e));
  }
  const byLegacyId = {
    get(id, date) {
      const exact = byIdAndDate.get(`${id}::${date}`);
      if (exact) return exact;
      const group = idGroups.get(id) ?? [];
      return group.length === 1 ? group[0] : undefined;
    },
  };

  /**
   * Anchor → the Chinese events carrying it. An anchor is not unique across the
   * site — `FRA1027n` marks the October 2019 banquet and also, by copy-paste,
   * the December 2018 launch press conference — so the date has to agree as
   * well, and the pair must pick out exactly one event.
   *
   * The section is deliberately NOT part of the key. The old site files the
   * same event under different sections in different languages: the 14 December
   * 2019 Japan–Taiwan forum is International2019.html in Chinese and
   * DomesticEN2019.html in English. Both mark it F1214.
   */
  const byAnchor = new Map();
  for (const e of canonical) {
    if (e.anchor) byAnchor.set(e.anchor, (byAnchor.get(e.anchor) ?? []).concat(e));
  }

  const bySectionDate = new Map();
  for (const e of canonical) {
    const k = `${e.section}::${e.date}`;
    bySectionDate.set(k, (bySectionDate.get(k) ?? []).concat(e));
  }

  /** Chinese events by date alone, for a translation filed under the other section. */
  const byDate = new Map();
  for (const e of canonical) byDate.set(e.date, (byDate.get(e.date) ?? []).concat(e));

  const unmatched = [];
  for (const { ev, locale, file } of parsed) {
    if (locale === 'zh-tw') continue;
    const anchored = (ev.anchor ? (byAnchor.get(ev.anchor) ?? []) : []).filter(
      (e) => e.date === ev.date,
    );
    const sameDay = bySectionDate.get(`${ev.section}::${ev.date}`) ?? [];
    const sameDate = byDate.get(ev.date) ?? [];
    const match =
      (ev.legacyId && byLegacyId.get(ev.legacyId, ev.date)) ||
      (anchored.length === 1 ? anchored[0] : null) ||
      (sameDay.length === 1 ? sameDay[0] : null) ||
      // Last resort: one Chinese event on that day anywhere on the site. This
      // catches a translation filed under the other section with no anchor.
      (sameDate.length === 1 ? sameDate[0] : null);

    if (!match) { unmatched.push({ ev, locale, file }); continue; }
    const entry = bySlug.get(match.slug);
    const slot = entry.prose;
    // Two sources can carry the same event in one locale — InternationalEN.html
    // and International2025EN.html both hold the 2025 events. Keep the first,
    // and flag a disagreement instead of letting the later file overwrite in
    // silence.
    if (slot[locale] && slot[locale].body !== ev.body) slot[locale].drift = true;
    if (!slot[locale]) {
      slot[locale] = { title: ev.title, body: ev.body, drift: ev.drift };
      entry.sources[locale] = file;
    }
  }

  return { bySlug, aliases, unmatched, report, filesUsed };
}

export async function migrate() {
  const { bySlug, aliases, unmatched, report } = await buildCorpus();

  /**
   * Prose files already on disk whose new text is different.
   *
   * A translation file is written from the old site, so a rewrite is normally
   * the same bytes. When it is not, something changed: a source file the
   * snapshot did not have before, or a matching rule. Overwriting in silence
   * would hide that, so each one is listed in the report by slug and locale.
   */
  const rewritten = [];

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
      const before = await readFile(`${dir}/${locale}.md`, 'utf8').catch(() => null);
      if (before !== null && before !== md) rewritten.push(`${slug}/${locale}`);
      await writeFile(`${dir}/${locale}.md`, md);
    }
  }

  // The alias map is consumed by src/lib/legacy-map.ts so #2026041113 still resolves.
  await writeFile('src/lib/legacy-aliases.json', JSON.stringify(aliases, null, 2) + '\n');

  const drifted = [...bySlug.entries()].filter(([, v]) => Object.values(v.prose).some((p) => p.drift));

  const has = (locale) => [...bySlug.entries()].filter(([, v]) => v.prose[locale]);
  const en = has('en').length;
  const ja = has('ja').length;
  const missingIn = (locale) =>
    [...bySlug.entries()]
      .filter(([, v]) => !v.prose[locale])
      .map(([s, v]) => `- \`${s}\` — ${v.prose['zh-tw'].title}`)
      .join('\n');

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
    '## Translations per event', '',
    `The old site has ${en} events written in English and ${ja} in Japanese, out of ${bySlug.size}.`,
    'Each one is written as `en.md` or `ja.md` in that event\'s own directory.',
    '',
    '| Locale | Events on the old site |',
    '|---|---:|',
    `| \`zh-tw\` | ${bySlug.size} |`,
    `| \`en\` | ${en} |`,
    `| \`ja\` | ${ja} |`,
    '',
    'Events with no English page on the old site:',
    '',
    missingIn('en') || '_None._',
    '',
    'Events with no Japanese page on the old site:',
    '',
    missingIn('ja') || '_None._',
    '',
    '## Translations that could not be matched to a Chinese event', '',
    'A translated write-up whose event has no Chinese page. None is invented; each',
    'is listed here by date and title so it can be matched by hand.',
    '',
    unmatched.length
      ? unmatched
          .map(
            ({ ev, locale, file }) =>
              `- ${locale} \`${ev.date}\` "${ev.title}" — from \`${file}\`, section ${ev.section}. No anchor id, and the Chinese corpus has no single event on that date. Match it by hand.`,
          )
          .join('\n')
      : '_None._',
    '',
    '## Prose files whose text changed on this run', '',
    'A rewrite normally produces the same bytes. A file listed here changed, so a',
    'source or a matching rule changed with it.',
    '',
    rewritten.length ? rewritten.map((r) => `- \`${r}\``).join('\n') : '_None._',
    '',
    '## Events whose duplicate copies disagreed', '',
    drifted.length
      ? drifted.map(([s]) => `- \`${s}\` — the desktop and mobile copies differ; the first was kept. Check it.`).join('\n')
      : '_None._',
    '',
  ];
  await writeFile('docs/migration-report.md', lines.join('\n'));
  console.log(
    `wrote ${bySlug.size} events (${en} en, ${ja} ja); ${drifted.length} drifted, ` +
      `${unmatched.length} unmatched translations, ${rewritten.length} prose files changed`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) await migrate();
