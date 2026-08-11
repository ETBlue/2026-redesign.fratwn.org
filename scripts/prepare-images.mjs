// scripts/prepare-images.mjs
import { readFile, mkdir, access } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const SRC = 'https://www.fratwn.org/images';
const OUT = 'src/images';
const MAX_EDGE = 1600;
const QUALITY = 80;
const CONCURRENCY = 6;

// Optional `--limit N`: process only the first N in-scope entries. Useful for
// a dry run against the live inventory without a temporary source-file edit.
const limitArg = process.argv.find((a) => a.startsWith('--limit'));
const LIMIT = limitArg ? Number(limitArg.split('=')[1] ?? process.argv[process.argv.indexOf(limitArg) + 1]) : undefined;

const inventory = await readFile('docs/legacy-asset-inventory.tsv', 'utf8');
let files = inventory
  .split('\n')
  .map((l) => l.split('\t'))
  .filter(([name, , status]) => status === '200' && /\.(jpe?g|png)$/i.test(name ?? ''))
  .map(([name]) => name);

if (LIMIT) files = files.slice(0, LIMIT);

await mkdir(OUT, { recursive: true });

let done = 0, skipped = 0, failed = [];

async function one(name) {
  const out = join(OUT, name);
  // Resumable: an existing derivative is never refetched, so a partial run continues.
  try { await access(out); skipped++; return; } catch {}

  const res = await fetch(`${SRC}/${name}`);
  if (!res.ok) { failed.push([name, res.status]); return; }

  const buf = Buffer.from(await res.arrayBuffer());
  await sharp(buf)
    .rotate()                                   // honour EXIF orientation before resizing
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: QUALITY, mozjpeg: true })
    .toFile(out);
  done++;
}

const queue = [...files];
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) {
      const name = queue.shift();
      try { await one(name); } catch (e) { failed.push([name, String(e)]); }
    }
  }),
);

console.log(`converted ${done}, skipped ${skipped}, failed ${failed.length}`);
for (const [name, why] of failed) console.log(`  FAIL ${name} ${why}`);
