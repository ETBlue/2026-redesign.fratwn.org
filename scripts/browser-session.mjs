// scripts/browser-session.mjs
// The part that the browser checks share (check-controls.mjs and
// check-phone-width.mjs): a small server for dist/, a headless Chrome, the
// DevTools connection, and a watch on what every opened page loads.
//
// A page that did not load fully is a fault. Without its CSS a page is plain
// HTML, and plain HTML passes most layout checks: nothing lies over anything
// and no part is wider than the screen. So the checks say nothing about a
// page unless its files arrived.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat, mkdtemp, rm } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { tmpdir } from 'node:os';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2' };
// The most load faults that a report lists one by one. The rest are counted.
const LISTED = 5;

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Watches the requests of the opened pages, from the events of the DevTools
 * `Network` domain. `origin` is the address of the local server, and
 * `mainFrame` is the id of the page's own frame.
 *
 * For each page, `finish()` gives these faults:
 * - the page itself did not answer 200;
 * - a request to the local server answered 400 or higher, failed, or did not
 *   end;
 * - no stylesheet of the page loaded with 200.
 *
 * A request to another origin is counted and never a fault.
 *
 * One page can load two documents: `about/#y2020` loads `about/` and moves to
 * `about/timeline/` at once. The browser drops the open requests of the
 * document that it leaves. For such a request it sends a "cancelled" event or
 * no event at all. So a request of a document that was left is no fault when
 * it was cancelled or has no end. An answer of 400 or higher is still a fault.
 */
export function watchLoads(origin, mainFrame) {
  let page = null;
  let requests = new Map();
  let documents = [];
  let sameDocument = false;
  const totals = { requests: 0, otherOrigins: new Set() };
  const local = (url) => url.startsWith(`${origin}/`);
  const short = (url) => url.slice(origin.length);
  // True for a request of a document that the page's own frame has left.
  const left = (r) => documents.slice(0, -1).some((d) => d.loader === r.loader);

  return {
    totals,
    /** A new page is about to open. */
    start(path) { page = path; requests = new Map(); documents = []; sameDocument = false; },
    /** The address changed only in its `#` part: the browser keeps the document and asks for nothing. */
    keepsDocument() { sameDocument = true; },
    event(method, p) {
      if (page === null) return;
      if (method === 'Network.requestWillBeSent') {
        if (!/^https?:/.test(p.request.url)) return; // `data:` and `blob:` addresses are not requests to a server
        const request = { url: p.request.url, type: p.type, loader: p.loaderId, status: 0, done: false, error: '', canceled: false };
        requests.set(p.requestId, request);
        if (p.type === 'Document' && p.frameId === mainFrame) documents.push(request);
        return;
      }
      const request = requests.get(p.requestId);
      if (!request) return;
      if (method === 'Network.responseReceived') request.status = p.response.status;
      else if (method === 'Network.loadingFinished') request.done = true;
      else if (method === 'Network.loadingFailed') { request.done = true; request.error = p.errorText || 'failed'; request.canceled = !!p.canceled; }
    },
    /** How many requests to the local server have not ended. */
    pending() { return [...requests.values()].filter((r) => local(r.url) && !r.done && !left(r)).length; },
    /** The faults of the page that is open now. Call it when the page's requests have ended. */
    finish() {
      if (page === null) return [];
      const faults = [];
      // The document on the screen: the last one the page's own frame asked for.
      const shown = documents.at(-1);
      if (!sameDocument) {
        if (!shown) faults.push(`${page}: the browser asked for no page`);
        else if (shown.status !== 200) faults.push(`${page}: the page itself answered ${shown.status || shown.error || 'nothing'}`);
      }
      let styled = false;
      for (const r of requests.values()) {
        if (!local(r.url)) { totals.otherOrigins.add(new URL(r.url).origin); continue; }
        totals.requests++;
        if (r === shown) continue;
        if (r.status >= 400) faults.push(`${page}: ${r.status} ${short(r.url)}`);
        else if (r.error && !(r.canceled && left(r))) faults.push(`${page}: ${r.canceled ? 'cancelled' : r.error} ${short(r.url)}`);
        else if (!r.done && !left(r)) faults.push(`${page}: no end of ${short(r.url)}`);
        else if (r.type === 'Stylesheet' && r.status === 200 && r.loader === shown?.loader) styled = true;
      }
      if (!sameDocument && shown?.status === 200 && !styled) faults.push(`${page}: no stylesheet loaded`);
      page = null;
      return faults;
    },
  };
}

