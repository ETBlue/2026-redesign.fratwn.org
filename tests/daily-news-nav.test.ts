import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import yaml from 'js-yaml';
import {
  archiveYears,
  dayPath,
  groupByArea,
  readSegment,
  withNeighbours,
  yearPath,
  DAILY_NEWS_PATH,
  type DailyNewsArea,
} from '../src/lib/daily-news';
import { DAILY_NEWS_AREAS, dailyNewsDaySchema } from '../src/content/schema';
import { LEGACY_PATHS, DAY_PAGES, MISSING_DAYS } from '../src/lib/legacy-map';

const DAYS_DIR = 'src/content/daily-news/days';

interface Item {
  area?: DailyNewsArea;
  region?: string;
  text: string;
  href?: string;
  focus?: boolean;
}

/** Every day that has a content file, as an ISO date. */
function builtDates(): string[] {
  const dates: string[] = [];
  for (const year of readdirSync(DAYS_DIR)) {
    for (const file of readdirSync(`${DAYS_DIR}/${year}`)) {
      const m = file.match(/^(\d{4})(\d{2})(\d{2})\.yaml$/);
      if (m) dates.push(`${m[1]}-${m[2]}-${m[3]}`);
    }
  }
  return dates.sort();
}

function readDay(date: string): Item[] {
  const stamp = date.replaceAll('-', '');
  const raw = readFileSync(`${DAYS_DIR}/${date.slice(0, 4)}/${stamp}.yaml`, 'utf8');
  return dailyNewsDaySchema.parse(yaml.load(raw)).items as Item[];
}

const DATES = builtDates();

describe('dayPath', () => {
  it('is the date alone — a day page has no title (decision 22)', () => {
    expect(dayPath('2026-08-10')).toBe('conservative-values/daily-news/2026-08-10/');
    expect(DAILY_NEWS_PATH).toBe('conservative-values/daily-news/');
  });

  /** Task 10b split the archive into one page per year. The day URL did not move. */
  it('did not change when the archive became one page per year', () => {
    for (const date of ['2020-11-05', '2023-03-01', '2026-08-10']) {
      expect(dayPath(date)).toBe(`conservative-values/daily-news/${date}/`);
    }
  });
});

describe('yearPath', () => {
  it('is the year under the archive', () => {
    expect(yearPath(2023)).toBe('conservative-values/daily-news/2023/');
    expect(yearPath('2020')).toBe('conservative-values/daily-news/2020/');
  });
});

/**
 * A year and a day share one route file, so this is the rule that tells them
 * apart. The failure to guard against is one reading as the other: a route that
 * took `2026` for a date would build a day page for a year, and a route that
 * took `2026-08-10` for a year would build a year page for a day.
 */
describe('readSegment', () => {
  it('reads four digits as a year', () => {
    expect(readSegment('2026')).toEqual({ kind: 'year', year: 2026 });
    expect(readSegment('2020')).toEqual({ kind: 'year', year: 2020 });
  });

  it('reads a full ISO date as a day', () => {
    expect(readSegment('2026-08-10')).toEqual({ kind: 'day', date: '2026-08-10' });
    expect(readSegment('2020-11-05')).toEqual({ kind: 'day', date: '2020-11-05' });
  });

  it('never confuses 2026 with 2026-08-10', () => {
    expect(readSegment('2026')!.kind).toBe('year');
    expect(readSegment('2026-08-10')!.kind).toBe('day');
    expect(readSegment('2026')).not.toEqual(readSegment('2026-08-10'));
  });

  it('reads every real year and every real date as itself', () => {
    for (const date of DATES) {
      expect(readSegment(date)!.kind, date).toBe('day');
      expect(readSegment(date.slice(0, 4))!.kind, date).toBe('year');
    }
  });

  it('reads nothing else at all', () => {
    for (const bad of ['', '26', '20260', '2026-08', '2026-8-10', '2026-08-10-1', 'recent',
                       'archive', '2026/08/10', ' 2026']) {
      expect(readSegment(bad), bad).toBeUndefined();
    }
  });
});

describe('archiveYears', () => {
  it('counts the archive newest first', () => {
    const years = archiveYears(DAY_PAGES.map((d) => d.date));
    expect(years.map((y) => y.year)).toEqual([2026, 2025, 2024, 2023, 2022, 2021, 2020]);
    expect(years.reduce((n, y) => n + y.count, 0)).toBe(2225);
    // Every date the index lists falls in exactly one year, so the busiest
    // years are the full ones.
    expect(years.find((y) => y.year === 2023)!.count).toBe(365);
    expect(years.find((y) => y.year === 2024)!.count).toBe(366);
  });

  it('gives an empty archive no years', () => {
    expect(archiveYears([])).toEqual([]);
  });
});

