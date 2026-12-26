import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import yaml from 'js-yaml';
import { articleSchema, ctaSchema } from '../src/content/schema';
import { PUBLICATIONS } from '../src/lib/publications';
import { articlePathById } from '../src/lib/articles';
import { LOCALES } from '../src/lib/locale';
import { BUILT, escapeRegExp } from './built-site';

const distDir = fileURLToPath(new URL('../dist/', import.meta.url));

/** The one article that carries a call to action today: 2020-11-10. */
const ID = '20201110';

const articleYaml = (id: string) =>
  articleSchema.parse(yaml.load(readFileSync(`src/content/articles/${id}/article.yaml`, 'utf8')));

const cta = articleYaml(ID).cta!;

/** Strip tags, decode the few entities Astro writes, and squash whitespace. */
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    // Every whitespace run collapses EXCEPT the ideographic space U+3000, which
    // JavaScript's \s matches too. That space is real content here: it is what
    // separates 主談人 from 與談人 on the banner, and collapsing it would make
    // this test pass on a page that had quietly lost it.
    .replace(/[^\S　]+/g, ' ')
    .trim();

describe('the call-to-action content', () => {
  it('sits on 2020-11-10 and on no other article', () => {
    const withCta = ['20201110', '20201117', '20201207', '20201229', '20210106', '20210114',
      '20210121', '20210309'].filter((id) => articleYaml(id).cta);
    expect(withCta).toEqual([ID]);
  });

  it('is the 迷失的台灣財經政策 booklet, with its three topics', () => {
    expect(ctaSchema.parse(cta)).toEqual({
      image: '20190317_0.jpg',
      href: '20190317.pdf',
      headline: '迷失的台灣財經政策',
      subhead: '福和會座談文集',
      items: [
        {
          title: '蹉跎財稅體制，減損經濟活力',
          people: '主談人：顏慶章博士　與談人：吳德豐副所長　與談人：林桓博士',
        },
        {
          title: '禁福島食品與美豬，自毀經貿結盟',
          people: '主談人：李淳博士　與談人：張武修博士　與談人：顏慧欣博士',
        },
        {
          title: '僵化勞動制度，徒增企業負擔',
          people: '主談人：高為邦博士　與談人：蔡練生秘書長　與談人：范良棟秘書長',
        },
      ],
    });
  });

  it('points at a PDF this repository has, which the publications list also knows', () => {
    expect(existsSync(`src/assets/publications/${cta.href}`)).toBe(true);
    expect(PUBLICATIONS.map((p) => p.file)).toContain(cta.href);
  });

  it('uses a picture this repository has', () => {
    expect(existsSync(`src/images/${cta.image}`)).toBe(true);
  });

  it('keeps the banner out of the article prose', () => {
    // The banner is not an illustration of the 2020-11-10 statement: it
    // advertises a booklet about something else. If it came back into `images`
    // it would be shown twice, once as a figure and once as the call to action.
    const data = articleYaml(ID);
    expect(data.images.map((i) => i.file)).not.toContain(cta.image);
    expect(readFileSync(`src/content/articles/${ID}/zh-tw.md`, 'utf8')).not.toContain(cta.image);
  });
});

// Skipped when dist/ doesn't exist, matching tests/legacy-map.test.ts.
describe.skipIf(!existsSync(distDir))(
  'dist/ output (requires a prior `npm run build`)',
  () => {
    // The path comes from articlePathById(), never spelled out here: Task 4
    // gave every article a slug, and a hard-coded URL in this file would have
    // to be edited again the next time one changes.
    const page = (locale: string) =>
      readFileSync(`${distDir}${locale}/${articlePathById(ID)}index.html`, 'utf8');

    const block = (html: string) =>
      html.match(/<section class="call-to-action"[\s\S]*?<\/section>/)?.[0] ?? '';

    it('renders the call-to-action section exactly once, in all three locales', () => {
      for (const locale of LOCALES) {
        const matches = page(locale).match(/<section class="call-to-action"/g) ?? [];
        expect(matches.length, locale).toBe(1);
      }
    });

    it('prints every line of the banner as real text, not only as a picture', () => {
      for (const locale of LOCALES) {
        const rendered = text(block(page(locale)));
        expect(rendered, `${locale} headline`).toContain(cta.headline);
        expect(rendered, `${locale} subhead`).toContain(cta.subhead!);
        for (const item of cta.items) {
          expect(rendered, `${locale}: ${item.title}`).toContain(item.title);
          expect(rendered, `${locale}: ${item.people}`).toContain(item.people);
        }
      }
    });

    it('links the whole block to the local PDF, base path and all', () => {
      for (const locale of LOCALES) {
        const href = block(page(locale)).match(/<a class="cta-link" href="([^"]+)"/)?.[1];
        expect(href, locale).toBeDefined();
        // The link must start with the base path of the build. When the site
        // is served from a subdirectory, a link without the base would 404.
        // And the file must be this repository's copy, never the old origin
        // (decision 18), so the link names no other host.
        expect(href, locale).toMatch(new RegExp(`^${escapeRegExp(BUILT.prefix)}/.*20190317.*\\.pdf$`));
        expect(href, locale).not.toMatch(/^\/\//);
        expect(href, locale).not.toContain('fratwn.org/images/');
      }
    });

    it('gives the banner picture an empty alt, because the text carries it', () => {
      const img = block(page('zh-tw')).match(/<img[^>]*class="cta-image"[^>]*>/)?.[0] ?? '';
      expect(img).not.toBe('');
      // Astro writes a bare `alt` for an empty one, so both spellings pass —
      // what must never appear is alt text with words in it.
      expect(img).toMatch(/\salt(=""|\s|>)/);
    });

    it('shows the banner once on the page, and never inside the prose', () => {
      for (const locale of LOCALES) {
        const html = page(locale);
        const body = html.match(/<div class="event-body"[\s\S]*?<\/div>/)?.[0] ?? '';
        expect(body, `${locale} prose`).not.toContain('20190317_0');
        expect(html.match(/<section class="article-figures"/g) ?? [], locale).toHaveLength(1);
        // The figures section holds the FAO photo and nothing else here.
        const figures = html.match(/<section class="article-figures"[\s\S]*?<\/section>/)?.[0] ?? '';
        expect(figures, `${locale} figures`).not.toContain('20190317_0');
      }
    });
  },
);
