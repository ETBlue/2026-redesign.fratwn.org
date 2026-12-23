// The four pages of 關於本會, as built: the introduction, the timeline,
// the roster in groups, the publications in groups.
// Reads dist/, so run `npm run build` first.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import { LOCALES, type Locale } from '../src/lib/locale';
import { SLOGANS } from '../src/lib/slogan';
import { TAB_LABEL, ABOUT_SECTION_LABEL } from '../src/lib/about-tabs';
import { TIMELINE_LABEL, ENTRY_COUNT } from '../src/lib/about-timeline';
import { ABOUT_INTRO, INTRO_PARTS } from '../src/lib/about-intro';
import { ROSTER_GROUP_LABEL } from '../src/lib/roster-groups';
import { PUBLICATIONS, PUBLICATION_KIND_LABEL, PUBLICATION_DETAILS, publicationGroups, publicationPage, fileSize } from '../src/lib/publications';
import pubMeta from '../src/lib/publication-meta.json';
import { EMAIL } from '../src/lib/contact';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const assets = fileURLToPath(new URL('../src/assets/', import.meta.url));
const BASE = '/2026-redesign.fratwn.org';
const built = existsSync(`${dist}zh-tw/about/index.html`);
const doc = (path: string) => parseHTML(readFileSync(`${dist}${path}index.html`, 'utf8')).document;
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const pageExists = (href: string) => existsSync(`${dist}${href.replace(BASE, '').replace(/^\//, '').split('#')[0]}index.html`);

describe('publications as data', () => {
  it('every listed PDF has its kind, its page count, its size and a cover', () => {
    for (const p of PUBLICATIONS) {
      expect(PUBLICATION_DETAILS[p.file], p.file).toBeDefined();
      const m = (pubMeta as Record<string, { pages: number; bytes: number }>)[p.file];
      expect(m.pages, p.file).toBeGreaterThan(0);
      const pdf = `${assets}publications/${p.file}`;
      // The JSON is made from the PDF. A replaced PDF needs `npm run publications:covers` again.
      expect(m.bytes, `${p.file}: size in publication-meta.json`).toBe(readFileSync(pdf).length);
      expect(existsSync(`${assets}publication-covers/${p.file.replace(/\.pdf$/, '.jpg')}`), `${p.file} cover`).toBe(true);
    }
    expect(Object.keys(PUBLICATION_DETAILS).sort()).toEqual(PUBLICATIONS.map((p) => p.file).sort());
  });
  it('three groups, newest year first, an item with no year last', () => {
    const groups = publicationGroups(new Set(['20190317', '20240907']));
    expect(groups.map((g) => [g.kind, g.items.length])).toEqual([['basic', 2], ['magazine', 4], ['forum', 10]]);
    expect(groups[0].items.map((i) => i.year)).toEqual([2024, undefined]);
    const years = groups[2].items.map((i) => i.year!);
    expect(years).toEqual([...years].sort((a, b) => b - a));
    expect(groups[2].items.find((i) => i.file === '20190317.pdf')!.eventId).toBe('20190317');
    // Only an event that exists gets a link.
    expect(groups[2].items.find((i) => i.file === '20230701.pdf')!.eventId).toBeUndefined();
    expect(groups[1].items.every((i) => i.eventId === undefined)).toBe(true);
  });
  it('the page: the newest issue of the magazine leads; the forum papers stand by year, newest first', () => {
    const page = publicationPage(new Set(['20190317', '20201219']));
    expect(page.lead.file).toBe('20201219.pdf');
    expect(page.lead.eventId).toBe('20201219');
    expect(page.issues.map((i) => i.file)).toEqual(['MAG2020Nov.pdf', 'M_special2020.pdf', 'P_OctoberE.pdf']);
    expect(page.forumYears.map((y) => [y.year, y.items.length])).toEqual([[2024, 2], [2023, 3], [2022, 1], [2021, 1], [2020, 1], [2019, 2]]);
    expect(page.forumYears[1].items.map((i) => i.file)).toEqual(['20231028.pdf', '20230701.pdf', '20230408.pdf']);
    expect(page.basic.map((i) => i.file)).toEqual(['FRAregulation2024.pdf', 'EnterpSpirit.pdf']);
    // Every listed document stands on the page once.
    const all = [page.lead, ...page.issues, ...page.forumYears.flatMap((y) => y.items), ...page.basic].map((i) => i.file);
    expect(all.sort()).toEqual(PUBLICATIONS.map((p) => p.file).sort());
  });
  it('writes a file size as a reader expects it', () => {
    expect(fileSize(182610)).toBe('178 KB');
    expect(fileSize(2269514)).toBe('2.2 MB');
    expect(fileSize(14319395)).toBe('14 MB');
  });
});

