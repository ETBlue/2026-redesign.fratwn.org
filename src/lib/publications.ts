// src/lib/publications.ts
// The 出版品 shown on the About page: the organisation's charter, its magazine
// issues, and the booklet published for each of its forums.
//
// On the legacy About page these are not a list at all — they are a row of
// buttons in the header, under the slogan, and they appear on that page only.
// The extract the new About page was migrated from had every href stripped, so
// the list arrived as sixteen dead labels and was dropped; this restores it.
//
// Sixteen hand-kept entries, deliberately not a content collection: there is no
// per-locale prose to fall back to — the legacy EN and JP About pages show no
// publications at all, and the documents are Chinese — no schema worth writing
// for two string fields, and nothing to re-extract, since the legacy snapshot is
// frozen. tests/publications.test.ts diffs this list against legacy/About.html
// so a hand edit that mistypes a filename fails rather than 404s.

/**
 * Every PDF in src/assets/publications/, as a built URL.
 *
 * `?url` keeps the 76 MB out of the JavaScript: Vite copies each file to the
 * output and hands back its path. `eager` is safe for the same reason — the
 * value is a string, not the file.
 *
 * Why src/assets/ and not public/: a file in public/ is served at the domain
 * root with no prefix, and this site is served from a subdirectory
 * (`base` in astro.config.mjs). A public/ PDF would 404 on the deployed site.
 * An asset imported from src/ gets the base prefix.
 *
 * scripts/fetch-publications.mjs fills the directory.
 */
const files = import.meta.glob<string>('../assets/publications/*.pdf', {
  eager: true,
  query: '?url',
  import: 'default',
});

export interface Publication {
  /** Filename under src/assets/publications/. */
  file: string;
  /** The button's label on the legacy page. Chinese in every locale. */
  title: string;
}

/**
 * In the legacy desktop tree's order, which is chronological.
 *
 * Taken from `#PC`, not `#mobile`. The old site kept the two trees in sync by
 * hand and they drifted — the mobile tree stops at 2021 with ten entries, and
 * two of those ten disagree with the desktop tree outright:
 *
 * - mobile links `FRAregulation2020.pdf`, which **403s** on the live site; the
 *   desktop tree's `FRAregulation2024.pdf` is a newer charter and returns 200.
 *   That is what closes the `FRAregulation2020.pdf` open question — the file is
 *   not lost, it is superseded.
 * - mobile links `20210425manual.pdf` where desktop links `20210425.pdf`. Both
 *   resolve; desktop's is the one kept, for consistency with the rest.
 *
 * All sixteen were checked against the live site and return 200.
 */
export const PUBLICATIONS: Publication[] = [
  { file: 'FRAregulation2024.pdf', title: '福和會章程' },
  { file: 'EnterpSpirit.pdf', title: '企業精神治國' },
  { file: '20190317.pdf', title: '2019財經座談' },
  { file: 'P_OctoberE.pdf', title: '會刊創刊號' },
  { file: '20191214manual.pdf', title: '2019國際論壇' },
  { file: '20201003F.pdf', title: '2020健保論壇' },
  { file: 'M_special2020.pdf', title: '2020年10月號' },
  { file: 'MAG2020Nov.pdf', title: '2020年11月號' },
  { file: '20201219.pdf', title: '2020年會特刊' },
  { file: '20210425.pdf', title: '2021健保論壇' },
  { file: '20221022.pdf', title: '2022勞動力論壇' },
  { file: '20230408.pdf', title: '2023勞動力論壇' },
  { file: '20230701.pdf', title: '2023國安論壇' },
  { file: '20231028.pdf', title: '全民國防論壇' },
  { file: '20240413.pdf', title: '台灣關係法45周年' },
  { file: '20240907.pdf', title: '2024能源零碳論壇' },
];

/**
 * Where a publication actually lives: in this repository, served by this site.
 *
 * It used to be `${LEGACY_ORIGIN}/images/${file}` (decision 17). Decision 18
 * reverses that — the old origin is shut down at launch, so every one of those
 * links would die. The files are copied in and this returns the built URL,
 * base prefix included.
 *
 * A missing file throws at build time rather than 404ing in production, the
 * same contract loadImage() gives event photos.
 */
export const publicationUrl = (file: string): string => {
  const url = files[`../assets/publications/${file}`];
  if (!url) {
    throw new Error(
      `Publication "${file}" is listed in PUBLICATIONS but is not present in ` +
        `src/assets/publications/. Run \`npm run publications\`, or correct the ` +
        `filename in src/lib/publications.ts.`,
    );
  }
  return url;
};
