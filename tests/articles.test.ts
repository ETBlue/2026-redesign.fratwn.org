import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import yaml from 'js-yaml';
import {
  articleId,
  isoDate,
  parseArticle,
  parseAll,
  sourceFiles,
  toMarkdown,
  toYaml,
} from '../scripts/migrate-articles.mjs';
import { articleSchema, articleProseSchema } from '../src/content/schema';
import { ARTICLES, articlePath, articlePathById, articleSegment } from '../src/lib/articles';
import { LEGACY_PATHS } from '../src/lib/legacy-map';

/** The 8 statement pages, by id. The old site served each at 2020news/Z<id>.html. */
const IDS = [
  '20201110',
  '20201117',
  '20201207',
  '20201229',
  '20210106',
  '20210114',
  '20210121',
  '20210309',
];

const dirs = () =>
  readdirSync('src/content/articles', { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

const yamlOf = (id: string) =>
  yaml.load(readFileSync(`src/content/articles/${id}/article.yaml`, 'utf8'));

interface ArticleImage {
  file?: string;
  src?: string;
  alt?: string;
  credit?: { title: string; source: string; licence: string; href?: string };
}

const imagesOf = (id: string) => (yamlOf(id) as { images: ArticleImage[] }).images ?? [];

const markdownOf = (id: string) => readFileSync(`src/content/articles/${id}/zh-tw.md`, 'utf8');

const frontmatterOf = (id: string) => {
  const text = markdownOf(id);
  const end = text.indexOf('\n---', 3);
  return yaml.load(text.slice(3, end)) as Record<string, unknown>;
};

const bodyOf = (id: string) => {
  const text = markdownOf(id);
  return text.slice(text.indexOf('\n---', 3) + 4).trim();
};

describe('the migrated collection', () => {
  it('holds all 8 statement pages and nothing else', () => {
    expect(dirs()).toEqual(IDS);
  });

  it('gives every article an article.yaml that parses under the schema', () => {
    for (const id of IDS) {
      expect(() => articleSchema.parse(yamlOf(id)), id).not.toThrow();
    }
  });

  it('gives every article a zh-tw.md whose frontmatter parses under the schema', () => {
    for (const id of IDS) {
      expect(() => articleProseSchema.parse(frontmatterOf(id)), id).not.toThrow();
    }
  });

  it('gives every article real prose, not just a title', () => {
    for (const id of IDS) {
      // The shortest of the eight, 20201229, runs to about 1,400 characters.
      // A page that parsed to nothing would still have a valid frontmatter, so
      // the length is what catches an extractor that silently stopped working.
      expect(bodyOf(id).length, id).toBeGreaterThan(600);
      expect(bodyOf(id).split('\n\n').length, id).toBeGreaterThanOrEqual(6);
    }
  });

  it('gives every article a title and a signature line', () => {
    for (const id of IDS) {
      const fm = frontmatterOf(id);
      expect(String(fm.title).length, id).toBeGreaterThan(3);
      expect(String(fm.byline), id).toMatch(/\d{4}年\d{1,2}月\d{1,2}日$/);
    }
  });

  it("keeps the author of the one signed piece, whose own date is not the filename's", () => {
    // Z20210309.html is signed "福和會理事、台灣環境保護聯盟評委 李建畿" and dated
    // 2021年3月7日 — two days before the date in its filename. The byline is the
    // only place that author is named, so it is kept verbatim rather than
    // rebuilt from `date`.
    expect(frontmatterOf('20210309').byline).toBe(
      '福和會理事、台灣環境保護聯盟評委 李建畿，2021年3月7日',
    );
    expect((yamlOf('20210309') as { date: string }).date).toBe('2021-03-09');
  });

  it('quotes every date, so none of them becomes a native Date', () => {
    for (const id of IDS) {
      const line = readFileSync(`src/content/articles/${id}/article.yaml`, 'utf8')
        .split('\n')
        .find((l) => l.startsWith('date:'));
      expect(line, id).toMatch(/^date: "\d{4}-\d{2}-\d{2}"$/);
    }
    for (const id of IDS) {
      expect(typeof (yamlOf(id) as { date: unknown }).date, id).toBe('string');
    }
  });

  it('derives each date from the directory name', () => {
    for (const id of IDS) {
      expect((yamlOf(id) as { date: string }).date, id).toBe(isoDate(id));
    }
  });

  it('gives every article the English slug the owner approved', () => {
    // Decision 22. The owner reviewed docs/slug-review.md on 2026-09-21 and
    // approved all eight, so unlike four of the events none of these is empty.
    expect(Object.fromEntries(IDS.map((id) => [id, (yamlOf(id) as { slug: string }).slug]))).toEqual({
      '20201110': 'do-not-cut-off-trade-and-allies',
      '20201117': 'taiwan-is-not-part-of-china',
      '20201207': 'cabinet-should-explain-itself',
      '20201229': 'us-congress-backs-office-renaming',
      '20210106': 'us-laws-back-taiwan-against-china',
      '20210114': 'state-department-lifts-contact-limits',
      '20210121': 'us-policy-unchanged',
      '20210309': 'environmental-pharisees',
    });
  });

  it('lists only images this repository actually has', () => {
    for (const id of IDS) {
      for (const img of imagesOf(id)) {
        if (!img.file) continue;
        expect(existsSync(`src/images/${img.file}`), `${id}: ${img.file}`).toBe(true);
      }
    }
  });

  it('carries the illustrations the legacy pages carried', () => {
    // Task 3b changed these counts, and every change is an owner decision:
    //   20201110 lost the 迷失的台灣財經政策 banner, which is not an illustration
    //            of that statement — it is now the page's call to action — and
    //            gained the FAO photo, which Task 3 had left out.
    //   20201117, 20210309 gained a Wikimedia picture, copied in with a credit.
    //   20201207, 20201229 gained the FAO photo.
    const counts = Object.fromEntries(IDS.map((id) => [id, imagesOf(id).length]));
    expect(counts).toEqual({
      '20201110': 1,
      '20201117': 2,
      '20201207': 2,
      '20201229': 2,
      '20210106': 2,
      '20210114': 2,
      '20210121': 5,
      '20210309': 1,
    });
  });

  it('prints a credit under each of the two pictures it did not make', () => {
    const credited = IDS.flatMap((id) =>
      imagesOf(id)
        .filter((i) => i.credit)
        .map((i) => [id, i.file, i.credit] as const),
    );
    expect(credited.map(([id, file]) => `${id}/${file}`)).toEqual([
      '20201117/DengXiaopingCarter_NARA_183300.jpg',
      '20210309/ChristAndThePharisees_MET_DP849957.jpg',
    ]);
    for (const [id, , credit] of credited) {
      // Title, holder and licence, plus the page that states the licence, so a
      // reader can check the claim instead of trusting it.
      expect(credit!.title, id).toBeTruthy();
      expect(credit!.source, id).toBeTruthy();
      expect(credit!.licence, id).toContain('public domain');
      expect(credit!.href, id).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    }
  });

  it('loads only the FAO photo from another organisation, on the three 萊豬 statements', () => {
    const remote = IDS.flatMap((id) =>
      imagesOf(id)
        .filter((i) => i.src)
        .map((i) => [id, i.src] as const),
    );
    expect(remote).toEqual([
      ['20201110', 'https://www.fao.org/typo3temp/pics/6b3db05a23.jpg'],
      ['20201207', 'https://www.fao.org/typo3temp/pics/6b3db05a23.jpg'],
      ['20201229', 'https://www.fao.org/typo3temp/pics/6b3db05a23.jpg'],
    ]);
    // https, not the http:// the legacy markup writes: that URL redirects, and
    // a redirect on an http image is one more thing that can fail.
    for (const [id, src] of remote) expect(src, id).toMatch(/^https:\/\//);
  });

  it('never points at the old origin', () => {
    for (const id of IDS) {
      expect(markdownOf(id), id).not.toContain('fratwn.org');
      expect(readFileSync(`src/content/articles/${id}/article.yaml`, 'utf8'), id).not.toContain(
        'fratwn.org',
      );
    }
  });
});

describe('the extractor', () => {
  it('reads the id out of a legacy filename', () => {
    expect(articleId('legacy/2020news/Z20210121.html')).toBe('20210121');
    expect(() => articleId('legacy/2020news/20210121.html')).toThrow();
  });

  it('turns an id into a calendar date', () => {
    expect(isoDate('20210121')).toBe('2021-01-21');
  });

  it('finds all 8 sources', async () => {
    expect(await sourceFiles()).toHaveLength(8);
  });

  it('joins the two halves of a headline with the comma the 保守觀點 list uses', async () => {
    const article = parseArticle(
      'legacy/2020news/Z20210121.html',
      readFileSync('legacy/2020news/Z20210121.html', 'utf8'),
    );
    expect(article.title).toBe('美國國策不因政權交接有根本變動，斷章取義見縫插針只是貽笑大方');
  });

  it('keeps <b> as Markdown emphasis instead of dropping it', () => {
    const article = parseArticle(
      'legacy/2020news/Z20210121.html',
      readFileSync('legacy/2020news/Z20210121.html', 'utf8'),
    );
    const body = article.paragraphs.join('\n\n');
    expect(body).toContain('**「中國是最優先威脅」**');
    // An unopened </b> on Z20210309 and an empty <b> would both emit "****",
    // which Markdown renders as four literal asterisks.
    expect(body).not.toContain('****');
  });

  it('drops the 福和觀點 banner, which is page furniture on all eight', async () => {
    for (const a of await parseAll()) {
      expect(a.images.map((i: { file?: string }) => i.file), a.id).not.toContain('FraPoint.jpg');
    }
  });

  it('handles all five third-party pictures, and refuses an unknown one', async () => {
    // Task 3 left all five out and reported them. Task 3b decides each: two
    // Wikimedia pictures are copied into src/images/ with a credit, and the FAO
    // photo — the same file on three pages — is still loaded from FAO.
    const articles = await parseAll();
    expect(articles.flatMap((a) => a.remote)).toEqual([
      'https://www.fao.org/typo3temp/pics/6b3db05a23.jpg',
      'https://www.fao.org/typo3temp/pics/6b3db05a23.jpg',
      'https://www.fao.org/typo3temp/pics/6b3db05a23.jpg',
    ]);
    const credited = articles.flatMap((a) =>
      a.images.filter((i: { credit?: unknown }) => i.credit),
    );
    expect(credited).toHaveLength(2);

    // A sixth third-party picture must stop the script rather than be dropped
    // in silence — that silence is what made Task 3 miss these five.
    const html = readFileSync('legacy/2020news/Z20201110.html', 'utf8').replace(
      'http://www.fao.org/typo3temp/pics/6b3db05a23.jpg',
      'https://example.com/unknown.jpg',
    );
    expect(() => parseArticle('legacy/2020news/Z20201110.html', html)).toThrow(
      /unknown third-party image/,
    );
  });

  it('moves the 迷失的台灣財經政策 banner out of the prose and into a call to action', async () => {
    const a = (await parseAll()).find((x) => x.id === '20201110')!;
    expect(a.cta.image).toBe('20190317_0.jpg');
    expect(a.cta.href).toBe('20190317.pdf');
    expect(a.images.map((i: { file?: string }) => i.file)).not.toContain('20190317_0.jpg');
    // The banner's own link is now the call to action's href, so nothing is
    // left over in the "links not carried over" report.
    expect((await parseAll()).flatMap((x) => x.links)).toEqual([]);
  });

  it('is re-runnable: re-parsing the sources reproduces the files on disk', async () => {
    for (const a of await parseAll()) {
      expect(toYaml(a), `${a.id}/article.yaml`).toBe(
        readFileSync(`src/content/articles/${a.id}/article.yaml`, 'utf8'),
      );
      expect(toMarkdown(a), `${a.id}/zh-tw.md`).toBe(markdownOf(a.id));
    }
  });
});

describe('article URLs', () => {
  it('indexes all 8 articles, matching the content files', () => {
    expect(ARTICLES.map((a) => a.id)).toEqual(IDS);
    for (const a of ARTICLES) {
      expect(a.date, a.id).toBe((yamlOf(a.id) as { date: string }).date);
      expect(a.slug, a.id).toBe((yamlOf(a.id) as { slug: string }).slug);
    }
  });

  it('uses the date alone when a slug is empty', () => {
    expect(articleSegment({ id: '20210121', date: '2021-01-21', slug: '' })).toBe('2021-01-21');
  });

  it('builds the path from the date and the slug', () => {
    expect(
      articlePath({ id: '20210121', date: '2021-01-21', slug: 'us-policy-unchanged' }),
    ).toBe('conservative-values/articles/2021-01-21-us-policy-unchanged/');
    expect(articlePathById('20210121'))
      .toBe('conservative-values/articles/2021-01-21-us-policy-unchanged/');
  });

  it('returns nothing for an id no article has, so a bad reference cannot render', () => {
    expect(articlePathById('19990101')).toBeUndefined();
  });
});

describe('the legacy redirects', () => {
  it('maps every 2020news/Z*.html path to its article', () => {
    for (const id of IDS) {
      const slug = (yamlOf(id) as { slug: string }).slug;
      expect(LEGACY_PATHS[`2020news/Z${id}.html`], id).toEqual({
        locale: 'zh-tw',
        path: `conservative-values/articles/${isoDate(id)}-${slug}/`,
      });
    }
  });
});

describe('the 保守觀點 list', () => {
  const opinions = (locale: string) =>
    (
      yaml.load(readFileSync(`src/content/opinions/${locale}.yaml`, 'utf8')) as {
        items: { kind: string; href?: string }[];
      }
    ).items;

  it('holds no www.fratwn.org URL of any kind, in any locale', () => {
    for (const locale of ['zh-tw', 'ja', 'en']) {
      const text = readFileSync(`src/content/opinions/${locale}.yaml`, 'utf8');
      expect(text, locale).not.toContain('fratwn.org');
    }
  });

  it('points every `local` card at an article this repository has', () => {
    const local = opinions('zh-tw').filter((o) => o.kind === 'local');
    expect(local).toHaveLength(8);
    for (const card of local) {
      expect(articlePathById(card.href!), card.href).toBeDefined();
    }
    expect(local.map((o) => o.href).sort()).toEqual([...IDS].sort());
  });

  it('points every `pdf` card at a file in src/assets/publications/', () => {
    for (const locale of ['zh-tw', 'ja', 'en']) {
      for (const card of opinions(locale).filter((o) => o.kind === 'pdf')) {
        expect(existsSync(`src/assets/publications/${card.href}`), `${locale}: ${card.href}`).toBe(
          true,
        );
      }
    }
  });
});