describe('groupByArea', () => {
  it('prints the four world regions in the order the old page did', () => {
    const groups = groupByArea(readDay('2026-08-10'));
    expect(groups.map((g) => g.area)).toEqual(['印太', '歐俄', '美洲', '亞非']);
    expect(groups.map((g) => g.area)).toEqual([...DAILY_NEWS_AREAS]);
  });

  it('gives one heading per area even when the area arrives in two runs', () => {
    // 2025-10-10 is the case that forces grouping on the value rather than
    // splitting on runs: its unmatched highlights are appended at the end of the
    // list, so four areas arrive over five runs. Splitting would print one of
    // them twice.
    const items = readDay('2025-10-10');
    const runs = items.reduce(
      (n, item, i) => (i > 0 && item.area === items[i - 1].area ? n : n + 1),
      0,
    );
    expect(runs).toBe(5);

    const groups = groupByArea(items);
    expect(groups).toHaveLength(4);
    expect(new Set(groups.map((g) => g.area)).size).toBe(4);
  });

  it('puts the items with no area in one last group, with no heading', () => {
    // 2021-02-13 has two highlights whose own marker could not be read.
    const groups = groupByArea(readDay('2021-02-13'));
    expect(groups.at(-1)!.area).toBeUndefined();
    expect(groups.at(-1)!.items).toHaveLength(2);
    for (const g of groups.slice(0, -1)) expect(g.area).toBeDefined();
  });

  it('prints every item exactly once, and none of them twice', () => {
    // The whole reason the layout changed: the old page printed its 焦點
    // highlights and then printed the same sentences again under 分區.
    for (const date of ['2020-12-31', '2021-02-13', '2023-03-01', '2025-10-10', '2026-08-10']) {
      const items = readDay(date);
      const printed = groupByArea(items).flatMap((g) => g.items);
      expect(printed, date).toHaveLength(items.length);
      expect(new Set(printed.map((i) => i.text)).size, date).toBe(items.length);
    }
  });

  it('keeps the file order inside a group', () => {
    const items = readDay('2026-08-10');
    const indoPacific = groupByArea(items).find((g) => g.area === '印太')!;
    expect(indoPacific.items.map((i) => i.text)).toEqual(
      items.filter((i) => i.area === '印太').map((i) => i.text),
    );
  });

  it('skips an area the day has no item for, rather than printing it empty', () => {
    const groups = groupByArea([
      { area: '歐俄' as DailyNewsArea, text: 'a' },
      { area: '歐俄' as DailyNewsArea, text: 'b' },
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].area).toBe('歐俄');
  });

  it('keeps a row that has an area but no country', () => {
    // 2024-01-11 and 2026-07-10 each have one: the old page printed text
    // straight under a banner, before naming a country.
    const items = readDay('2024-01-11');
    const row = items.find((i) => i.area && !i.region);
    expect(row).toBeDefined();
    const printed = groupByArea(items).flatMap((g) => g.items);
    expect(printed).toContain(row);
    expect(printed.filter((i) => i.area && !i.region).length).toBeGreaterThan(0);
  });

  it('holds 128 area-less items across the whole archive', () => {
    let n = 0;
    for (const date of DATES) n += readDay(date).filter((i) => !i.area).length;
    expect(n).toBe(128);
  });
});

describe('withNeighbours', () => {
  it('sorts oldest first and leaves the ends open', () => {
    const nav = withNeighbours(['2026-08-10', '2020-11-05', '2020-11-06']);
    expect(nav.map((n) => n.date)).toEqual(['2020-11-05', '2020-11-06', '2026-08-10']);
    expect(nav[0].prev).toBeUndefined();
    expect(nav.at(-1)!.next).toBeUndefined();
  });

  it('steps over 2025-10-29, the day the archive lists but never had', () => {
    const byDate = new Map(withNeighbours(DATES).map((n) => [n.date, n]));
    expect(byDate.has('2025-10-29')).toBe(false);
    expect(byDate.get('2025-10-28')!.next).toBe('2025-10-30');
    expect(byDate.get('2025-10-30')!.prev).toBe('2025-10-28');
  });

  it('steps over the nine days 2021 is short of a full year', () => {
    const byDate = new Map(withNeighbours(DATES).map((n) => [n.date, n]));
    for (const [date, nav] of byDate) {
      if (nav.next) expect(nav.next > date, date).toBe(true);
      if (nav.prev) expect(nav.prev < date, date).toBe(true);
    }
  });

  it('covers all 2,224 day pages, each linked from both sides', () => {
    const nav = withNeighbours(DATES);
    expect(nav).toHaveLength(2224);
    for (let i = 1; i < nav.length; i++) {
      expect(nav[i].prev).toBe(nav[i - 1].date);
      expect(nav[i - 1].next).toBe(nav[i].date);
    }
  });

  it('throws on a repeated date rather than building a broken chain', () => {
    expect(() => withNeighbours(['2026-08-10', '2026-08-10'])).toThrow();
  });
});