describe.skipIf(!built)('關於本會: the head of the four pages', () => {
  const paths = ['about/', 'about/timeline/', 'about/roster/', 'about/publications/'] as const;
  it.each(LOCALES.map((l) => [l]))('%s: each page has the submenu in the place of the trail, then one h1 in the band', (locale) => {
    for (const path of paths) {
      const d = doc(`${locale}/${path}`);
      const main = d.querySelector('main')!;
      const kids = [...main.children].map((e) => e.className.split(' ')[0]);
      // The submenu is the first thing in <main>, and the page has no breadcrumb.
      expect(kids[0], `${locale}/${path}`).toBe('tab-strip');
      expect(d.querySelector('.breadcrumb')).toBeNull();
      expect(d.querySelector('nav.tab-strip')!.getAttribute('aria-label')).toBe(ABOUT_SECTION_LABEL[locale]);
      expect([...d.querySelectorAll('.tab-strip a')].map(text)).toEqual([TAB_LABEL.milestones[locale], TAB_LABEL.timeline[locale], TAB_LABEL.roster[locale], TAB_LABEL.publications[locale]]);
      expect([...d.querySelectorAll('.tab-strip a')].map((a) => a.getAttribute('href'))).toEqual(paths.map((x) => `${BASE}/${locale}/${x}`));
      expect(d.querySelectorAll('.tab-strip a[aria-current="page"]')).toHaveLength(1);
      // The band holds the title and its line; the submenu is not in it.
      expect(d.querySelector('.band-head .tab-strip') === null).toBe(true);
      expect(d.querySelectorAll('h1')).toHaveLength(1);
      expect(text(d.querySelector('h1')).split(' — ')[0]).toBe(d.querySelector('.tab-strip a[aria-current="page"]')!.textContent);
      // The title and one line of content stand in the band, on every tab.
      const head = d.querySelector('.band-head')!;
      expect(head.querySelector('h1.page-title')).not.toBeNull();
      expect(text(head.querySelector('.band-line')).length).toBeGreaterThan(4);
    }
  });
  it('the first tab and its page carry the name of the section, in each language', () => {
    for (const locale of LOCALES) {
      expect(TAB_LABEL.milestones[locale]).toBe(ABOUT_SECTION_LABEL[locale]);
      const d = doc(`${locale}/about/`);
      const name = { 'zh-tw': '福和會', ja: '福和会', en: 'Formosa Republican Association' }[locale];
      expect(text(d.querySelector('h1'))).toBe(`${ABOUT_SECTION_LABEL[locale]} — ${name}`);
      // One title: the name is drawn once on the page, in the band.
      expect(d.querySelectorAll('main .name-mark')).toHaveLength(1);
      expect(d.querySelector('h1 .name-mark')).not.toBeNull();
      expect(d.querySelector('title')!.textContent).toBe(`${ABOUT_SECTION_LABEL[locale]} — 福和會`);
    }
    expect(TAB_LABEL.milestones.en).not.toBe('Events');
  });
});

