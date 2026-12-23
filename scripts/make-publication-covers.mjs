// scripts/make-publication-covers.mjs
// Makes a cover picture and reads the page count of each PDF in
// src/assets/publications/.
//
//   reads   src/assets/publications/*.pdf
//   writes  src/assets/publication-covers/<name>.jpg   (the first page, 480 px wide)
//           src/lib/publication-meta.json              (pages and bytes of each PDF)
//
// Run it by hand when a PDF is added or replaced: `npm run publications:covers`.
// It needs `pdftoppm` and `pdfinfo` (poppler). The results are in the repo, so
// `npm run build` does not need poppler. tests/publications.test.ts fails when
// a PDF has no cover or its size no longer matches the JSON.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const pdfDir = join(root, 'src/assets/publications');
const outDir = join(root, 'src/assets/publication-covers');
mkdirSync(outDir, { recursive: true });

const meta = {};
// Only the PDFs the 出版品 page lists.
const listed = new Set([...readFileSync(join(root, 'src/lib/publications.ts'), 'utf8').matchAll(/file: '([^']+\.pdf)'/g)].map((m) => m[1]));
for (const file of readdirSync(pdfDir).filter((f) => listed.has(f)).sort()) {
  const pdf = join(pdfDir, file);
  const name = file.replace(/\.pdf$/, '');
  const info = execFileSync('pdfinfo', [pdf], { encoding: 'utf8' });
  const pages = Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);
  if (!pages) throw new Error(`${file}: pdfinfo gave no page count`);
  // -singlefile writes <prefix>.jpg with no page number.
  execFileSync('pdftoppm', ['-f', '1', '-l', '1', '-scale-to-x', '480', '-scale-to-y', '-1', '-jpeg', '-jpegopt', 'quality=82', '-singlefile', pdf, join(outDir, `${name}.tmp`)]);
  renameSync(join(outDir, `${name}.tmp.jpg`), join(outDir, `${name}.jpg`));
  meta[file] = { pages, bytes: statSync(pdf).size };
}
writeFileSync(join(root, 'src/lib/publication-meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
console.log(`${Object.keys(meta).length} covers in src/assets/publication-covers/`);
