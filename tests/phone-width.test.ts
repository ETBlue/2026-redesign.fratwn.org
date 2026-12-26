// The built site on a phone: no page is wider than the screen, and the year
// links of the timeline land on their year. The check runs in headless
// Chrome with phone emulation (scripts/check-phone-width.mjs), because only
// a browser in phone mode sizes its layout window to the widest thing on a
// page. Needs `npm run build` first. Skipped where Chrome is not installed.
import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const script = fileURLToPath(new URL('../scripts/check-phone-width.mjs', import.meta.url));
const built = existsSync(fileURLToPath(new URL('../dist/zh-tw/about/index.html', import.meta.url)));

// Not spawnSync: a blocked test worker cannot answer vitest for the length of the run.
const runScript = (env: Record<string, string> = {}) => new Promise<{ stdout: string; status: number | null }>((done) => {
  const child = spawn(process.execPath, [script], { timeout: 150_000, env: { ...process.env, ...env } });
  let stdout = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.on('close', (status) => done({ stdout, status }));
});

describe.skipIf(!built || !existsSync(CHROME))('on a phone (390 px, Chrome phone mode)', () => {
  it('no page of the sample is wider than the screen, and every year link lands on its year', async () => {
    const run = await runScript();
    const report = JSON.parse(run.stdout.trim().split('\n').pop() || '{"faults":["no report"]}');
    expect(report.faults).toEqual([]);
    expect(report.pages).toBe(48);
    // The submenu links of the 27 pages that have tabs (關於本會: 4 pages of 4 links; 保守價值: 5 pages of 4, with a year of 十分鐘知天下), in three locales: all whole on the screen.
    expect(report.tabs).toBe(108);
    // Every row of years in the sample is one line, no year lies over the one before, and the active year is whole on the screen.
    expect(report.years).toBe(171);
    expect(report.widest).toBe(390);
    // 大事紀: 9 years, 3 locales. 保守觀點: 4 groups, 3 locales, folded and unfolded.
    expect(report.jumps).toBe(51);
    expect(run.status).toBe(0);
  }, 160_000);

  // Without its CSS a page is plain HTML, and plain HTML passes most of the
  // checks above. So the script must fail when a file of a page does not load.
  it('fails when the stylesheets of the pages do not load', async () => {
    const run = await runScript({ CHECK_BREAK: '.css' });
    const report = JSON.parse(run.stdout.trim().split('\n').pop() || '{"faults":[]}');
    expect(report.faults.some((f: string) => /: 404 \S+\.css$/.test(f))).toBe(true);
    expect(report.faults.some((f: string) => f.endsWith(': no stylesheet loaded'))).toBe(true);
    expect(run.status).toBe(1);
  }, 160_000);
});
