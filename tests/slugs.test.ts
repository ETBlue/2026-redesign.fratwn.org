import { readFileSync, readdirSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import yaml from 'js-yaml';
import {
  MAX_SLUG_LENGTH,
  articlePath,
  articleSegment,
  buildPath,
  dedupeSlugs,
  eventPath,
  eventSegment,
  slugify,
} from '../src/lib/slugs';
import { EVENTS } from '../src/lib/legacy-map';
import { articleSchema, eventSchema } from '../src/content/schema';

/** The shape dedupeSlugs works on: a directory id, a date, and a proposed slug. */
const ref = (id: string, date: string, slug: string) => ({ id, date, slug });

describe('buildPath', () => {
  it('joins the date and the slug', () => {
    expect(buildPath('2026-05-02', '7th-anniversary')).toBe('2026-05-02-7th-anniversary');
  });

  it('returns the date alone when the slug is empty', () => {
    expect(buildPath('2026-05-02', '')).toBe('2026-05-02');
  });
});

describe('slugify', () => {
  it('lower-cases and joins words with hyphens', () => {
    expect(slugify('Pompeo Visits Taiwan')).toBe('pompeo-visits-taiwan');
  });

  it('keeps digits', () => {
    expect(slugify('7th anniversary')).toBe('7th-anniversary');
    expect(slugify('FRA 2025 Civil Defense Joint Exercise')).toBe(
      'fra-2025-civil-defense-joint-exercise',
    );
  });

  it('drops punctuation, including the curly quotes the English titles carry', () => {
    expect(slugify('FRA Hosts Second “Left-Right Forum.”')).toBe(
      'fra-hosts-second-left-right-forum',
    );
  });

  it("closes up an apostrophe instead of breaking the word in two", () => {
    expect(slugify("Taiwan's lost economic policy")).toBe('taiwans-lost-economic-policy');
    expect(slugify('Taiwan’s lost economic policy')).toBe('taiwans-lost-economic-policy');
  });

  it('turns an ampersand into a word break', () => {
    expect(slugify('G&G Armament')).toBe('g-g-armament');
  });

  it('drops a leading article', () => {
    expect(slugify('The Shield of Democracy')).toBe('shield-of-democracy');
    expect(slugify('A visit to Japan')).toBe('visit-to-japan');
    expect(slugify('An evening with the board')).toBe('evening-with-the-board');
  });

  it('leaves an article alone when it is not the first word', () => {
    expect(slugify('Memorial for the founder')).toBe('memorial-for-the-founder');
  });

  it('does not mistake a longer word for a leading article', () => {
    expect(slugify('Theatre night')).toBe('theatre-night');
    expect(slugify('Annual meeting')).toBe('annual-meeting');
  });

  it('drops characters outside a-z, 0-9 and the hyphen', () => {
    // Chinese never reaches the URL: the generator translates first.
    expect(slugify('福和會 forum')).toBe('forum');
    expect(slugify('福和會七週年年會')).toBe('');
  });

  it('never leaves a leading or trailing hyphen', () => {
    expect(slugify('— Hello! —')).toBe('hello');
    expect(slugify('...')).toBe('');
    expect(slugify('The')).toBe('');
  });

  it('cuts a long title at a word boundary, never mid-word', () => {
    const long = slugify('Taiwan Relations Act 45th anniversary forum');
    expect(long).toBe('taiwan-relations-act-45th-anniversary');
    expect(long.length).toBeLessThanOrEqual(MAX_SLUG_LENGTH);
  });

  it('hard-cuts a single word that is longer than the limit on its own', () => {
    const out = slugify('a'.repeat(60));
    expect(out).toBe('a'.repeat(MAX_SLUG_LENGTH));
  });

  it('never ends on a hyphen after cutting', () => {
    for (const n of [38, 39, 40, 41, 42, 43]) {
      const title = `${'ab '.repeat(20)}`.slice(0, n);
      expect(slugify(title)).not.toMatch(/-$/);
    }
  });

  it('produces something the article schema accepts, for every real title shape', () => {
    const titles = [
      'Founding press conference',
      "Taiwan's lost economic policy forum",
      'G and G Armament visit',
      'FRA Welcomed Former US Secretary of State Pompeo Visiting Taiwan',
      'The FRA Holds “Love, Faith, Courage” Memorial for Charlie Kirk',
      '7th anniversary annual meeting',
      '200,000 masks donated to Hokkaido',
    ];
    for (const title of titles) {
      const slug = slugify(title);
      expect(slug.length, title).toBeLessThanOrEqual(MAX_SLUG_LENGTH);
      expect(() => articleSchema.parse({ date: '2021-01-21', slug }), title).not.toThrow();
    }
  });
});

describe('dedupeSlugs', () => {
  it('leaves a slug alone when nothing else shares its day', () => {
    const out = dedupeSlugs([ref('20260502', '2026-05-02', 'anti-fraud-forum')]);
    expect(out.map((e) => e.slug)).toEqual(['anti-fraud-forum']);
  });

  it('leaves the same slug on two different days alone', () => {
    const out = dedupeSlugs([
      ref('20201003', '2020-10-03', 'health-insurance-forum'),
      ref('20210425', '2021-04-25', 'health-insurance-forum'),
    ]);
    expect(out.map((e) => e.slug)).toEqual(['health-insurance-forum', 'health-insurance-forum']);
  });

  it('gives the second event on one day a -2, and the third a -3', () => {
    const out = dedupeSlugs([
      ref('20191027', '2019-10-27', 'forum'),
      ref('20191027-2', '2019-10-27', 'forum'),
      ref('20191027-3', '2019-10-27', 'forum'),
    ]);
    expect(out.map((e) => e.slug)).toEqual(['forum', 'forum-2', 'forum-3']);
  });

  it('numbers by directory id, so the result is the same whatever order it is given', () => {
    // The directory ids already carry assignSlugs()'s order: it wrote 20191027
    // for the first same-day event and 20191027-2 for the second. Sorting on
    // the id reproduces that order without needing section and title again.
    const forward = dedupeSlugs([
      ref('20191027', '2019-10-27', 'forum'),
      ref('20191027-2', '2019-10-27', 'forum'),
    ]);
    const backward = dedupeSlugs([
      ref('20191027-2', '2019-10-27', 'forum'),
      ref('20191027', '2019-10-27', 'forum'),
    ]);
    expect(Object.fromEntries(forward.map((e) => [e.id, e.slug]))).toEqual({
      '20191027': 'forum',
      '20191027-2': 'forum-2',
    });
    expect(Object.fromEntries(backward.map((e) => [e.id, e.slug]))).toEqual({
      '20191027': 'forum',
      '20191027-2': 'forum-2',
    });
  });

  it('keeps the order it was given', () => {
    const out = dedupeSlugs([
      ref('20191027-2', '2019-10-27', 'forum'),
      ref('20191027', '2019-10-27', 'forum'),
    ]);
    expect(out.map((e) => e.id)).toEqual(['20191027-2', '20191027']);
  });

  it('numbers an empty slug too, so two untitled days do not share one URL', () => {
    const out = dedupeSlugs([
      ref('20191027', '2019-10-27', ''),
      ref('20191027-2', '2019-10-27', ''),
    ]);
    expect(out.map((e) => e.slug)).toEqual(['', '2']);
    expect(out.map((e) => buildPath(e.date, e.slug))).toEqual(['2019-10-27', '2019-10-27-2']);
  });

  it('keeps a numbered slug inside the length limit', () => {
    const long = 'a'.repeat(MAX_SLUG_LENGTH);
    const out = dedupeSlugs([ref('20191027', '2019-10-27', long), ref('20191027-2', '2019-10-27', long)]);
    expect(out[1].slug.length).toBeLessThanOrEqual(MAX_SLUG_LENGTH);
    expect(out[1].slug).toMatch(/-2$/);
  });

  it('does not mutate its input', () => {
    const input = [ref('20191027', '2019-10-27', 'forum'), ref('20191027-2', '2019-10-27', 'forum')];
    dedupeSlugs(input);
    expect(input.map((e) => e.slug)).toEqual(['forum', 'forum']);
  });
});

describe('article URLs', () => {
  it('uses the date alone while the slug is empty', () => {
    expect(articleSegment({ id: '20210121', date: '2021-01-21', slug: '' })).toBe('2021-01-21');
    expect(articlePath({ id: '20210121', date: '2021-01-21', slug: '' })).toBe(
      'conservative-values/articles/2021-01-21/',
    );
  });

  it('appends the slug once it is filled in', () => {
    const r = { id: '20210121', date: '2021-01-21', slug: 'us-policy-unchanged' };
    expect(articleSegment(r)).toBe('2021-01-21-us-policy-unchanged');
    expect(articlePath(r)).toBe('conservative-values/articles/2021-01-21-us-policy-unchanged/');
  });
});

describe('event URLs', () => {
  it('builds the path from the date and the slug', () => {
    const r = { id: '20260502', date: '2026-05-02', slug: 'digital-platform-anti-fraud-forum' };
    expect(eventSegment(r)).toBe('2026-05-02-digital-platform-anti-fraud-forum');
    expect(eventPath(r)).toBe('events/2026-05-02-digital-platform-anti-fraud-forum/');
  });

  it('uses the date alone when a slug is empty', () => {
    expect(eventPath({ id: '20220115', date: '2022-01-15', slug: '' })).toBe('events/2022-01-15/');
  });
});

/**
 * The slugs as they are on disk. The owner approved them on 2026-09-21 and they
 * are the public URLs now, so these tests guard the content files, not the rule.
 */
describe('the slugs in the content files', () => {
  const dirs = (kind: string) =>
    readdirSync(`src/content/${kind}`, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

  const dataOf = (kind: string, file: string, id: string) =>
    yaml.load(readFileSync(`src/content/${kind}/${id}/${file}`, 'utf8')) as Record<string, unknown>;

  it('gives all 56 events an event.yaml that parses under the schema', () => {
    const ids = dirs('events');
    expect(ids).toHaveLength(56);
    for (const id of ids) {
      expect(() => eventSchema.parse(dataOf('events', 'event.yaml', id)), id).not.toThrow();
    }
  });

  it('gives every dated page a slug — none is held any more', () => {
    // Four were held empty while the owner checked three people's names and
    // one word with 福和會. All four were answered on 2026-09-21 (decision 26),
    // so nothing is served at its date alone now.
    const empty = [
      ...dirs('events').filter((id) => !dataOf('events', 'event.yaml', id).slug),
      ...dirs('articles').filter((id) => !dataOf('articles', 'article.yaml', id).slug),
    ];
    expect(empty).toEqual([]);
  });

  it('spells the three people\u2019s names the way 福和會 gave them', () => {
    // A person's name belongs to that person. These three came from 福和會, not
    // from a translation here, so they are pinned.
    const slugOf = (id: string) => dataOf('events', 'event.yaml', id).slug;
    expect(slugOf('20201029')).toBe('memorial-for-elder-robert-lee');
    expect(slugOf('20230801')).toBe('yi-min-lin-book-launch');
    expect(slugOf('20221225')).toBe('memorial-concert-for-jonathan-tseng');
  });

  it('keeps 福和會\u2019s own word "Confluence", which is not a typo', () => {
    // DomesticEN2020.html calls the 2020 健保國是論壇 a "Healthcare National
    // Confluence" too, so the word is their standard English for 國是論壇.
    expect(dataOf('events', 'event.yaml', '20220115').slug).toBe(
      'youth-national-security-confluence',
    );
  });

  it('quotes every slug, so an empty one cannot parse as null', () => {
    for (const [kind, file] of [
      ['events', 'event.yaml'],
      ['articles', 'article.yaml'],
    ]) {
      for (const id of dirs(kind)) {
        const line = readFileSync(`src/content/${kind}/${id}/${file}`, 'utf8')
          .split('\n')
          .find((l) => l.startsWith('slug:'));
        expect(line, `${kind}/${id}`).toMatch(/^slug: "[a-z0-9-]*"$/);
      }
    }
  });

  it('never gives two pages on one day the same URL', () => {
    const urls = [
      ...dirs('events').map((id) => {
        const d = dataOf('events', 'event.yaml', id);
        return eventPath({ id, date: String(d.date), slug: String(d.slug ?? '') });
      }),
      ...dirs('articles').map((id) => {
        const d = dataOf('articles', 'article.yaml', id);
        return articlePath({ id, date: String(d.date), slug: String(d.slug ?? '') });
      }),
    ];
    expect(new Set(urls).size).toBe(urls.length);
  });

  it('keeps src/lib/event-index.json in step with the event files', () => {
    // legacy-map.ts reads the index, not the collection — it is plain
    // TypeScript that the tests load without an Astro runtime. A stale index
    // would send every old deep link to a page that no longer exists.
    const ids = dirs('events');
    expect(EVENTS.map((e) => e.id)).toEqual(ids);
    for (const e of EVENTS) {
      const data = dataOf('events', 'event.yaml', e.id);
      expect(e.date, e.id).toBe(data.date);
      expect(e.slug, e.id).toBe(data.slug ?? '');
    }
  });
});
