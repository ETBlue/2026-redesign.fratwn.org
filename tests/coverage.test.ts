import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  coverageInventory,
  builtInventory,
  buildCoverage,
  diff,
  opinionId,
  legacyArticle,
  legacyPublications,
  oldOriginLinks,
  countedLinks,
  NOT_A_LINK,
  KINDS,
  PAGE_SOURCES,
  REPORT_PATH,
} from '../scripts/build-coverage-inventory.mjs';
import { EXPECTED_TOTAL as DAY_PAGES } from '../scripts/extract-daily-news.mjs';
import { SOURCES as OPINION_SOURCES } from '../scripts/extract-opinions.mjs';

/**
 * This test REPORTS the gap; it does not fail on it.
 *
 * The strict assertion — every legacy item covered — arrives in Task 11 of
 * docs/superpowers/plans/2026-09-20-full-content-migration.md, once the gaps
 * are closed. Until then a failing suite would say nothing new: the whole point
 * of the migration is that content is missing today.
 *
 * So what is guarded here is the instrument, not the result. An inventory that
 * silently stops finding items would read as "nothing is missing" and would
 * keep reading that way right through Task 11, which is exactly the failure
 * mode tests/daily-news.test.ts was written for.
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
  it('finds the 56 events scripts/migrate-legacy.mjs writes', () => {
    expect(ofKind(legacy, 'event')).toHaveLength(56);
  });

  // 56 Chinese write-ups, 32 English, 31 Japanese. The English and Japanese
  // ones come from 22 translated year-archive pages. 21 of those 22 were not in
  // the snapshot until 2026-09-21, and nothing counted them, so a lost
  // translation could not show up as a gap. It can now.
  it('finds 119 translations: 56 zh-tw, 32 en, 31 ja', () => {
    const by = (locale: string) =>
      ofKind(legacy, 'translation').filter((i) => i.id.endsWith(`/${locale}`));
    expect(by('zh-tw')).toHaveLength(56);
    expect(by('en')).toHaveLength(32);
    expect(by('ja')).toHaveLength(31);
    expect(ofKind(legacy, 'translation')).toHaveLength(119);
  });

  it('names the legacy page each translation was read from', () => {
    for (const item of ofKind(legacy, 'translation')) {
      expect(item.source, JSON.stringify(item)).toMatch(/^legacy\/\w+\.html$/);
    }
  });

  it('finds 425 opinion cards: 309 zh-tw, 59 ja, 57 en', () => {
    const expected = OPINION_SOURCES.reduce((n: number, s: { expected: number }) => n + s.expected, 0);
    expect(expected).toBe(425);
    expect(ofKind(legacy, 'opinion')).toHaveLength(425);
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

  it('has the 56 migrated events and the 425 opinion cards', () => {
    expect(ofKind(built, 'event')).toHaveLength(56);
    expect(ofKind(built, 'opinion')).toHaveLength(425);
  });

  it('has one prose file per translation the old site carries', () => {
    expect(ofKind(built, 'translation')).toHaveLength(119);
  });
});

describe('the diff', () => {
  it('covers every event, opinion and prose page today', () => {
    const byKind = diff(legacy, built);
    expect(byKind.event.missing).toEqual([]);
    expect(byKind.translation.missing).toEqual([]);
    expect(byKind.opinion.missing).toEqual([]);
    expect(byKind['page-prose'].missing).toEqual([]);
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
    // the 2,088 hrefs in daily-news/archive.yaml.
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

  // A directory that is not there yet is normal, not an error: src/content/
  // gains collections as the migration proceeds, and the scan must not crash
  // before they exist.
  it('treats a missing directory as empty rather than throwing', async () => {
    expect(await oldOriginLinks(['src/content/not-a-collection'])).toEqual([]);
  });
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