describe.skipIf(!built)('關於本會: the introduction', () => {
  it.each(LOCALES.map((l) => [l]))('%s: five parts, each with its heading, its sentences and its links', (locale) => {
    const d = doc(`${locale}/about/`);
    const intro = ABOUT_INTRO[locale];
    const parts = [...d.querySelectorAll('.about-part, .about-values')];
    expect(parts.map((x) => text(x.querySelector('h2')))).toEqual(INTRO_PARTS.map((k) => intro[k].label));
    parts.forEach((part, i) => {
      const key = INTRO_PARTS[i];
      const lines = [...part.querySelectorAll('.about-part-b > p:not(.about-links):not(.about-claim)')].map(text);
      expect(lines, key).toEqual([...intro[key].text]);
      // Short: at most three paragraphs in a part.
      expect(lines.length, key).toBeLessThanOrEqual(3);
      expect(lines.join('').length, key).toBeLessThanOrEqual(locale === 'en' ? 560 : 200);
      for (const a of part.querySelectorAll('.about-links a')) expect(pageExists(a.getAttribute('href')!), a.getAttribute('href')!).toBe(true);
    });
    const links = (k: string) => [...d.querySelectorAll(`[aria-labelledby="about-${k}"] .about-links a`)].map((a) => a.getAttribute('href')!.replace(`${BASE}/${locale}/`, ''));
    expect(links('who')).toEqual(['about/roster/']);
    expect(links('when')).toEqual(['about/timeline/']);
    expect(links('how')).toEqual(['domestic/', 'international/', 'conservative-values/', 'about/publications/', 'conservative-values/daily-news/']);
    expect(links('what')).toEqual(['conservative-values/']);
    // The timeline is not on this page.
    expect(d.querySelector('.timeline, .tl-year')).toBeNull();
  });
  it.each(LOCALES.map((l) => [l]))('%s: the name, the mission line and the six points, from the site\'s own data', (locale) => {
    const d = doc(`${locale}/about/`);
    const intro = d.querySelector('.about-overview')!;
    expect([...d.querySelectorAll('.about-band .about-mission p')].map(text)).toEqual([...SLOGANS[locale].bridge]);
    // The founding photograph has a source for a screen of twice the density.
    expect(intro.querySelector('.about-photo img')!.getAttribute('srcset')).toMatch(/ 2x$/);
    expect(intro.querySelectorAll('.about-points li')).toHaveLength(6);
    expect(text(intro.querySelector('.about-claim'))).toBe(`${SLOGANS[locale].headline.emphasis}${SLOGANS[locale].headline.separator}${SLOGANS[locale].headline.rest}`);
  });
  it.each(LOCALES.map((l) => [l]))('%s: the facts link to the pages that hold them', (locale) => {
    const d = doc(`${locale}/about/`);
    const facts = [...d.querySelectorAll('.about-fact')];
    expect(facts).toHaveLength(8);
    expect(text(facts[0].querySelector('dt'))).toBe('2018.12.10');
    expect(facts[0].querySelector('time')!.getAttribute('datetime')).toBe('2018-12-10');
    expect(facts[0].querySelector('a')!.getAttribute('href')).toBe(`${BASE}/${locale}/events/2018-12-10-founding-press-conference/`);
    expect(facts[1].querySelector('a')!.getAttribute('href')).toBe(`${BASE}/${locale}/about/roster/#person-01`);
    expect(text(facts[2])).toContain('22');
    expect(text(facts[3])).toContain('56');
    expect(text(facts[4])).toContain(String(PUBLICATIONS.length));
    for (const a of d.querySelectorAll('.about-facts a[href^="/"]')) expect(pageExists(a.getAttribute('href')!), a.getAttribute('href')!).toBe(true);
    expect(d.querySelector(`.about-facts a[href="mailto:${EMAIL}"]`)).not.toBeNull();
    expect(d.querySelector('.about-facts a[href^="tel:+886"]')).not.toBeNull();
  });
  it('the chairman in the facts is the first person of the roster', () => {
    const d = doc('zh-tw/about/');
    const roster = doc('zh-tw/about/roster/');
    const fact = d.querySelectorAll('.about-fact')[1];
    expect(text(fact.querySelector('dd'))).toBe(text(roster.querySelector('#person-01 .person-name')));
    expect(text(fact.querySelector('dt'))).toBe(text(roster.querySelector('#person-01 .person-role')));
  });
  it('the page never says what kind of body the organisation is or is not', () => {
    for (const locale of LOCALES) {
      const t = text(doc(`${locale}/about/`).querySelector('.about-overview'));
      expect(t).not.toMatch(/政黨|政党|political party|parties/i);
      // Nothing on the page calls its text a draft.
      expect(t).not.toMatch(/草稿|草案|下書き|draft/i);
    }
  });
});

