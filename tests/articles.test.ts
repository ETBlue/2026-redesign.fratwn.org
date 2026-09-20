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

  it("leaves every slug empty until the owner has reviewed Task 4's proposals", () => {
    for (const id of IDS) {
      expect((yamlOf(id) as { slug: string }).slug, id).toBe('');
    }
  });

  it('lists only images this repository actually has', () => {
    for (const id of IDS) {
      for (const img of (yamlOf(id) as { images: string[] }).images) {
        expect(existsSync(`src/images/${img}`), `${id}: ${img}`).toBe(true);
      }
    }
  });

  it('carries the illustrations the legacy pages carried', () => {
    const counts = Object.fromEntries(
      IDS.map((id) => [id, (yamlOf(id) as { images: string[] }).images.length]),
    );
    expect(counts).toEqual({
      '20201110': 1,
      '20201117': 1,
      '20201207': 1,
      '20201229': 1,
      '20210106': 2,
      '20210114': 2,
      '20210121': 5,
      '20210309': 0,
    });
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
      expect(a.images, a.id).not.toContain('FraPoint.jpg');
    }
  });

  it('reports third-party images rather than re-hosting them', async () => {
    // Five illustrations come from fao.org and Wikimedia, not from 福和會. They
    // are not copied in, so they are listed by the script and named in the task
    // report instead of vanishing.
    const external = (await parseAll()).flatMap((a) => a.external);
    expect(external).toHaveLength(5);
    for (const url of external) expect(url).not.toContain('fratwn.org');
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

  it('uses the date alone while the slug is empty', () => {
    expect(articleSegment({ id: '20210121', date: '2021-01-21', slug: '' })).toBe('2021-01-21');
    expect(articlePathById('20210121')).toBe('articles/2021-01-21/');
  });

  it('appends the slug once Task 4 fills it in', () => {
    expect(
      articlePath({ id: '20210121', date: '2021-01-21', slug: 'us-policy-unchanged' }),
    ).toBe('articles/2021-01-21-us-policy-unchanged/');
  });

  it('returns nothing for an id no article has, so a bad reference cannot render', () => {
    expect(articlePathById('19990101')).toBeUndefined();
  });
});

describe('the legacy redirects', () => {
  it('maps every 2020news/Z*.html path to its article', () => {
    for (const id of IDS) {
      expect(LEGACY_PATHS[`2020news/Z${id}.html`], id).toEqual({
        locale: 'zh-tw',
        path: `articles/${isoDate(id)}/`,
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
