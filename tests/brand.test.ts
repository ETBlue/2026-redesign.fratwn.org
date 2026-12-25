// The registered logo of 福和會 and every place the site shows it.
// The logo is a registered mark: the site never redraws, recolours, crops or
// stretches it.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { LOGO, logoSize } from '../src/lib/brand';
import { iconPng, shareImagePng, SHARE_IMAGE } from '../src/lib/brand-images';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = `${root}dist`;
const built = existsSync(`${dist}/zh-tw/index.html`);
const page = (p: string) => readFileSync(`${dist}${p}`, 'utf8');

describe('the logo file', () => {
  it('is the registered PNG, with its real size', async () => {
    const meta = await sharp(`${root}${LOGO.file}`).metadata();
    expect(meta.format).toBe('png');
    expect(meta.hasAlpha).toBe(true);
    expect([meta.width, meta.height]).toEqual([LOGO.width, LOGO.height]);
  });
  it('the older copy is kept too', () => {
    expect(existsSync(`${root}src/images/FRAlogo.png`)).toBe(true);
  });
});

describe('logoSize', () => {
  it('keeps the logo in proportion at any width', () => {
    for (const w of [36, 40, 80, 168]) {
      const s = logoSize(w);
      expect(s.width).toBe(w);
      expect(s.height / s.width).toBeCloseTo(LOGO.height / LOGO.width, 1);
    }
  });
  it('gives whole pixels', () => {
    expect(logoSize(40)).toEqual({ width: 40, height: 41 });
  });
});

/** The share of pixels that differ visibly between two same-size RGBA buffers. */
const differs = (a: Buffer, b: Buffer) => {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]) > 24) n++;
  }
  return n / (a.length / 4);
};

describe('the icon and the share image', () => {
  it('the icon is a square PNG with the whole logo, in proportion, on a clear background', async () => {
    const png = await iconPng(96);
    const meta = await sharp(png).metadata();
    expect([meta.width, meta.height, meta.format]).toEqual([96, 96, 'png']);
    // The logo's own box (the part that is not clear) keeps the logo's
    // proportions: it is as high as the icon, and a little less wide.
    const { info } = await sharp(png).trim({ threshold: 0 }).toBuffer({ resolveWithObject: true });
    expect(info.height).toBeGreaterThanOrEqual(92);
    expect(info.width / info.height).toBeCloseTo(LOGO.width / LOGO.height, 1);
    // The middle of the logo is the white of its letters.
    const mid = await sharp(png).extract({ left: 48, top: 48, width: 1, height: 1 }).raw().toBuffer();
    expect([...mid.subarray(0, 3)]).toEqual([255, 255, 255]);
    // The corner is clear.
    const corner = await sharp(png).extract({ left: 0, top: 0, width: 1, height: 1 }).ensureAlpha().raw().toBuffer();
    expect(corner[3]).toBe(0);
  });
  it('the touch icon has a solid light background, and the logo keeps a margin', async () => {
    const png = await iconPng(180, { plate: true });
    const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([180, 180]);
    expect([...data.subarray(0, 4)]).toEqual([255, 255, 255, 255]);
    const mid = (8 * 180 + 90) * 4; // 8 px from the top, centre column
    expect([...data.subarray(mid, mid + 4)]).toEqual([255, 255, 255, 255]);
  });
  it('the share image is 1200 × 630 with the logo in the middle, not stretched', async () => {
    const png = await shareImagePng();
    const meta = await sharp(png).metadata();
    expect([meta.width, meta.height, meta.format]).toEqual([SHARE_IMAGE.width, SHARE_IMAGE.height, 'png']);
    expect([SHARE_IMAGE.width, SHARE_IMAGE.height]).toEqual([1200, 630]);
    const h = SHARE_IMAGE.logoHeight;
    const w = Math.round((h * LOGO.width) / LOGO.height);
    const left = Math.round((1200 - w) / 2);
    const top = Math.round((630 - h) / 2);
    // Compare the opaque middle of the logo (away from its clear corners).
    const box = { left: left + Math.round(w * 0.3), top: top + Math.round(h * 0.3), width: Math.round(w * 0.4), height: Math.round(h * 0.4) };
    const got = await sharp(png).extract(box).ensureAlpha().raw().toBuffer();
    const want = await sharp(await sharp(`${root}${LOGO.file}`).resize(w, h, { fit: 'fill' }).png().toBuffer())
      .extract({ left: box.left - left, top: box.top - top, width: box.width, height: box.height }).ensureAlpha().raw().toBuffer();
    expect(differs(got, want)).toBeLessThan(0.02);
  });
});

