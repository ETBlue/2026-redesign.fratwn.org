import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LOCALES, type Locale } from '../src/lib/locale';

const distDir = fileURLToPath(new URL('../dist/', import.meta.url));

/**
 * The footer carries the contact block and the donation account on every page
 * (owner decision, 2026-09-21). The coverage report cannot catch a gap here,
 * because it counts content and this is the furniture around it — so these
 * checks are the only thing standing between a build and a charity website
 * that does not say how to give it money.
 *
 * Everything below is read out of built pages, not out of the component.
 */
const PHONE_HREF = 'tel:+886227166180';
const EMAIL = 'fratwn2018@gmail.com';
const ADDRESS_ZH = '105403 台北市南京東路三段346號3樓';
const BANK_CODE = '050-0902';
const ACCOUNT_NO = '090-12-095195';
const HOLDER = '社團法人福和會';

const FACEBOOK = 'https://www.facebook.com/FansOfFormosaRepublicanAssociation';
const X = 'https://x.com/FRA_Taiwan';

/** One page of each kind, so a footer missing from one route is caught. */
const PAGES = (locale: Locale) => [
  `${locale}/index.html`,
  `${locale}/conservative-values/index.html`,
  `${locale}/conservative-values/left-or-right/index.html`,
  `${locale}/conservative-values/daily-news/index.html`,
  `${locale}/conservative-values/daily-news/2026-08-10/index.html`,
  `${locale}/about/publications/index.html`,
  `${locale}/domestic/index.html`,
  `${locale}/events/2026-05-02-digital-platform-anti-fraud-forum/index.html`,
];

const footerOf = (page: string) => {
  const html = readFileSync(`${distDir}${page}`, 'utf8');
  const found = html.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0];
  expect(found, `${page} has no site footer`).toBeTruthy();
  return found!;
};

/** Visible text, tags stripped, whitespace collapsed. */
const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

describe.skipIf(!existsSync(distDir))('the site footer (requires a prior `npm run build`)', () => {
  const cases = LOCALES.flatMap((locale) => PAGES(locale).map((page) => ({ locale, page })));

  it.each(cases)('$page carries the contact block', ({ page }) => {
    const footer = footerOf(page);
    const text = textOf(footer);
    expect(footer, 'the phone is not a tel: link').toContain(`href="${PHONE_HREF}"`);
    expect(footer, 'the e-mail is not a mailto: link').toContain(`href="mailto:${EMAIL}"`);
    expect(text, 'the e-mail is not printed').toContain(EMAIL);
    expect(text, 'the bank code is missing').toContain(BANK_CODE);
    expect(text, 'the account number is missing').toContain(ACCOUNT_NO);
    expect(text, 'the account holder is missing').toContain(HOLDER);
  });

  it.each(cases)('$page carries both social links', ({ page }) => {
    const footer = footerOf(page);
    expect(footer).toContain(`href="${FACEBOOK}"`);
    expect(footer).toContain(`href="${X}"`);
    // No feed, no widget, no third-party script — plain links only.
    expect(footer).not.toMatch(/<script/i);
    expect(footer).not.toMatch(/<iframe/i);
  });

  /**
   * The e-mail is the organisation's own published address, lower case.
   * legacy/About.html writes it once with a capital F; the footer spelling is
   * the one used here, and a capital F would be a different mailbox to a
   * case-sensitive mail server.
   */
  it('spells the e-mail in lower case everywhere', () => {
    for (const { page } of cases) {
      expect(footerOf(page)).not.toContain('Fratwn2018');
    }
  });

  /**
   * The address is never translated into Japanese. legacy/indexJP.html writes
   * 台北市南京東路セクション4 — "section 4", where the address is 三段, section
   * 3. So ja shows the Chinese address, marked lang="zh-Hant" so a screen
   * reader does not read it in the wrong voice.
   */
  it('shows the Chinese address on zh-tw and ja, and the postal English one on en', () => {
    expect(textOf(footerOf('zh-tw/index.html'))).toContain(ADDRESS_ZH);

    const ja = footerOf('ja/index.html');
    expect(textOf(ja)).toContain(ADDRESS_ZH);
    expect(ja, 'the Chinese address on a ja page needs lang="zh-Hant"').toContain('lang="zh-Hant"');
    expect(textOf(ja), 'the wrong Japanese address is back').not.toContain('セクション');

    const en = textOf(footerOf('en/index.html'));
    expect(en).toContain('3F, No. 346, Sec 3, Nanjing E. Rd.');
    expect(en, 'the English page should not print the Chinese address').not.toContain(ADDRESS_ZH);
  });

  /** Each locale keeps the row labels its own legacy footer used. */
  it.each([
    ['zh-tw', ['聯絡電話', '服務信箱', '聯絡地址', '捐款帳號']],
    ['ja', ['電話番号', 'メール', 'アドレス', '寄付口座']],
    ['en', ['Tel', 'e-mail', 'Address', 'Account']],
  ] as Array<[Locale, string[]]>)('labels the %s rows the way the old site did', (locale, labels) => {
    const text = textOf(footerOf(`${locale}/index.html`));
    for (const label of labels) expect(text, `${locale} is missing ${label}`).toContain(label);
  });

  /** The phone is printed the way each old footer printed it. */
  it('prints the domestic phone form on zh-tw and the international one elsewhere', () => {
    expect(textOf(footerOf('zh-tw/index.html'))).toContain('(02) 2716-6180');
    expect(textOf(footerOf('ja/index.html'))).toContain('+886-2-2716-6180');
    expect(textOf(footerOf('en/index.html'))).toContain('+886-2-2716-6180');
  });

  /** It ships 8,647 times, so it must stay small. */
  it('keeps the footer under 1.5 KB of markup', () => {
    for (const locale of LOCALES) {
      const bytes = Buffer.byteLength(footerOf(`${locale}/index.html`), 'utf8');
      expect(bytes, `${locale} footer is ${bytes} bytes`).toBeLessThan(1536);
    }
  });
});
