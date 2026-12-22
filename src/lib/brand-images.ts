// src/lib/brand-images.ts
//
// The image files made from the registered logo at build time: the browser
// icon, the phone home-screen icon, and the picture a shared link shows.
// Each one is the whole logo, only made smaller, with space around it. See
// src/lib/brand.ts.
import sharp from 'sharp';
import { resolve } from 'node:path';
import { LOGO } from './brand';

const logoPath = () => resolve(process.cwd(), LOGO.file);
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };

/**
 * A square icon. The logo is a little taller than wide, so it is centred
 * with clear space at the sides. With `plate`, the background is solid white
 * and the logo has a margin: phones do not accept a clear touch icon.
 */
export async function iconPng(size: number, o: { plate?: boolean } = {}): Promise<Buffer> {
  if (!o.plate) {
    return sharp(logoPath()).resize(size, size, { fit: 'contain', background: CLEAR }).png().toBuffer();
  }
  const inner = Math.round(size * 0.78);
  const logo = await sharp(logoPath()).resize(inner, inner, { fit: 'contain', background: CLEAR }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: WHITE } })
    .composite([{ input: logo, gravity: 'centre' }])
    .png()
    .toBuffer();
}

/** The picture for a shared link: the logo in the middle of a white card. */
export const SHARE_IMAGE = { width: 1200, height: 630, logoHeight: 400 } as const;

export async function shareImagePng(): Promise<Buffer> {
  const { width, height, logoHeight } = SHARE_IMAGE;
  const w = Math.round((logoHeight * LOGO.width) / LOGO.height);
  const logo = await sharp(logoPath()).resize(w, logoHeight, { fit: 'fill' }).png().toBuffer();
  return sharp({ create: { width, height, channels: 4, background: WHITE } })
    .composite([{ input: logo, left: Math.round((width - w) / 2), top: Math.round((height - logoHeight) / 2) }])
    .png()
    .toBuffer();
}
