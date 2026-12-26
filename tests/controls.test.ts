// The built site in a browser: the controls that open the rest of a group can
// be clicked with a mouse at 1440 px, nothing lies over the open main menu on
// a phone, and an old `about/#y2020` address goes to that year of 大事紀
// (scripts/check-controls.mjs). Needs `npm run build` first. Skipped where
// Chrome is not installed.
import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const script = fileURLToPath(new URL('../scripts/check-controls.mjs', import.meta.url));
const built = existsSync(fileURLToPath(new URL('../dist/zh-tw/about/index.html', import.meta.url)));

// Not spawnSync: a blocked test worker cannot answer vitest for the length of the run.
const runScript = (env: Record<string, string> = {}) => new Promise<{ stdout: string; status: number | null }>((done) => {
  const child = spawn(process.execPath, [script], { timeout: 150_000, env: { ...process.env, ...env } });
  let stdout = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.on('close', (status) => done({ stdout, status }));
});

describe.skipIf(!built || !existsSync(CHROME))('controls in a browser', () => {
  it('every control that opens a group opens it on a click; the open menu is on top; old year addresses still work', async () => {
    const run = await runScript();
    const report = JSON.parse(run.stdout.trim().split('\n').pop() || '{"faults":["no report"]}');
    expect(report.faults).toEqual([]);
    // 保守觀點: one control per group that has more than 12 items.
    expect(report.controls).toBeGreaterThan(5);
    expect(report.menus).toBe(9);
    expect(report.redirects).toBe(3);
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
