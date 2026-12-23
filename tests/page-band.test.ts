// One head band. Every page that is not the home page, an event or an
// article opens with the same band (PageBand.astro): the title, in one size,
// and at most one line of content.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const files = (dir: string): string[] =>
  readdirSync(`${root}${dir}`, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith('.astro') ? [`${dir}/${e.name}`] : []);
const css = readFileSync(`${root}src/styles/base.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('the head band in the source', () => {
  it('only the band component, the home page, an event and an article print an h1', () => {
    const withH1 = [...files('src/components'), ...files('src/pages')]
      .filter((f) => /<h1[ >]/.test(readFileSync(`${root}${f}`, 'utf8')))
      .sort();
    expect(withH1).toEqual([
      'src/components/PageBand.astro',
      'src/pages/[locale]/conservative-values/articles/[slug].astro',
      'src/pages/[locale]/events/[slug].astro',
      'src/pages/[locale]/index.astro',
    ]);
  });

  it('the band title has one size, set in one rule', () => {
    const sized = [...css.matchAll(/([^{}]*)\{([^{}]*)\}/g)]
      .filter((m) => /\.page-title/.test(m[1]) && /font-size/.test(m[2]))
      .map((m) => m[1].trim());
    expect(sized).toEqual(['.band-head .page-title']);
    // The old forms are gone.
    for (const old of ['.listing-title', '.listing-head', '.day-date', '.listing-lede']) {
      expect(css.includes(old), old).toBe(false);
    }
  });
});

const dist = `${root}dist/`;
describe.skipIf(!existsSync(`${dist}zh-tw/index.html`))('the head band in dist/', () => {
  const pages = [
    'about/', 'about/timeline/', 'about/roster/', 'about/publications/',
    'conservative-values/', 'conservative-values/opinions/', 'conservative-values/left-or-right/',
    'conservative-values/daily-news/', 'conservative-values/daily-news/2023/', 'conservative-values/daily-news/2026-08-10/',
    'domestic/', 'domestic/2023/', 'international/',
  ];
  it.each(['zh-tw', 'ja', 'en'].flatMap((l) => pages.map((p) => `${l}/${p}`)))('%s opens with the one band', (page) => {
    const html = readFileSync(`${dist}${page}index.html`, 'utf8');
    const bands = html.match(/<header class="band-head[^"]*"[^>]*>[\s\S]*?<\/header>/g) ?? [];
    expect(bands).toHaveLength(1);
    expect(bands[0].match(/<h1 class="page-title[^"]*"/g)).toHaveLength(1);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    // At most one line of content beside the title.
    expect((bands[0].match(/class="[^"]*band-line[^"]*"/g) ?? []).length).toBeLessThanOrEqual(1);
  });
});