describe('no redesigned mark is left in the source', () => {
  const src = `${root}src`;
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? (['content', 'images', 'assets'].includes(e.name) ? [] : walk(`${dir}/${e.name}`)) : [`${dir}/${e.name}`]);
  it('no file mentions the old mark, its routes or its switches', () => {
    for (const f of walk(src)) {
      const text = readFileSync(f, 'utf8');
      expect(text, f).not.toMatch(/markSvg|FraMark|fra-mark|favicon\.svg|BRAND_LOGO|BRAND_PALETTE|FRA_LETTERS/);
    }
  });
});

describe.skipIf(!built)('dist/: the registered logo in use', () => {
  const LOGO_IMG = /<img[^>]*src="[^"]*\/_astro\/FRAlogo\.[^"]+\.png"[^>]*>/;
  for (const locale of ['zh-tw', 'ja', 'en']) {
    const html = built ? page(`/${locale}/index.html`) : '';
    const header = html.slice(html.indexOf('<header class="site-header"'), html.indexOf('</header>'));
    const brand = header.slice(header.indexOf('<a class="brand"'), header.indexOf('</a>') + 4);
    const footer = html.slice(html.indexOf('<footer class="site-footer"'), html.indexOf('</footer>'));

    it(`${locale}: the header shows the logo, and the link is named by the text beside it`, () => {
      const img = brand.match(LOGO_IMG)?.[0] ?? '';
      expect(img).toContain('alt=""'); // the text beside it names the link
      const name = brand.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      // English pages show the English name beside the logo.
      expect(name).toBe(locale === 'en' ? 'Formosa Republican Association' : '福和會 FRA Taiwan');
    });
    it(`${locale}: the footer shows the logo on a light plate`, () => {
      expect(footer).toMatch(/<span class="logo-plate">\s*<img[^>]*FRAlogo/);
    });
    it(`${locale}: every logo image keeps the logo's proportions`, () => {
      const imgs = [...html.matchAll(/<img[^>]*FRAlogo[^>]*>/g)].map((m) => m[0]);
      expect(imgs.length).toBeGreaterThanOrEqual(2);
      for (const img of imgs) {
        const w = +img.match(/ width="(\d+)"/)![1];
        const h = +img.match(/ height="(\d+)"/)![1];
        expect(h / w, img).toBeCloseTo(LOGO.height / LOGO.width, 1);
      }
    });
    it(`${locale}: the icons and the share image are the logo files`, () => {
      expect(html).toMatch(/<link rel="icon" type="image\/png" href="[^"]*\/favicon\.png"/);
      expect(html).toMatch(/<link rel="apple-touch-icon" href="[^"]*\/apple-touch-icon\.png"/);
      expect(html).toMatch(/<meta property="og:image" content="https:\/\/[^"]*\/og-image\.png"/);
      expect(html).not.toMatch(/image\/svg\+xml|fra-mark/);
    });
  }
  it('the icon files are in dist/, and the old mark files are not', async () => {
    for (const [file, size] of [['favicon.png', [96, 96]], ['apple-touch-icon.png', [180, 180]], ['og-image.png', [1200, 630]]] as const) {
      const meta = await sharp(`${dist}/${file}`).metadata();
      expect([meta.width, meta.height], file).toEqual(size);
    }
    for (const file of ['favicon.svg', 'fra-mark.svg', 'fra-mark-dark.svg']) expect(existsSync(`${dist}/${file}`), file).toBe(false);
  });
  it('an event page keeps its own photo as the share image', () => {
    const dir = readdirSync(`${dist}/zh-tw/events`)[0];
    const html = page(`/zh-tw/events/${dir}/index.html`);
    const og = html.match(/<meta property="og:image" content="([^"]+)"/g) ?? [];
    expect(og).toHaveLength(1);
    expect(og[0]).not.toContain('og-image.png');
  });
  it('the roster ring shows the logo at its centre, on a light plate', () => {
    const html = page('/zh-tw/about/roster/index.html');
    expect(html).toMatch(/<span class="logo-plate rt-logo">\s*<img[^>]*FRAlogo/);
  });
});
