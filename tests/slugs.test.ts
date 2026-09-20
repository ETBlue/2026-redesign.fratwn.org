import { describe, it, expect } from 'vitest';
import {
  MAX_SLUG_LENGTH,
  articlePath,
  articleSegment,
  buildPath,
  dedupeSlugs,
  slugify,
} from '../src/lib/slugs';
import { articleSchema } from '../src/content/schema';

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
      'articles/2021-01-21/',
    );
  });

  it('appends the slug once it is filled in', () => {
    const r = { id: '20210121', date: '2021-01-21', slug: 'us-policy-unchanged' };
    expect(articleSegment(r)).toBe('2021-01-21-us-policy-unchanged');
    expect(articlePath(r)).toBe('articles/2021-01-21-us-policy-unchanged/');
  });
});
