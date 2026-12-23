// Checks the built pages: TW Mandarin names carry lang="zh-Hant", and
// the TW Mandarin quote on ja and en says it is the original. Skipped when
// dist/ has not been built.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { HOME_SEATS } from '../src/lib/round-table';

const dist = 'dist';
const page = (p: string) => readFileSync(`${dist}${p}`, 'utf8');
const built = existsSync(`${dist}/ja/index.html`);

describe.skipIf(!built)('TW Mandarin on ja and en pages', () => {
  for (const locale of ['ja', 'en']) {
    it(`${locale}: every Han-only name on the roster ring has lang="zh-Hant"`, () => {
      const html = page(`/${locale}/about/roster/index.html`);
      const names = [...html.matchAll(/<span class="rt-person"([^>]*)>([^<]+)<\/span>/g)];
      expect(names.length).toBe(22);
      for (const [, attrs, name] of names) {
        if (/^[\p{Script=Han}\s·・]+$/u.test(name.trim())) expect(attrs, name).toContain('lang="zh-Hant"');
      }
    });
    it(`${locale}: the roster names carry lang="zh-Hant" when Han-only`, () => {
      const html = page(`/${locale}/about/roster/index.html`);
      const names = [...html.matchAll(/<h2 class="person-name"([^>]*)>\s*<span([^>]*)>([^<]+)<\/span>/g)];
      expect(names.length).toBe(22);
      for (const [, h2, span, name] of names) {
        if (/^[\p{Script=Han}\s·・]+$/u.test(name.trim())) expect(h2 + span, name).toContain('lang="zh-Hant"');
      }
    });
  }
  it('ja names 李啟誠 and 何美鄉 are marked', () => {
    const html = page('/ja/about/roster/index.html');
    expect(html).toMatch(/lang="zh-Hant"[^>]*>李啟誠</);
    expect(html).toMatch(/lang="zh-Hant"[^>]*>何美鄉</);
  });
  it('the value points: ja quotes its own text, en shows none in the hero', () => {
    // ja has the NPO's own Japanese wording of the six points, so it needs no label.
    expect(page('/ja/index.html')).not.toContain('原文（台湾華語）');
    expect(page('/ja/index.html')).toContain('穏健な姿勢で、現実的に課題を解決する。');
    // en has no wording of its own. Its hero does not show the TW Mandarin text.
    expect(page('/en/index.html')).not.toContain('<blockquote');
    expect(page('/en/index.html')).not.toContain('Original in Taiwanese Mandarin');
    expect(page('/zh-tw/index.html')).not.toContain('home-quote-original');
  });
});

// The home hero shows the table as a picture only, so it never has to change
// when the members change. No names, no 已故 marks, no member count.
describe.skipIf(!built)('home hero has no member list', () => {
  const people = readdirSync('src/content/people').flatMap((id) =>
    ['zh-tw', 'ja', 'en'].flatMap((l) => {
      const f = `src/content/people/${id}/${l}.md`;
      if (!existsSync(f)) return [];
      const m = readFileSync(f, 'utf8').match(/^name:\s*"?([^"\n]+)"?/m);
      return m ? [m[1].trim()] : [];
    }),
  );
  it('found the member names to look for', () => expect(people.length).toBeGreaterThan(40));

  for (const locale of ['zh-tw', 'ja', 'en']) {
    const html = built ? page(`/${locale}/index.html`) : '';
    const intro = html.slice(html.indexOf('class="home-intro'), html.indexOf('class="home-work'));
    // The table element only: from its opening tag to the end of its <svg>.
    const tableAt = intro.indexOf('class="home-table"');
    const table = intro.slice(tableAt, intro.indexOf('</svg>', tableAt));

    it(`${locale}: no member name in the hero`, () => {
      expect(intro.length).toBeGreaterThan(1000);
      for (const name of people) expect(intro, name).not.toContain(`>${name}<`);
      expect(intro).not.toMatch(/rt-person|rt-late|rt-seats/);
    });
    it(`${locale}: the table picture has no number and no text, and is hidden from screen readers`, () => {
      expect(table).toContain('class="home-table-art" aria-hidden="true"');
      // `table` starts inside the opening tag, so drop the rest of that tag first.
      const text = table.slice(table.indexOf('>') + 1).replace(/<[^>]+>/g, ' ');
      expect(text.trim()).toBe('');
      // The link to the members is one of the hero's two buttons.
      expect(intro).toMatch(/class="home-links">[\s\S]*?href="[^"]*\/about\/roster\/?"/);
    });
    it(`${locale}: the guests are named by place only, with a link to 座上賓 and no number`, () => {
      if (locale === 'en') {
        // en: the places stand at the table as six links.
        const places = [...intro.matchAll(/<li><a href="#guests-[a-z]+">([^<]+)<\/a><\/li>/g)].map((m) => m[1]);
        expect(places).toHaveLength(6);
        for (const p of places) expect(p).not.toMatch(/\d/);
        return;
      }
      const m = intro.match(/class="home-guest-fact"><a href="#guests">([^<]+)<\/a>/);
      expect(m).not.toBeNull();
      expect(m![1]).not.toMatch(/\d/);
    });
    it(`${locale}: the seat count does not follow the roster`, () => {
      expect((table.match(/class="rt-seat"/g) ?? []).length).toBe(HOME_SEATS);
    });
  }
});