describe('the redirect stubs for the old day URLs', () => {
  it('covers all 2,225 dates the old index lists', () => {
    expect(DAY_PAGES).toHaveLength(2225);
    expect(new Set(DAY_PAGES.map((d) => d.legacy)).size).toBe(2225);
  });

  it('keeps both old URL shapes at their exact spelling', () => {
    const root = DAY_PAGES.filter((d) => /^\d{8}\.html$/.test(d.legacy));
    const yearly = DAY_PAGES.filter((d) => /^\d{4}news\/\d{8}\.html$/.test(d.legacy));
    expect(root).toHaveLength(724);
    expect(yearly).toHaveLength(1501);
    expect(root.length + yearly.length).toBe(DAY_PAGES.length);
  });

  it('lists the same dates, in the same order, as the archive index', () => {
    // The archive holds dates only now (Task 9). The old paths live here, in
    // src/lib/daily-news-index.json, because a redirect stub is written at one.
    const archive = yaml.load(
      readFileSync('src/content/daily-news/archive.yaml', 'utf8'),
    ) as { items: Array<{ date: string }> };
    expect(DAY_PAGES.map((d) => d.date)).toEqual(archive.items.map((i) => i.date));
    for (const day of DAY_PAGES) {
      expect(day.legacy).toContain(`${day.date.replaceAll('-', '')}.html`);
    }
  });

  it('carries no origin on the legacy path', () => {
    for (const day of DAY_PAGES) expect(day.legacy).not.toContain('fratwn.org');
  });

  it('sends each old day URL to that day inside this site', () => {
    expect(LEGACY_PATHS['20260810.html']).toEqual({
      locale: 'zh-tw',
      path: 'conservative-values/daily-news/2026-08-10/',
      anchors: false,
    });
    expect(LEGACY_PATHS['2020news/20201105.html']).toEqual({
      locale: 'zh-tw',
      path: 'conservative-values/daily-news/2020-11-05/',
      anchors: false,
    });
  });

  it('sends 2025-10-29, which has no page, to the archive index instead', () => {
    expect([...MISSING_DAYS]).toEqual(['2025-10-29']);
    expect(LEGACY_PATHS['20251029.html']).toEqual({
      locale: 'zh-tw',
      path: 'conservative-values/daily-news/',
      anchors: false,
    });
  });

  it('points every other day stub at a day page that exists', () => {
    const built = new Set(DATES);
    for (const day of DAY_PAGES) {
      if (MISSING_DAYS.has(day.date)) continue;
      expect(built.has(day.date), day.date).toBe(true);
      expect(LEGACY_PATHS[day.legacy].path).toBe(dayPath(day.date));
    }
  });

  it('turns the #anchor script off on all of them', () => {
    // The script inlines the whole event-anchor table. On 2,225 stubs that is
    // about 20 MB of identical JavaScript, and no day page ever had a fragment.
    for (const day of DAY_PAGES) expect(LEGACY_PATHS[day.legacy].anchors).toBe(false);
  });

  it('sends each old year index to that year inside this site', () => {
    // DailyNews2020.html ... DailyNews2025.html. The old site published no
    // DailyNews2026.html, and DailyNews.html keeps pointing at the archive
    // index, which now serves the newest year.
    for (let y = 2020; y <= 2025; y++) {
      expect(LEGACY_PATHS[`DailyNews${y}.html`]).toEqual({
        locale: 'zh-tw',
        path: `conservative-values/daily-news/${y}/`,
        anchors: false,
      });
    }
    expect(LEGACY_PATHS['DailyNews2026.html']).toBeUndefined();
    expect(LEGACY_PATHS['DailyNews.html'])
      .toEqual({ locale: 'zh-tw', path: 'conservative-values/daily-news/' });
  });

  it('leaves the 40 older stubs with their anchor script', () => {
    expect(LEGACY_PATHS['Domestic.html'].anchors).toBeUndefined();
    expect(LEGACY_PATHS['2020news/Z20210121.html'].anchors).toBeUndefined();
  });

  it('collides with none of the 8 statement pages in 2020news/', () => {
    const statements = Object.keys(LEGACY_PATHS).filter((f) => /^2020news\/Z/.test(f));
    expect(statements).toHaveLength(8);
    for (const day of DAY_PAGES) expect(statements).not.toContain(day.legacy);
  });
});
