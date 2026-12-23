// The built site on a phone: no page is wider than the screen, and the year
// links of the timeline land on their year. The check runs in headless
// Chrome with phone emulation (scripts/check-phone-width.mjs), because only
// a browser in phone mode sizes its layout window to the widest thing on a
// page. Needs `npm run build` first. Skipped where Chrome is not installed.
import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const script = fileURLToPath(new URL('../scripts/check-phone-width.mjs', import.meta.url));
const built = existsSync(fileURLToPath(new URL('../dist/zh-tw/about/index.html', import.meta.url)));

describe.skipIf(!built || !existsSync(CHROME))('on a phone (390 px, Chrome phone mode)', () => {
  it('no page of the sample is wider than the screen, and every year link lands on its year', () => {
    const run = spawnSync(process.execPath, [script], { encoding: 'utf8', timeout: 150_000 });
    const report = JSON.parse(run.stdout.trim().split('\n').pop() || '{"faults":["no report"]}');
    expect(report.faults).toEqual([]);
    expect(report.pages).toBe(45);
    // The submenu links of the 24 pages that have tabs (關於本會: 4 pages of 4 links; 保守價值: 4 pages of 4), in three locales: all whole on the screen.
    expect(report.tabs).toBe(96);
    expect(report.widest).toBe(390);
    // 大事紀: 9 years; 保守觀點: 4 groups. 3 locales, folded and unfolded.
    expect(report.jumps).toBe(78);
    expect(run.status).toBe(0);
  }, 160_000);
});
