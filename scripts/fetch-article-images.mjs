// scripts/fetch-article-images.mjs
//
// Copies the two Wikimedia pictures the statement pages use into src/images/.
//
// Run: `node scripts/fetch-article-images.mjs`
//
// Why a script: the other 1,088 files in src/images/ come from the legacy site
// through scripts/prepare-images.mjs, which reads
// docs/legacy-asset-inventory.tsv. These two never lived on the legacy server —
// the old pages hot-linked Wikimedia — so that inventory does not know them and
// prepare-images.mjs can never reproduce them. This script is their provenance:
// it records the Commons file, the licence, and the size rule used.
//
// Both are free to copy (checked through the Commons API on 2026-09-21):
//
//   Deng Xiaoping and Jimmy Carter during the Sino-American signing ceremony.
//     U.S. National Archives and Records Administration, public domain.
//     The legacy page links a 220 px thumbnail of the .tif that Wikimedia no
//     longer serves, which is why the old page shows a broken image. This
//     fetches the original .tif and converts it.
//
//   Christ and the Pharisees, from Das Plenarium
//     The Metropolitan Museum of Art, CC0 public domain dedication.
//
// The output rule is prepare-images.mjs's rule, so these two look like every
// other picture on the site: longest edge 1600 px, JPEG quality 80.
import { mkdir, writeFile, access } from 'node:fs/promises';
import sharp from 'sharp';

const OUT = 'src/images';
const MAX_EDGE = 1600;
const QUALITY = 80;

// Wikimedia asks every script to identify itself and refuses a default agent.
const USER_AGENT = 'fratwn-migration/1.0 (https://github.com/ETBlue/fratwn)';

/**
 * The two files, keyed by the name they get in src/images/.
 *
 * `commons` is the Commons file page, which is where the licence statement
 * lives; `url` is the original file, never a thumbnail.
 */
export const THIRD_PARTY_IMAGES = [
  {
    out: 'DengXiaopingCarter_NARA_183300.jpg',
    commons:
      'https://commons.wikimedia.org/wiki/File:Deng_Xiaoping_and_Jimmy_Carter_during_the_Sino-American_signing_ceremony._-_NARA_-_183300.tif',
    url: 'https://upload.wikimedia.org/wikipedia/commons/3/3f/Deng_Xiaoping_and_Jimmy_Carter_during_the_Sino-American_signing_ceremony._-_NARA_-_183300.tif',
  },
  {
    out: 'ChristAndThePharisees_MET_DP849957.jpg',
    commons:
      'https://commons.wikimedia.org/wiki/File:Christ_and_the_Pharisees,_from_Das_Plenarium_MET_DP849957.jpg',
    url: 'https://upload.wikimedia.org/wikipedia/commons/8/82/Christ_and_the_Pharisees%2C_from_Das_Plenarium_MET_DP849957.jpg',
  },
];

const exists = (p) => access(p).then(() => true, () => false);

export async function fetchArticleImages({ force = false } = {}) {
  await mkdir(OUT, { recursive: true });
  for (const image of THIRD_PARTY_IMAGES) {
    const path = `${OUT}/${image.out}`;
    if (!force && (await exists(path))) {
      console.log(`skip    ${image.out} (already here)`);
      continue;
    }
    const res = await fetch(image.url, { headers: { 'User-Agent': USER_AGENT } });
    if (!res.ok) throw new Error(`${image.url}: HTTP ${res.status}`);
    const source = Buffer.from(await res.arrayBuffer());
    const jpeg = await sharp(source)
      .rotate()
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: QUALITY, mozjpeg: true })
      .toBuffer();
    await writeFile(path, jpeg);
    const { width, height } = await sharp(jpeg).metadata();
    console.log(`wrote   ${image.out} ${width}x${height} ${jpeg.length} bytes`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await fetchArticleImages({ force: process.argv.includes('--force') });
}