/** The first few faults, and one line with the count of the rest. */
export function firstFew(faults, most = LISTED) {
  return faults.length <= most ? faults : [...faults.slice(0, most), `and ${faults.length - most} more load faults`];
}

/**
 * Serves `dist` under `base` on `servePort`, starts headless Chrome on
 * `cdpPort`, and connects to it.
 *
 * `open(path)` opens a page and waits for it. `close()` stops everything and
 * gives `{ faults, requests, otherOrigins }`: the load faults of all opened
 * pages (the first few, then a count), the number of requests to the local
 * server, and the other origins that a page asked. Chrome cannot reach
 * another origin here, so a check never depends on the network.
 *
 * CHECK_BREAK is for the tests only. With `CHECK_BREAK=.css` the server
 * answers 404 for every file with that ending, and the check must fail.
 */
export async function startBrowser({ dist, base, servePort, cdpPort, name }) {
  const broken = process.env.CHECK_BREAK || '';
  const server = createServer(async (req, res) => {
    try {
      const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (path.includes('..') || !path.startsWith(`${base}/`)) throw new Error('bad path');
      if (broken && path.endsWith(broken)) throw new Error('broken on purpose');
      let file = join(dist, path.slice(base.length));
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      res.end(await readFile(file));
    } catch { res.writeHead(404); res.end('not found'); }
  });
  await new Promise((ok) => server.listen(servePort, '127.0.0.1', ok));
  const origin = `http://127.0.0.1:${servePort}`;

  const profile = await mkdtemp(join(tmpdir(), `${name}-`));
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${profile}`, '--hide-scrollbars',
    // No name of another host resolves: a request to another origin fails at once, with or without a network.
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  let ws;
  const stop = async () => {
    ws?.close();
    chrome.kill();
    server.close();
    await sleep(300);
    await rm(profile, { recursive: true, force: true }).catch(() => {});
  };

  try {
    let wsUrl;
    for (let i = 0; i < 50 && !wsUrl; i++) {
      await sleep(200);
      try { wsUrl = (await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch { /* not up yet */ }
    }
    if (!wsUrl) throw new Error('Chrome did not start');
    ws = new WebSocket(wsUrl);
    await new Promise((ok) => ws.addEventListener('open', ok, { once: true }));
    let id = 0;
    const waiting = new Map();
    let loadFired = false;
    let loads = null;
    ws.addEventListener('message', (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
      else if (msg.method === 'Page.loadEventFired') loadFired = true;
      else if (msg.method?.startsWith('Network.')) loads?.event(msg.method, msg.params);
    });
    const send = (method, params = {}) => new Promise((ok, fail) => {
      const n = ++id;
      waiting.set(n, (m) => (m.error ? fail(new Error(`${method}: ${m.error.message}`)) : ok(m.result)));
      ws.send(JSON.stringify({ id: n, method, params }));
    });
    const value = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
    await send('Page.enable');
    await send('Network.enable');
    // Every page asks the server for its files again, so every page is judged by its own answers.
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    loads = watchLoads(origin, (await send('Page.getFrameTree')).frameTree.frame.id);

    const faults = [];
    // Waits until the open page has no request in flight (5 s at most), then takes its faults.
    const leave = async () => {
      for (let i = 0; i < 100 && loads.pending() > 0; i++) await sleep(50);
      faults.push(...loads.finish());
    };
    const open = async (path) => {
      await leave();
      loadFired = false;
      loads.start(path);
      const moved = await send('Page.navigate', { url: `${origin}${base}${path}` });
      if (moved.loaderId) for (let i = 0; i < 150 && !loadFired; i++) await sleep(100);
      else loads.keepsDocument(); // no new document, so no load event to wait for
      await sleep(250);
    };
    const close = async () => {
      await leave().catch((error) => faults.push(String(error)));
      await stop();
      return { faults: firstFew(faults), requests: loads.totals.requests, otherOrigins: [...loads.totals.otherOrigins] };
    };
    return { send, value, open, close };
  } catch (error) {
    await stop();
    throw error;
  }
}
