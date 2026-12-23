// scripts/make-area-globes.mjs
// Makes the four area globes of 十分鐘知天下 from the organisation's own
// pictures on the old site, and a second set with the land in the site's teal.
//   node scripts/make-area-globes.mjs <folder with the source pictures>
// Sources (https://www.fratwn.org/images/<name>):
//   IndoAsia.png, EuroRussia.png   the globe alone, on a transparent ground
//   America.jpg, AsiaAfrica.jpg    a banner: large text, then the globe at the
//                                  right, on white. The globe is cut out as a
//                                  circle that touches the banner's top,
//                                  bottom and right edge of the picture.
// Output: src/images/areas/<area>.png and <area>-teal.png, 384 px square.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = process.argv[2];
if (!SRC) { console.error('Give the folder with the source pictures.'); process.exit(1); }
const OUT = fileURLToPath(new URL('../src/images/areas/', import.meta.url));
const SIZE = 384;
/** The hue of --table (#007b78), in degrees. */
const TEAL_HUE = 178.5;

const SOURCES = [
  { name: 'indo-pacific', file: 'IndoAsia.png' },
  { name: 'europe-russia', file: 'EuroRussia.png' },
  { name: 'americas', file: 'America.jpg', banner: true },
  { name: 'asia-africa', file: 'AsiaAfrica.jpg', banner: true },
];

/** The globe of a banner: a square at the right end, as high as the banner. */
async function cutBanner(file) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  // The globe's right edge: the last column that is not white.
  let right = 0;
  for (let y = 0; y < height; y++) for (let x = Math.round(width * 0.6); x < width; x++) {
    const i = (y * width + x) * channels;
    if (Math.min(data[i], data[i + 1], data[i + 2]) < 244) right = Math.max(right, x);
  }
  const left = right + 1 - height;
  const square = await sharp(file).extract({ left, top: 0, width: Math.min(height, width - left), height })
    .resize(SIZE * 2, SIZE * 2, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
  // A round mask with a soft edge of one pixel, a little inside the globe's edge.
  const n = SIZE * 2, r = n / 2 - 2.5;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2);
    square[(y * n + x) * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, r - d + 0.5)));
  }
  return sharp(square, { raw: { width: n, height: n, channels: 4 } }).resize(SIZE, SIZE).png().toBuffer();
}

/** Every pixel that has a colour gets the hue of the site's teal. Greys stay. */
async function toTeal(png) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max - min < 0.02) continue;
    const l = (max + min) / 2;
    const s = Math.min(1, ((max - min) / (1 - Math.abs(2 * l - 1))) * (l < 0.5 ? 2.1 : 1.15));
    const c = (1 - Math.abs(2 * l - 1)) * s, h = TEAL_HUE / 60, x = c * (1 - Math.abs((h % 2) - 1)), m = l - c / 2;
    // Hue 120 to 180: red 0, green c, blue x.
    data[i] = Math.round(m * 255); data[i + 1] = Math.round((c + m) * 255); data[i + 2] = Math.round((x + m) * 255);
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer();
}

await mkdir(OUT, { recursive: true });
for (const s of SOURCES) {
  const file = join(SRC, s.file);
  const globe = s.banner ? await cutBanner(file) : await sharp(file).resize(SIZE, SIZE).png().toBuffer();
  await sharp(globe).png({ compressionLevel: 9 }).toFile(join(OUT, `${s.name}.png`));
  await sharp(await toTeal(globe)).toFile(join(OUT, `${s.name}-teal.png`));
  console.log(s.name);
}
