// docs/concepts/tools/images.mjs
// Copies photos from src/images/ into a concept, resized to one width, as WebP.
//   node docs/concepts/tools/images.mjs <concept> <width> <file> [<file> …]
// Writes docs/concepts/<concept>/images/<name>-<width>.webp at quality 76.
// A photo narrower than <width> keeps its own size: it is never enlarged.
import { mkdir } from 'node:fs/promises';
import { join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const [concept, w, ...files] = process.argv.slice(2);
const width = Number(w);
if (!concept || !Number.isInteger(width) || width <= 0 || !files.length) {
  console.error('usage: node docs/concepts/tools/images.mjs <concept> <width> <file> [<file> …]');
  process.exit(2);
}
const SRC = fileURLToPath(new URL('../../../src/images/', import.meta.url));
const out = fileURLToPath(new URL(`../${concept}/images/`, import.meta.url));
await mkdir(out, { recursive: true });

for (const file of files) {
  const target = join(out, `${parse(file).name}-${width}.webp`);
  const info = await sharp(join(SRC, file))
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 76 })
    .toFile(target);
  console.log(`${file} → images/${parse(target).base} (${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB)`);
}