describe.skipIf(!built)('關於本會: the timeline', () => {
  const COUNT: Record<Locale, number> = { 'zh-tw': 45, ja: 45, en: 46 };
  const FALLBACK: Record<Locale, number> = { 'zh-tw': 0, ja: 14, en: 9 };
  it.each(LOCALES.map((l) => [l]))('%s: by year, newest first, with a link to each year', (locale) => {
    const d = doc(`${locale}/about/timeline/`);
    expect(text(d.querySelector('h1'))).toBe(TIMELINE_LABEL[locale]);
    expect(d.querySelector('.timeline')!.getAttribute('aria-labelledby')).toBe(d.querySelector('h1')!.id);
    expect(text(d.querySelector('.band-line'))).toBe(`2018–2026 · ${ENTRY_COUNT[locale](COUNT[locale])}`);
    const years = [...d.querySelectorAll('.tl-year')].map((s) => text(s.querySelector('.tl-year-num')));
    expect(years).toEqual(['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018']);
    expect([...d.querySelectorAll('.tl-years a')].map((a) => a.getAttribute('href'))).toEqual(years.map((y) => `#y${y}`));
    // The row of years is the first thing under the head band.
    expect(d.querySelector('.timeline')!.firstElementChild!.className).toBe('tl-years');
    for (const y of years) expect(d.querySelector(`#y${y}`)).not.toBeNull();
    for (const section of d.querySelectorAll('.tl-year')) {
      for (const list of section.querySelectorAll('.tl-list')) {
        const days = [...list.querySelectorAll('.tl-entry time')].map((t) => t.getAttribute('datetime')!);
        // en writes one entry under another day than the full list; its place is the full list's.
        if (locale !== 'en') expect(days).toEqual([...days].sort().reverse());
        for (const day of days) expect(day.slice(0, 4)).toBe(text(section.querySelector('.tl-year-num')));
      }
      // One lead entry with the large photograph in each year.
      expect(section.querySelectorAll('.tl-feature'), section.id).toHaveLength(1);
      {
        expect(section.querySelector('.tl-feature .tl-pic img')!.getAttribute('width')).toBe('320');
        expect(section.querySelector('.tl-feature .tl-pic img')!.getAttribute('srcset')).toMatch(/ 2x$/);
        // A lead picture is a photograph, never a picture shown whole.
        expect(section.querySelector('.tl-feature .tl-pic-whole')).toBeNull();
      }
    }
    // The two newest years are whole. An older year keeps the rest in a <details>, in the HTML.
    const folds = [...d.querySelectorAll('.tl-year')].map((s) => s.querySelectorAll('details.tl-more .tl-entry').length);
    expect(folds.slice(0, 2)).toEqual([0, 0]);
    expect(folds.slice(2).filter((n) => n >= 3).length).toBeGreaterThanOrEqual(4);
    for (const more of d.querySelectorAll('details.tl-more')) {
      expect(more.hasAttribute('open')).toBe(false);
      expect(text(more.querySelector('summary'))).toMatch(new RegExp(`\\b${more.querySelectorAll('.tl-entry').length}\\b`));
    }
    {
    }
  });
  it.each(LOCALES.map((l) => [l]))('%s: every entry of the full list, in TW Mandarin with lang where the page has no wording', (locale) => {
    const d = doc(`${locale}/about/timeline/`);
    expect(d.querySelectorAll('.tl-entry')).toHaveLength(COUNT[locale]);
    expect(d.querySelectorAll('.tl-text[lang="zh-Hant"]')).toHaveLength(FALLBACK[locale]);
    expect(d.querySelectorAll('.tl-original')).toHaveLength(FALLBACK[locale]);
  });
  it.each(LOCALES.map((l) => [l]))('%s: 42 entries link to their event page, with its photograph; the two about a chairman link to the roster', (locale) => {
    const d = doc(`${locale}/about/timeline/`);
    const links = [...d.querySelectorAll('.tl-text a')].map((a) => a.getAttribute('href')!);
    const events = links.filter((h) => h.includes('/events/'));
    expect(events).toHaveLength(42);
    expect(new Set(events).size).toBe(42);
    for (const h of events) expect(pageExists(h), h).toBe(true);
    expect(links.filter((h) => h.endsWith('/about/roster/'))).toHaveLength(2);
    expect(d.querySelectorAll('.tl-pic img')).toHaveLength(42);
    // No picture stands twice on the page.
    const file = (img: Element) => img.getAttribute('src')!.split('/').pop()!.split('.')[0];
    const files = [...d.querySelectorAll('.tl-pic img')].map(file);
    expect(new Set(files).size).toBe(files.length);
    expect(d.querySelectorAll('#y2018 .tl-pic')).toHaveLength(1);
    // 2022 and 2021 lead with a photograph of an event, not with a poster or a newspaper page.
    expect(file(d.querySelector('#y2022 .tl-feature img')!)).toBe('20221022_02');
    expect(file(d.querySelector('#y2021 .tl-feature img')!)).toBe('20210625_01');
    expect(file(d.querySelector('#y2019 .tl-feature img')!)).toBe('JCAPC2019_01');
    for (const pic of d.querySelectorAll('.tl-pic')) {
      // The picture repeats the text link, so it is out of the tab order and of the accessibility tree.
      expect(pic.getAttribute('tabindex')).toBe('-1');
      expect(pic.getAttribute('aria-hidden')).toBe('true');
      expect(pic.getAttribute('href')).toBe(pic.parentElement!.querySelector('.tl-text a')!.getAttribute('href'));
    }
    expect(d.querySelectorAll('.tl-org')).toHaveLength(3);
  });
  it('en: the entry dated 2026.01.07 stands in the place of 2026.01.17 and links to that event', () => {
    const d = doc('en/about/timeline/');
    const entry = [...d.querySelectorAll('#y2026 .tl-entry')].pop()!;
    expect(text(entry.querySelector('time'))).toBe('01.07');
    expect(entry.querySelector('.tl-text a')!.getAttribute('href')).toContain('/events/2026-01-17-');
  });
});

