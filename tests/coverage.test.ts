import { describe, it, expect, beforeAll } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  coverageInventory,
  builtInventory,
  buildCoverage,
  builtOutputLinks,
  countOldOrigin,
  countOldSite,
  ownSite,
  redirectSources,
  diff,
  opinionId,
  legacyArticle,
  legacyPublications,
  oldOriginLinks,
  countedLinks,
  isKnownLoss,
  staleLosses,
  unexplainedMissing,
  KNOWN_LOSSES,
  NOT_A_LINK,
  KINDS,
  PAGE_SOURCES,
  REPORT_PATH,
} from '../scripts/build-coverage-inventory.mjs';
import { EXPECTED_TOTAL as DAY_PAGES } from '../scripts/extract-daily-news.mjs';
import { SOURCES as OPINION_SOURCES } from '../scripts/extract-opinions.mjs';
import { LEGACY_PATHS } from '../src/lib/legacy-map';
import { BUILT } from './built-site';

/**
 * This test is the launch gate. Every piece of content on the old site has to
 * have a match in this repository, because the old site is switched off on the
 * same domain and whatever has no match here is simply gone.
 *
 * It used to report the gap without failing on it — the migration was not
 * finished, so a red suite would have said nothing new. Task 11 closed it.
 *
 * Two things are checked, and they are different things:
 *
 *   the RESULT      nothing is missing, apart from KNOWN_LOSSES
 *   the INSTRUMENT  the inventory still finds what it used to find
 *
 * The instrument checks are the counts below — 60 events, 449 opinion cards,
 * 2,225 day pages and so on. Without them an inventory that quietly stopped
 * matching a selector would report "nothing is missing" and be believed.
 *
 * The legacy side still counts 449 opinion cards and always will: that is what
 * the old page holds. The built side writes 447 — see the built-inventory test
 * and the gate's exception list.
 */

interface Item {
  kind: string;
  id: string;
  title: string;
  source: string;
}

let legacy: Item[];
let built: Item[];

beforeAll(async () => {
  legacy = (await coverageInventory()) as Item[];
  built = (await builtInventory()) as Item[];
});

const ofKind = (items: Item[], kind: string) => items.filter((i) => i.kind === kind);

