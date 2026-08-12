// scripts/prepare-images.mjs
import { readFile, mkdir, access, rename, unlink, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { ARCHIVE_BASE } from '../src/lib/site-config.mjs';

const OUT = 'src/images';
const MAX_EDGE = 1600;
const QUALITY = 80;
const CONCURRENCY = 6;

// Which inventory file to read. Overridable so a test run can point at a
// throwaway copy instead of the tracked docs/legacy-asset-inventory.tsv.
const INVENTORY_PATH = process.env.IMAGES_INVENTORY ?? 'docs/legacy-asset-inventory.tsv';

// Optional `--limit N`: process only the first N in-scope entries. Useful for
// a dry run against the live inventory without a temporary source-file edit.
// `--limit 0` means "process zero" -- checked with Number.isFinite so it's
// distinguishable from "no --limit given" (undefined), unlike a truthiness
// check (`if (LIMIT)`) which would treat 0 the same as "not set".
function parseLimit(argv) {
  const idx = argv.findIndex((a) => a === '--limit' || a.startsWith('--limit='));
  if (idx === -1) return undefined;
  const arg = argv[idx];
  const raw = arg.includes('=') ? arg.split('=')[1] : argv[idx + 1];
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) {
    throw new Error(`--limit expects a non-negative number, got ${JSON.stringify(raw)}`);
  }
  return n;
}

const LIMIT = parseLimit(process.argv);

const inventory = await readFile(INVENTORY_PATH, 'utf8');
let files = inventory
  .split('\n')
  .map((l) => l.split('\t'))
  .filter(([name, , status]) => status === '200' && /\.(jpe?g|png)$/i.test(name ?? ''))
  .map(([name]) => name);

// The inventory has a handful of duplicate filenames. Without deduping,
// concurrent workers could race to write the same output path, and the
// printed skip/converted counts wouldn't match the number of files on disk.
files = [...new Set(files)];

if (Number.isFinite(LIMIT)) files = files.slice(0, LIMIT);

await mkdir(OUT, { recursive: true });

// Startup sweep: remove any stale `*.tmp-*` files left behind by a previous
// run that crashed or was killed mid-write. These are never valid outputs
// (see the temp-then-rename below) and would otherwise linger forever.
for (const entry of await readdir(OUT)) {
  if (entry.includes('.tmp-')) await unlink(join(OUT, entry)).catch(() => {});
}

let done = 0, skipped = 0, failed = [];
let counter = 0;

async function one(name) {
  const out = join(OUT, name);
  // Resumable: an existing derivative is never refetched, so a partial run continues.
  try { await access(out); skipped++; return; } catch {}

  const res = await fetch(`${ARCHIVE_BASE}/${name}`);
  if (!res.ok) { failed.push([name, res.status]); return; }

  const buf = Buffer.from(await res.arrayBuffer());
  const tmp = `${out}.tmp-${process.pid}-${counter++}`;
  try {
    await sharp(buf)
      .rotate()                                   // honour EXIF orientation before resizing
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: QUALITY, mozjpeg: true })
      .toFile(tmp);
    // rename() is atomic within a filesystem: a run interrupted here leaves
    // either no file at `out` (crash before rename) or a complete one
    // (crash after), never a truncated/corrupt one that a later run's
    // existence check would then skip forever.
    await rename(tmp, out);
  } catch (e) {
    await unlink(tmp).catch(() => {});
    throw e;
  }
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