describe.skipIf(!built)('關於本會: the roster', () => {
  it.each(LOCALES.map((l) => [l]))('%s: six groups by role, 22 people, each card short', (locale) => {
    const d = doc(`${locale}/about/roster/`);
    const groups = [...d.querySelectorAll('.roster-group')];
    expect(groups.map((g) => text(g.querySelector('h2')).replace(/\s*\d+$/, ''))).toEqual(
      (['chair', 'vice', 'executive', 'director', 'supervisor', 'memory'] as const).map((g) => ROSTER_GROUP_LABEL[g][locale]));
    expect(groups.map((g) => g.querySelectorAll('.person').length)).toEqual([2, 2, 3, 10, 3, 2]);
    expect(groups.map((g) => text(g.querySelector('.roster-group-count')))).toEqual(['2', '2', '3', '10', '3', '2']);
    expect(d.querySelectorAll('h3.person-name')).toHaveLength(22);
    // A card holds one person: the longest list on the earlier pages has 6 lines.
    for (const card of d.querySelectorAll('.person')) expect(card.querySelectorAll('li').length, card.id).toBeLessThanOrEqual(8);
    expect(d.querySelectorAll('#person-22 li')).toHaveLength(1);
    expect(text(d.querySelector('.roster'))).not.toContain(EMAIL);
    for (const g of groups.slice(-1)) for (const p of g.querySelectorAll('.person')) expect(p.className).toContain('person-deceased');
  });
  it('the table: 22 seats in six arcs, and a rule that marks the seat of the open card', () => {
    const d = doc('zh-tw/about/roster/');
    expect(d.querySelectorAll('.rt-seat[data-seat]')).toHaveLength(22);
    expect(d.querySelectorAll('.rt-arc')).toHaveLength(6);
    const rule = d.querySelector('.roster style')!.textContent!;
    expect(rule.match(/:target/g)).toHaveLength(22);
    expect(rule).toContain('.roster:has(#person-05:target) [data-seat="05"]');
    expect(rule.endsWith('{--seat-on:1}')).toBe(true);
    for (const a of d.querySelectorAll('.rt-seats a')) expect(d.querySelector(a.getAttribute('href')!)).not.toBeNull();
  });
  it.each(LOCALES.map((l) => [l]))('%s: the band links to each group; a seat or a link of a group lights its arc and names the group on the table', (locale) => {
    const d = doc(`${locale}/about/roster/`);
    const links = [...d.querySelectorAll('.band-head .roster-jump a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['chair', 'vice', 'executive', 'director', 'supervisor', 'memory'].map((g) => `#group-${g}`));
    for (const a of links) expect(d.querySelector(a.getAttribute('href')!)).not.toBeNull();
    expect(links.map((a) => text(a.querySelector('.roster-jump-count')))).toEqual(['2', '2', '3', '10', '3', '2']);
    const rule = d.querySelector('.roster style')!.textContent!;
    for (const g of ['chair', 'vice', 'executive', 'director', 'supervisor', 'memory']) {
      expect(d.querySelectorAll(`.rt-arc[data-group="${g}"]`).length, g).toBeGreaterThanOrEqual(1);
      expect(d.querySelectorAll(`.rt-centre-group[data-group="${g}"]`), g).toHaveLength(1);
      expect(rule).toContain(`.rt-name[data-group="${g}"] a:is(:hover,:focus-visible)) .rt-arc[data-group="${g}"]`);
      expect(rule).toContain(`.rt-centre-group[data-group="${g}"]`);
    }
    expect(d.querySelectorAll('.rt-name[data-group]')).toHaveLength(22);
    // The words on the table are the headings below: a screen reader gets them there.
    for (const p of d.querySelectorAll('.rt-centre-group')) expect(p.getAttribute('aria-hidden')).toBe('true');
  });
  it('en: a title stands before the name; no notice box, a small mark on the card in TW Mandarin', () => {
    const d = doc('en/about/roster/');
    expect(text(d.querySelector('#person-01 .person-name'))).toBe('Dr. Jason Chen');
    expect(text(d.querySelector('#person-01 .person-role'))).toBe('Chairman of the Board');
    expect(d.querySelectorAll('.roster .translation-notice')).toHaveLength(0);
    expect(d.querySelectorAll('.person-original')).toHaveLength(1);
    expect(d.querySelector('#person-04 .person-credentials')!.getAttribute('lang')).toBe('zh-Hant');
  });
});

describe.skipIf(!built)('關於本會: the publications', () => {
  it.each(LOCALES.map((l) => [l]))('%s: the magazine first with its newest issue large, the forum papers by year, then the basic documents', (locale) => {
    const d = doc(`${locale}/about/publications/`);
    const groups = [...d.querySelectorAll('.pub-group')];
    expect(groups.map((g) => text(g.querySelector('h2')).replace(/\s*\d+$/, ''))).toEqual(
      (['magazine', 'forum', 'basic'] as const).map((k) => PUBLICATION_KIND_LABEL[k][locale]));
    expect(groups.map((g) => g.querySelectorAll('.pub').length)).toEqual([4, 10, 2]);
    expect(groups.map((g) => text(g.querySelector('.pub-count')))).toEqual(['4', '10', '2']);
    // The lead: the newest issue, with what the data says about it.
    const lead = d.querySelector('.pub-group-magazine .pub-lead')!;
    expect(d.querySelectorAll('.pub-lead')).toHaveLength(1);
    expect(lead.querySelector('a.pub-link')!.getAttribute('href')).toContain('20201219');
    expect(text(lead.querySelector('.pub-meta'))).toMatch(/2020.*8.*PDF 4\.1 MB/);
    expect(lead.querySelector('.pub-cover img')!.getAttribute('width')).toBe('340');
    // The years of the forum papers, set as the years of the timeline are.
    const years = [...d.querySelectorAll('.pub-group-forum .pub-year')];
    expect(years.map((y) => text(y.querySelector('h3.tl-year-num')))).toEqual(['2024', '2023', '2022', '2021', '2020', '2019']);
    expect(years.map((y) => y.querySelectorAll('.pub').length)).toEqual([2, 3, 1, 1, 1, 2]);
    for (const y of years) for (const m of y.querySelectorAll('.pub-meta')) expect(text(m)).toContain(text(y.querySelector('h3')));
    const items = [...d.querySelectorAll('.pub')];
    expect(items).toHaveLength(PUBLICATIONS.length);
    for (const item of items) {
      const link = item.querySelector('a.pub-link')!;
      expect(link.getAttribute('href')).toMatch(/\.pdf$/);
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
      expect(text(item.querySelector('.pub-meta'))).toMatch(/\d+.*PDF [\d.]+ (KB|MB)/);
      // The language is said once, in the band, not on each card.
      expect(text(item)).not.toMatch(/Taiwanese Mandarin|台湾華語|台灣華語/);
      // A cover is the first page of the PDF, or a text cover where that page is nearly white.
      const textCover = item.querySelector('.pub-cover-text');
      if (textCover) {
        expect(textCover.getAttribute('aria-hidden')).toBe('true');
        expect(text(textCover.querySelector('.pct-title'))).toBe(text(item.querySelector('a.pub-link > .pub-title')));
        expect(item.querySelector('.pub-cover img')).toBeNull();
      } else expect(item.querySelector('.pub-cover img')!.getAttribute('srcset')).toMatch(/ 2x$/);
      expect(item.querySelector('a.pub-link > .pub-title')!.getAttribute('lang')).toBe(locale === 'zh-tw' ? null : 'zh-Hant');
    }
    expect(new Set(items.map((i) => text(i.querySelector('a.pub-link > .pub-title')))).size).toBe(16);
    // The three papers whose first page is a title page on white paper.
    expect([...d.querySelectorAll('.pub-cover-text')].map((c) => c.parentElement!.getAttribute('href')!.match(/(\d{8})/)![1]).sort()).toEqual(['20190317', '20201003', '20210425']);
    // 企業精神治國 prints no year: none is shown.
    const noYear = items.find((i) => i.querySelector('a.pub-link')!.getAttribute('href')!.includes('EnterpSpirit'))!;
    expect(text(noYear.querySelector('.pub-meta'))).not.toMatch(/\b(19|20)\d\d\b/);
    expect(text(d.querySelector('.band-head .band-line')).match(/Taiwanese Mandarin|台湾華語|台灣華語/g)).toHaveLength(1);
  });
  it('a document named by an event date links to that event page', () => {
    const d = doc('zh-tw/about/publications/');
    const links = [...d.querySelectorAll('.pub-event a')].map((a) => a.getAttribute('href')!);
    expect(links).toHaveLength(11);
    for (const h of links) expect(pageExists(h), h).toBe(true);
    const item = [...d.querySelectorAll('.pub')].find((i) => i.querySelector('a.pub-link')!.getAttribute('href')!.includes('20190317'))!;
    expect(item.querySelector('.pub-event a')!.getAttribute('href')).toContain('/events/2019-03-17-');
  });
  it('under the band the focus ring is the page\'s own (--accent), not the light ring of the band', () => {
    const css = readFileSync(fileURLToPath(new URL('../src/styles/base.css', import.meta.url)), 'utf8');
    expect(css).toContain(':focus-visible { outline: 2px solid var(--accent);');
    // No rule gives the light ring to a whole page under the tab strip.
    expect(css).not.toMatch(/\.tab-strip \+ :is\([^)]*\.roster[^)]*\) :focus-visible/);
    expect(css).not.toMatch(/\.round-table[^{]*:focus-visible[^{]*\{[^}]*--rim/);
  });
});