describe('the legacy inventory', () => {
  it('uses only the seven known kinds', () => {
    expect([...new Set(legacy.map((i) => i.kind))].sort()).toEqual([...KINDS].sort());
  });

  it('gives every item an id, a source and a kind', () => {
    for (const item of legacy) {
      expect(item.kind, JSON.stringify(item)).toBeTruthy();
      expect(item.id, JSON.stringify(item)).toBeTruthy();
      expect(item.source, JSON.stringify(item)).toMatch(/^legacy\//);
    }
  });

  it('names no id twice within a kind', () => {
    for (const kind of KINDS) {
      const ids = ofKind(legacy, kind).map((i) => i.id);
      expect(new Set(ids).size, `duplicate id in ${kind}`).toBe(ids.length);
    }
  });

  // The counts below are the shape of the old site, taken from the audit and
  // from the extractors that already parse these files. They are here so a
  // selector that stops matching fails loudly instead of shrinking the site.
  it('finds the 60 events scripts/migrate-legacy.mjs writes', () => {
    expect(ofKind(legacy, 'event')).toHaveLength(60);
  });

  // 60 TW Mandarin write-ups, 46 English, 46 Japanese. The English and Japanese
  // ones come from 30 translated year-archive pages. 21 of those 22 were not in
  // the snapshot until 2026-09-21, and nothing counted them, so a lost
  // translation could not show up as a gap. It can now.
  it('finds 152 translations: 60 zh-tw, 46 en, 46 ja', () => {
    const by = (locale: string) =>
      ofKind(legacy, 'translation').filter((i) => i.id.endsWith(`/${locale}`));
    expect(by('zh-tw')).toHaveLength(60);
    expect(by('en')).toHaveLength(46);
    expect(by('ja')).toHaveLength(46);
    expect(ofKind(legacy, 'translation')).toHaveLength(152);
  });

  it('names the legacy page each translation was read from', () => {
    for (const item of ofKind(legacy, 'translation')) {
      expect(item.source, JSON.stringify(item)).toMatch(/^legacy\/\w+\.html$/);
    }
  });

  // 445 cards on the three 保守價值 pages, and 4 more that the old site shows
  // on its English and Japanese home pages only (2 each).
  it('finds 449 opinion cards: 329 zh-tw, 59 ja, 57 en, and 4 from the home pages', () => {
    const expected = OPINION_SOURCES.reduce((n: number, s: { expected: number }) => n + s.expected, 0);
    expect(expected).toBe(445);
    expect(ofKind(legacy, 'opinion')).toHaveLength(449);
    expect(ofKind(legacy, 'opinion').filter((i) => /legacy\/index(EN|JP)\.html/.test(i.source))).toHaveLength(4);
  });

  it('finds the 16 publication PDFs of the About page desktop tree', () => {
    expect(ofKind(legacy, 'publication')).toHaveLength(16);
  });

  it('finds the 8 statement pages in legacy/2020news/', () => {
    const ids = ofKind(legacy, 'article').map((i) => i.id);
    expect(ids).toEqual([
      '20201110', '20201117', '20201207', '20201229',
      '20210106', '20210114', '20210121', '20210309',
    ]);
  });

  it('finds one page-prose item per row of PAGE_SOURCES', () => {
    expect(ofKind(legacy, 'page-prose')).toHaveLength(PAGE_SOURCES.length);
  });

  it(`finds all ${DAY_PAGES} day pages listed in the DailyNews index files`, () => {
    expect(ofKind(legacy, 'day-index')).toHaveLength(DAY_PAGES);
  });
});

describe('the built inventory', () => {
  it('reads the content collections without a build', () => {
    // Nothing here imports astro:content, so the only way this list is non-empty
    // is that the YAML and Markdown on disk were read directly.
    expect(built.length).toBeGreaterThan(0);
    for (const item of built) expect(item.source, JSON.stringify(item)).toMatch(/^src\//);
  });

  it('names no id twice within a kind', () => {
    for (const kind of KINDS) {
      const ids = ofKind(built, kind).map((i) => i.id);
      expect(new Set(ids).size, `duplicate id in ${kind}`).toBe(ids.length);
    }
  });

  /**
   * 447, not the legacy side's 449. Two cards are not written:
   *
   * - One zh-tw card is a link to this site's own 十分鐘知天下 page, not an
   *   opinion (decision 30).
   * - One en card is a second copy of "Pelosi has succeeded in highlighting
   *   Taiwan". The old page has it twice, with the same link.
   *
   * scripts/extract-opinions.mjs drops both. The coverage gate below holds each
   * one as a named exception, so the drops are recorded rather than absorbed.
   */
  it('has the 60 migrated events and the 447 opinion cards it writes', () => {
    const written = OPINION_SOURCES.reduce((n: number, s: { written: number }) => n + s.written, 0);
    expect(written).toBe(443);
    expect(ofKind(built, 'event')).toHaveLength(60);
    expect(ofKind(built, 'opinion')).toHaveLength(447);
  });

  // 164, not the legacy side's 152. The old site took down the English and
  // Japanese write-ups of six events after the first copy was saved. Those 12
  // files stay here.
  it('has a prose file for every translation the old site carries or carried', () => {
    expect(ofKind(built, 'translation')).toHaveLength(164);
  });
});

/**
 * The gate itself.
 *
 * Nothing on the old site may be missing here, apart from what KNOWN_LOSSES in
 * scripts/build-coverage-inventory.mjs names. That list holds three entries, and
 * the second test below fails the moment it holds anything else.
 */
describe('the coverage gate', () => {
  it('covers every legacy item except the known losses', () => {
    expect(unexplainedMissing(diff(legacy, built))).toEqual([]);
  });

  /**
   * The exception list is pinned exactly, key by key. An id added to
   * KNOWN_LOSSES fails here until a person edits this test as well, which is
   * the only way an exception list stays honest: growing it has to be a
   * decision somebody takes, not a side effect of a run.
   */
  it('allows exactly three exceptions, and each one says why', () => {
    expect(Object.keys(KNOWN_LOSSES)).toEqual(['day-index', 'opinion']);
    expect(Object.keys(KNOWN_LOSSES['day-index'])).toEqual(['2025-10-29']);
    expect(Object.keys(KNOWN_LOSSES.opinion)).toEqual([
      'zh-tw:福和會「十分鐘知天下」每日國際新聞集錦',
      'en:Pelosi has succeeded in highlighting Taiwan#2',
    ]);

    const why = KNOWN_LOSSES['day-index']['2025-10-29'];
    expect(why, 'the reason must name the status and the size').toMatch(/200/);
    expect(why).toMatch(/140/);
    expect(why).toMatch(/docs\/daily-news-fetch-report\.md/);
  });

  /**
   * The second exception is not lost content. The card is a link to this site's
   * own 十分鐘知天下 page, sitting in a list of published articles, and the
   * section's tab strip links that page from every page of the section. The
   * reason has to say both halves: that it is navigation, and where the reader
   * reaches it instead — otherwise it is just a number quietly going down.
   */
  it('explains the 十分鐘知天下 card as navigation the tab strip now carries', () => {
    const why = KNOWN_LOSSES.opinion['zh-tw:福和會「十分鐘知天下」每日國際新聞集錦'];
    expect(why, 'the reason must say it is a navigation link').toMatch(/navigation link/);
    expect(why, 'the reason must name the page it points at').toMatch(/DailyNews\.html/);
    expect(why, 'the reason must name the tab that carries it now')
      .toMatch(/src\/lib\/values-tabs\.ts/);
    expect(why, 'the reason must name the decision').toMatch(/decision 30/);
  });

  /**
   * The third exception is a repeat. The old English page has the same card
   * twice, with the same link. The reason has to say the source had it twice,
   * and the written list must still hold the article once.
   */
  it('explains the second Pelosi card as a repeat the old page had', () => {
    const why = KNOWN_LOSSES.opinion['en:Pelosi has succeeded in highlighting Taiwan#2'];
    expect(why, 'the reason must name the source page').toMatch(/legacy\/ConserveEN\.html/);
    expect(why, 'the reason must say the card is there twice').toMatch(/twice/);
    const text = readFileSync('src/content/opinions/en.yaml', 'utf8');
    expect(text.split('title: Pelosi has succeeded in highlighting Taiwan\n')).toHaveLength(2);
  });

  /**
   * And the card really is gone from the list, in every locale — the Japanese
   * and English pages never carried one, and nothing may add one back.
   */
  it('leaves no card of kind `internal` in any written list', () => {
    for (const { locale } of OPINION_SOURCES) {
      const text = readFileSync(`src/content/opinions/${locale}.yaml`, 'utf8');
      expect(text, `${locale} still has an internal card`).not.toContain('kind: internal');
    }
  });

  /** And the report the reason points at says the same thing. */
  it('is backed by the fetch report, which lists that date and no other', () => {
    const report = readFileSync('docs/daily-news-fetch-report.md', 'utf8');
    const section = report.split('## Pages the old site no longer serves')[1] ?? '';
    expect(section, 'the fetch report lost its failures section').not.toBe('');
    const dates = [...section.matchAll(/\| (\d{4}-\d{2}-\d{2}) \|/g)].map((m) => m[1]);
    expect(dates).toEqual(Object.keys(KNOWN_LOSSES['day-index']));
  });

  /**
   * A known loss that is no longer missing is an exemption nothing needs, and
   * it would go on excusing that id if the coverage were ever lost again.
   */
  it('keeps no exemption it does not need', () => {
    expect(staleLosses(diff(legacy, built))).toEqual([]);
  });

  it('exempts by kind as well as by id, so a stray id elsewhere is not excused', () => {
    expect(isKnownLoss('day-index', '2025-10-29')).toBe(true);
    expect(isKnownLoss('event', '2025-10-29')).toBe(false);
    expect(isKnownLoss('day-index', '2025-10-30')).toBe(false);
  });
});

describe('the diff', () => {
  it('covers every event, opinion and prose page today', () => {
    const byKind = diff(legacy, built);
    expect(byKind.event.missing).toEqual([]);
    expect(byKind.translation.missing).toEqual([]);
    expect(byKind['page-prose'].missing).toEqual([]);

    // Two opinion cards are missing and only two: the 十分鐘知天下 navigation
    // link, and the second copy of the repeated English card. Both are named
    // exceptions in KNOWN_LOSSES. Listed by id here rather than filtered out,
    // so a third missing card fails this test as well as the gate above.
    expect(byKind.opinion.missing.map((m: { id: string }) => m.id)).toEqual([
      'zh-tw:福和會「十分鐘知天下」每日國際新聞集錦',
      'en:Pelosi has succeeded in highlighting Taiwan#2',
    ]);
  });

  it('matches on id, so a renamed title is not a missing item', () => {
    const one = legacy.find((i) => i.kind === 'event')!;
    const renamed = [{ ...one, title: 'something else entirely' }];
    expect(diff([one], renamed).event.missing).toEqual([]);
  });

  it('reports an id the built side does not have', () => {
    const invented = { kind: 'article', id: '19000101', title: 'x', source: 'legacy/x.html' };
    expect(diff([invented], []).article.missing).toEqual([
      { id: '19000101', title: 'x', source: 'legacy/x.html' },
    ]);
  });
});

describe('opinionId', () => {
  it('is the locale and the title', () => {
    expect(opinionId('zh-tw', '環保法利賽人', new Map())).toBe('zh-tw:環保法利賽人');
  });

  // 309 zh-tw cards, hand-maintained over six years: the same article does get
  // relinked. Without the suffix the second copy collides with the first and
  // both sides of the diff lose a card.
  it('suffixes a repeated title so two cards never share one id', () => {
    const seen = new Map();
    expect(opinionId('ja', '同じ題', seen)).toBe('ja:同じ題');
    expect(opinionId('ja', '同じ題', seen)).toBe('ja:同じ題#2');
    expect(opinionId('en', '同じ題', seen)).toBe('en:同じ題');
  });
});

describe('legacyArticle', () => {
  it('takes the date from the filename and the headline from the first paragraph', () => {
    const html = '<html><body><p>  頭條\n標題 </p><p>福和會</p></body></html>';
    expect(legacyArticle('legacy/2020news/Z20210309.html', html)).toEqual({
      id: '20210309',
      title: '頭條 標題',
    });
  });

  it('refuses a file that is not a Z<YYYYMMDD>.html page', () => {
    expect(() => legacyArticle('legacy/About.html', '<p>x</p>')).toThrow(/statement page/);
  });
});

describe('legacyPublications', () => {
  // Why the desktop tree: the two trees drifted and the mobile one is staler.
  // tests/publications.test.ts pins the same resolution for src/lib/publications.ts.
  it('takes the desktop tree, which has 16 entries, not the mobile tree, which has 10', () => {
    const html = readFileSync('legacy/About.html', 'utf8');
    expect(legacyPublications(html, '#PC')).toHaveLength(16);
    expect(legacyPublications(html, '#mobile')).toHaveLength(10);
  });

  it('takes FRAregulation2024.pdf, which the origin serves, not the 403 from 2020', () => {
    const files = legacyPublications(readFileSync('legacy/About.html', 'utf8')).map((p) => p.file);
    expect(files).toContain('FRAregulation2024.pdf');
    expect(files).not.toContain('FRAregulation2020.pdf');
  });
});

describe('oldOriginLinks', () => {
  it('finds no link left that dies on launch day', async () => {
    // Task 9 removed the last ones: the gallery's data-archive attribute and
    // the 2,225 hrefs in daily-news/archive.yaml.
    expect(countedLinks(await oldOriginLinks())).toEqual([]);
  });

  it('still finds ARCHIVE_BASE, and reports it as not a link', async () => {
    // It is where scripts/prepare-images.mjs fetches the originals from. The
    // build does not import it, so it renders nothing. The scan must keep
    // seeing it, or the exemption would hide a real link added later.
    const found = await oldOriginLinks();
    expect(found.map((l: { path: string }) => l.path)).toEqual(Object.keys(NOT_A_LINK));
    expect(found.every((l: { counted: boolean }) => !l.counted)).toBe(true);
  });

  it('counts a file that is not exempt', async () => {
    // The instrument itself. scripts/ is full of the old URL, in the fetchers
    // and in comments, and none of those paths is in NOT_A_LINK — so they are
    // all counted. A new old-origin link in src/ would be counted the same way.
    expect(countedLinks(await oldOriginLinks(['scripts'])).length).toBeGreaterThan(0);
  });

  /**
   * The scan used to read src/content/ and src/lib/ only. An old-origin URL
   * written straight into a component, a page, a layout or the stylesheet was
   * invisible to it. It reads all of src/ now, and .astro and .css files with
   * it — proved here against real files in a temporary directory, because
   * src/ itself holds no such link and an empty result proves nothing.
   */
  it('reads .astro and .css as well, anywhere under the root it is given', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'fratwn-origin-scan-'));
    try {
      mkdirSync(join(dir, 'components'));
      writeFileSync(join(dir, 'components', 'Old.astro'), '<a href="https://www.fratwn.org/x">x</a>');
      writeFileSync(join(dir, 'old.css'), '.a { background: url(//www.fratwn.org/y.png); }');
      writeFileSync(join(dir, 'ignored.jpg'), 'www.fratwn.org');

      const found = await oldOriginLinks([dir]);
      expect(found.map((l: { path: string }) => l.path)).toEqual([
        `${dir}/components/Old.astro`,
        `${dir}/old.css`,
      ]);
      expect(found.every((l: { counted: boolean }) => l.counted)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // A directory that is not there yet is normal, not an error: src/content/
  // gains collections as the migration proceeds, and the scan must not crash
  // before they exist.
  it('treats a missing directory as empty rather than throwing', async () => {
    expect(await oldOriginLinks(['src/content/not-a-collection'])).toEqual([]);
  });
});

/**
 * The host on its own, with no scheme.
 *
 * `//www.fratwn.org/x` and `www.fratwn.org/x` die on launch day exactly like
 * `https://www.fratwn.org/x`, so the scan cannot be anchored on `https://`.
 * What it must not do is match the base path this site is built under,
 * `/2026-redesign.fratwn.org`, which appears about 234,000 times in dist/.
 */
describe('countOldOrigin', () => {
  it('counts the host with a scheme, with none, and protocol-relative', () => {
    expect(countOldOrigin('https://www.fratwn.org/About.html')).toBe(1);
    expect(countOldOrigin('http://www.fratwn.org/')).toBe(1);
    expect(countOldOrigin('//www.fratwn.org/images/x.pdf')).toBe(1);
    expect(countOldOrigin('go to www.fratwn.org for the old site')).toBe(1);
    expect(countOldOrigin('a www.fratwn.org b www.fratwn.org')).toBe(2);
  });

  it('does not count this site\'s own base path', () => {
    expect(countOldOrigin('/2026-redesign.fratwn.org/zh-tw/about/')).toBe(0);
    expect(countOldOrigin('https://etblue.github.io/2026-redesign.fratwn.org/')).toBe(0);
  });

  it('does not count another host that merely ends the same way', () => {
    expect(countOldOrigin('https://old.www.fratwn.org.example.com/')).toBe(0);
  });
});

/**
 * The launch build has `SITE_URL=https://www.fratwn.org`. The old host is then
 * the site's own host, and every page names it on purpose. An address of the
 * new site is fine. Every other address on the host is still a fault.
 */
describe('countOldSite', () => {
  const files = new Set([
    'zh-tw/index.html', 'zh-tw/about/index.html', 'og-image.png', 'sitemap-index.xml',
    '_astro/20190317.BjsC2z04.pdf', 'Domestic.html', '404.html', 'index.html',
  ]);
  const own = {
    prefix: '',
    isFile: (path: string) => files.has(path),
    redirects: redirectSources('/2024news/202412:day.html /zh-tw/conservative-values/daily-news/2024-12-:day/ 301\n/DailyNews2020.html /zh-tw/conservative-values/daily-news/2020/ 301\n'),
    oldPaths: new Set(['Domestic.html', 'About.html']),
  };

  it('counts every mention when the build is on another host, exactly as countOldOrigin', () => {
    for (const text of [
      'https://www.fratwn.org/zh-tw/', 'https://www.fratwn.org/', 'www.fratwn.org',
      '//www.fratwn.org/images/x.pdf', 'a www.fratwn.org b www.fratwn.org',
      '/2026-redesign.fratwn.org/zh-tw/about/', 'https://old.www.fratwn.org.example.com/',
    ]) {
      expect(countOldSite(text, undefined), text).toBe(countOldOrigin(text));
    }
  });

  it('does not count an address of the new site: the root, a page, a file', () => {
    expect(countOldSite('<link rel="canonical" href="https://www.fratwn.org/zh-tw/about/">', own)).toBe(0);
    expect(countOldSite('<loc>https://www.fratwn.org/zh-tw/</loc>', own)).toBe(0);
    expect(countOldSite('"site": "https://www.fratwn.org"', own)).toBe(0);
    expect(countOldSite('https://www.fratwn.org/', own)).toBe(0);
    expect(countOldSite('Write to us at www.fratwn.org.', own)).toBe(0);
    expect(countOldSite('content="https://www.fratwn.org/og-image.png"', own)).toBe(0);
    expect(countOldSite('Sitemap: https://www.fratwn.org/sitemap-index.xml\n', own)).toBe(0);
    expect(countOldSite('href="https://www.fratwn.org/_astro/20190317.BjsC2z04.pdf"', own)).toBe(0);
    expect(countOldSite('href="https://www.fratwn.org/zh-tw/about/?x=1#top"', own)).toBe(0);
  });

  it('counts an address with no file in the build', () => {
    expect(countOldSite('src="https://www.fratwn.org/images/logo.png"', own)).toBe(1);
    expect(countOldSite('href="//www.fratwn.org/2024news/"', own)).toBe(1);
    expect(countOldSite('href="https://www.fratwn.org/zh-tw/no-such-page/"', own)).toBe(1);
    // A page address needs its slash at the end.
    expect(countOldSite('href="https://www.fratwn.org/zh-tw/about"', own)).toBe(1);
    expect(countOldSite('href="https://www.fratwn.org/zh-tw/about/../../images/x.png"', own)).toBe(1);
    expect(countOldSite('https://www.fratwn.org:8080/zh-tw/', own)).toBe(1);
  });

  it('counts an old address that has a stub file in the build', () => {
    expect(files.has('Domestic.html')).toBe(true);
    expect(countOldSite('href="https://www.fratwn.org/Domestic.html#20260502"', own)).toBe(1);
    // An address that ends with .html is an old one, in the list or not.
    expect(countOldSite('href="https://www.fratwn.org/404.html"', own)).toBe(1);
    expect(countOldSite('href="https://www.fratwn.org/index.html"', own)).toBe(1);
    expect(countOldSite('href="https://www.fratwn.org/About.html"', own)).toBe(1);
  });

  it('counts an old address that a redirect rule answers', () => {
    expect(countOldSite('href="https://www.fratwn.org/2024news/20241231.html"', own)).toBe(1);
    expect(countOldSite('href="https://www.fratwn.org/DailyNews2020.html"', own)).toBe(1);
    // The rule alone is enough, with no .html in the address and a file there.
    const ruled = { ...own, isFile: () => true, redirects: redirectSources('/old/* /zh-tw/ 301') };
    expect(countOldSite('href="https://www.fratwn.org/old/page/"', ruled)).toBe(1);
    expect(countOldSite('href="https://www.fratwn.org/new/page/"', ruled)).toBe(0);
  });

  it('counts each fault once and leaves the good addresses out', () => {
    const text = '<a href="https://www.fratwn.org/zh-tw/">a</a><a href="https://www.fratwn.org/About.html">b</a>'
      + '<img src="https://www.fratwn.org/images/x.jpg">';
    expect(countOldSite(text, own)).toBe(2);
  });

  it('leaves another host unchanged', () => {
    expect(countOldSite('https://old.www.fratwn.org.example.com/About.html', own)).toBe(0);
    expect(countOldSite('https://example.test/About.html', own)).toBe(0);
    expect(countOldSite('/2026-redesign.fratwn.org/zh-tw/about/', own)).toBe(0);
  });

  it('asks for the base path when the site is in a folder', () => {
    const sub = { ...own, prefix: '/sub' };
    expect(countOldSite('https://www.fratwn.org/sub/zh-tw/', sub)).toBe(0);
    expect(countOldSite('https://www.fratwn.org/sub/', sub)).toBe(0);
    expect(countOldSite('https://www.fratwn.org/zh-tw/', sub)).toBe(1);
  });
});

describe('ownSite', () => {
  const info = { site: 'https://example.test', base: '/', noIndex: false, cloudflare: true };

  it('is undefined unless the host of the build is www.fratwn.org, so the scan stays as it was', () => {
    expect(ownSite('dist', info)).toBeUndefined();
    expect(ownSite('dist', { ...info, site: 'https://etblue.github.io', base: '/2026-redesign.fratwn.org' })).toBeUndefined();
    expect(ownSite('dist', { ...info, site: 'https://fratwn.org' })).toBeUndefined();
  });

  it('reads the files and the redirect rules of the folder it is given', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fratwn-own-site-'));
    try {
      mkdirSync(join(dir, 'zh-tw'));
      writeFileSync(join(dir, 'zh-tw', 'index.html'), '');
      writeFileSync(join(dir, '_redirects'), '/DailyNews2020.html /zh-tw/ 301\n');
      const own = ownSite(dir, { ...info, site: 'https://www.fratwn.org' })!;
      expect(own.prefix).toBe('');
      expect(countOldSite('https://www.fratwn.org/zh-tw/', own)).toBe(0);
      // A folder is not a file.
      expect(countOldSite('https://www.fratwn.org/zh-tw', own)).toBe(1);
      expect(countOldSite('https://www.fratwn.org/ja/', own)).toBe(1);
      expect(own.redirects.some((rule: RegExp) => rule.test('/DailyNews2020.html'))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

// Skipped when dist/ doesn't exist, matching tests/about-tabs.test.ts. Run
// `npm run build` first and this is the real launch check.
describe.skipIf(!existsSync('dist'))('the built site (requires a prior `npm run build`)', () => {
  /**
   * Acceptance criterion 2 of the spec: zero links to the old origin in the
   * BUILT output.
   *
   * The source scan above reads what a person wrote. This reads what a visitor
   * is served, so it also catches a URL that reached a page through a helper, a
   * layout, a Markdown file or a component — none of which the old
   * src/content + src/lib scan looked at.
   *
   * On every build but the launch build, the host must be in no file at all.
   * On the launch build the host is the site's own, so the addresses of the
   * new site are left out and every other address on the host still counts.
   * See countOldSite().
   */
  // It reads every text file in dist/ (thousands), which can take over the default 5 s on a slow run.
  it('names www.fratwn.org in no file at all, but for the new site\'s own addresses on the launch build', async () => {
    const own = ownSite('dist', BUILT, new Set(Object.keys(LEGACY_PATHS)));
    expect(own !== undefined, 'the rule for the launch build is used only on that build')
      .toBe(new URL(BUILT.site).host === 'www.fratwn.org');
    const result = (await builtOutputLinks('dist', own))!;
    expect(result.files, 'dist/ holds no text files — did the build run?')
      .toBeGreaterThan(1000);
    expect(result.found).toEqual([]);
  }, 30_000);
});

describe(REPORT_PATH, () => {
  it('is current — rerun `npm run coverage` if this fails', async () => {
    const { report } = await buildCoverage();
    expect(readFileSync(REPORT_PATH, 'utf8')).toBe(report);
  });

  it('is written twice the same way, so it never churns in a diff', async () => {
    const a = await buildCoverage();
    const b = await buildCoverage();
    expect(a.report).toBe(b.report);
  });
});
