// The watch on what a page loads (scripts/browser-session.mjs), fed with
// DevTools events by hand. No browser is needed here. The two browser checks
// use this watch: a page whose files did not arrive must be a fault.
import { describe, it, expect } from 'vitest';
import { watchLoads, firstFew } from '../scripts/browser-session.mjs';

const ORIGIN = 'http://127.0.0.1:4606';
const FRAME = 'main';

type Ask = { id: string; path: string; type: string; loader?: string; status?: number; error?: string; canceled?: boolean; open?: boolean };

/** Feeds one request to the watch: asked, answered, and ended (or failed, or left open). */
function ask(watch: ReturnType<typeof watchLoads>, { id, path, type, loader = 'L1', status, error, canceled, open }: Ask) {
  const url = path.startsWith('http') ? path : ORIGIN + path;
  watch.event('Network.requestWillBeSent', { requestId: id, loaderId: loader, frameId: FRAME, type, request: { url } });
  if (status) watch.event('Network.responseReceived', { requestId: id, response: { status } });
  if (error) watch.event('Network.loadingFailed', { requestId: id, errorText: error, canceled: !!canceled });
  else if (!open) watch.event('Network.loadingFinished', { requestId: id });
}

const page = (watch: ReturnType<typeof watchLoads>, loader = 'L1', path = '/en/about/') => {
  ask(watch, { id: loader, path, type: 'Document', loader, status: 200 });
  ask(watch, { id: `${loader}-css`, path: '/_astro/a.css', type: 'Stylesheet', loader, status: 200 });
};

describe('the watch on what a page loads', () => {
  it('a page that loads fully has no fault', () => {
    const watch = watchLoads(ORIGIN, FRAME);
    watch.start('/en/about/');
    page(watch);
    ask(watch, { id: '3', path: '/_astro/logo.png', type: 'Image', status: 200 });
    expect(watch.pending()).toBe(0);
    expect(watch.finish()).toEqual([]);
    expect(watch.totals.requests).toBe(3);
  });

  it('a page that does not answer 200 is a fault', () => {
    const watch = watchLoads(ORIGIN, FRAME);
    watch.start('/en/none/');
    ask(watch, { id: 'L1', path: '/en/none/', type: 'Document', status: 404 });
    expect(watch.finish()).toEqual(['/en/none/: the page itself answered 404']);
  });

  it('a stylesheet that answers 404 is a fault, and so is a page with no stylesheet', () => {
    const watch = watchLoads(ORIGIN, FRAME);
    watch.start('/en/about/');
    ask(watch, { id: 'L1', path: '/en/about/', type: 'Document', status: 200 });
    ask(watch, { id: '2', path: '/_astro/a.css', type: 'Stylesheet', status: 404 });
    expect(watch.finish()).toEqual(['/en/about/: 404 /_astro/a.css', '/en/about/: no stylesheet loaded']);
  });

  it('a request that fails, is cancelled, or does not end is a fault', () => {
    const watch = watchLoads(ORIGIN, FRAME);
    watch.start('/en/about/');
    page(watch);
    ask(watch, { id: '3', path: '/a.png', type: 'Image', error: 'net::ERR_CONNECTION_RESET' });
    ask(watch, { id: '4', path: '/b.png', type: 'Image', error: 'net::ERR_ABORTED', canceled: true });
    ask(watch, { id: '5', path: '/c.png', type: 'Image', status: 200, open: true });
    expect(watch.pending()).toBe(1);
    expect(watch.finish()).toEqual([
      '/en/about/: net::ERR_CONNECTION_RESET /a.png',
      '/en/about/: cancelled /b.png',
      '/en/about/: no end of /c.png',
    ]);
  });

  it('the dropped requests of a document that the page left are no fault; its 404 answers are', () => {
    const watch = watchLoads(ORIGIN, FRAME);
    watch.start('/en/about/#y2020');
    ask(watch, { id: 'L1', path: '/en/about/', type: 'Document', loader: 'L1', status: 200 });
    ask(watch, { id: '2', path: '/a.png', type: 'Image', loader: 'L1', error: 'net::ERR_ABORTED', canceled: true });
    ask(watch, { id: '3', path: '/b.svg', type: 'Other', loader: 'L1', open: true });
    page(watch, 'L2', '/en/about/timeline/');
    expect(watch.pending()).toBe(0);
    expect(watch.finish()).toEqual([]);

    watch.start('/en/about/#y2020');
    ask(watch, { id: 'L1', path: '/en/about/', type: 'Document', loader: 'L1', status: 200 });
    ask(watch, { id: '2', path: '/gone.js', type: 'Script', loader: 'L1', status: 404 });
    page(watch, 'L2', '/en/about/timeline/');
    expect(watch.finish()).toEqual(['/en/about/#y2020: 404 /gone.js']);
  });

  it('a request to another origin is counted and is never a fault', () => {
    const watch = watchLoads(ORIGIN, FRAME);
    watch.start('/en/about/');
    page(watch);
    ask(watch, { id: '3', path: 'https://example.test/a.png', type: 'Image', error: 'net::ERR_NAME_NOT_RESOLVED' });
    ask(watch, { id: '4', path: 'https://example.test/b.png', type: 'Image', open: true });
    expect(watch.pending()).toBe(0);
    expect(watch.finish()).toEqual([]);
    expect([...watch.totals.otherOrigins]).toEqual(['https://example.test']);
  });

  it('a move to a `#` place of the same document needs no new page', () => {
    const watch = watchLoads(ORIGIN, FRAME);
    watch.start('/en/about/#main');
    expect(watch.finish()).toEqual(['/en/about/#main: the browser asked for no page']);
    watch.start('/en/about/#main');
    watch.keepsDocument();
    expect(watch.finish()).toEqual([]);
  });

  it('a long list of faults is cut to the first few and a count', () => {
    const faults = Array.from({ length: 12 }, (_, i) => `fault ${i}`);
    expect(firstFew(faults)).toEqual(['fault 0', 'fault 1', 'fault 2', 'fault 3', 'fault 4', 'and 7 more load faults']);
    expect(firstFew(faults.slice(0, 5))).toHaveLength(5);
  });
});
