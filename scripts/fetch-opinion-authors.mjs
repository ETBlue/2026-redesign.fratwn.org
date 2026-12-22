// scripts/fetch-opinion-authors.mjs
//
// Reads every link in src/content/opinions/{zh-tw,ja,en}.yaml, opens each source
// page, and writes docs/concepts/data/opinion-authors.json with one record per link:
//   { href, locales, author, role, date, status }   (+ http on an error)
//
// It keeps only these fields. It does not store any article text.
//
// Rules per host (a host gets a rule only if it has more than 5 links):
//   *.ltn.com.tw      author from the byline paragraph "◎ 林逸民",
//                     role from "（作者是…）" or "（作者為…）",
//                     date from <span class="time"> or meta datePublished.
//   vigormedia.tw     author from the description "文／余宗基 …",
//                     role from "（作者為…）", date from article:published_time.
//   taipeitimes.com   author from ".archives .name" ("By Tommy Lin 林逸民"):
//                     the TW Mandarin name if there is one, else the Latin name.
//                     role from the closing paragraph "<Latin name> is …",
//                     date from article:published_time.
//   any other host    status "manual", no request.
// If the author is not found for sure, status is "manual". The script never guesses.
//
// Usage:
//   node scripts/fetch-opinion-authors.mjs            all links
//   node scripts/fetch-opinion-authors.mjs --limit 3  only the first 3 links to fetch
//
// Safe to run again: records with status "ok" are kept and not fetched again.
// At most one request every 2 seconds.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { parseHTML } from 'linkedom';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const LOCALES = ['zh-tw', 'ja', 'en'];
const OUT = `${ROOT}docs/concepts/data/opinion-authors.json`;
const UA = 'fratwn-concepts/1.0';
const GAP_MS = 2000;

const limitAt = process.argv.indexOf('--limit');
const LIMIT = limitAt > -1 ? Number(process.argv[limitAt + 1]) : Infinity;

const HAN_NAME = /^[\p{Script=Han}·]{2,6}$/u;
const clean = (s) => (s ?? '').replace(/\s+/g, ' ').trim();

function hostOf(href) {
  return new URL(href).hostname.replace(/^www\./, '');
}

function ruleFor(host) {
  if (host === 'ltn.com.tw' || host.endsWith('.ltn.com.tw')) return 'ltn';
  if (host === 'vigormedia.tw') return 'vigormedia';
  if (host === 'taipeitimes.com') return 'taipeitimes';
  return null;
}

// "（作者是A、B）" or "（作者為A、B）" → "A、B"
function roleFromParens(text) {
  const m = text.match(/（作者(?:是|為)([^（）]{2,200})）/);
  return m ? clean(m[1]) : null;
}

// An ISO time string → the date in Taiwan time (UTC+8), as YYYY-MM-DD.
function taipeiDate(iso) {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return new Date(t + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function metaContent(document, selector) {
  return document.querySelector(selector)?.getAttribute('content') ?? null;
}

const PARSERS = {
  ltn(document) {
    let author = null;
    for (const p of document.querySelectorAll('p')) {
      const m = clean(p.textContent).match(/^◎\s*(.+)$/);
      if (m) { author = m[1]; break; }
    }
    if (author && !HAN_NAME.test(author)) author = null;
    // The meta description starts with "◎<name><article text>". Use it only to confirm.
    const desc = metaContent(document, 'meta[name="description"]') ?? '';
    if (author && !desc.replace(/\s/g, '').startsWith(`◎${author}`)) author = null;

    const role = roleFromParens(document.body?.textContent ?? '');
    let date = null;
    for (const s of document.querySelectorAll('span.time')) {
      const m = s.textContent.match(/(\d{4})\/(\d{2})\/(\d{2})/);
      if (m) { date = `${m[1]}-${m[2]}-${m[3]}`; break; }
    }
    if (!date) date = taipeiDate(metaContent(document, 'meta[itemprop="datePublished"]'));
    return { author, role, date };
  },

  vigormedia(document) {
    const desc = metaContent(document, 'meta[name="description"]')
      ?? metaContent(document, 'meta[property="og:description"]') ?? '';
    const m = desc.match(/^\s*文[／/]\s*([\p{Script=Han}·]{2,6})\s/u);
    const author = m ? m[1] : null;
    const role = roleFromParens(document.body?.textContent ?? '');
    const date = taipeiDate(metaContent(document, 'meta[property="article:published_time"]'))
      ?? taipeiDate(document.querySelector('time[datetime]')?.getAttribute('datetime'));
    return { author, role, date };
  },

  taipeitimes(document) {
    const byline = clean(document.querySelector('.archives .name')?.textContent)
      .replace(/^By\s+/i, '');
    let author = null;
    let latin = null;
    if (byline && !/[,;&]| and /i.test(byline)) {
      const han = byline.match(/[\p{Script=Han}·]{2,6}$/u);
      latin = clean(byline.replace(/[\p{Script=Han}·]+$/u, ''));
      if (han && HAN_NAME.test(han[0])) author = han[0];
      else if (/^[A-Za-z][A-Za-z.' -]{2,60}$/.test(latin)) author = latin;
    }
    let role = null;
    if (author && latin) {
      for (const p of document.querySelectorAll('.archives p')) {
        const t = clean(p.textContent);
        if (t.startsWith(`${latin} is `) || t.startsWith(`${latin} was `)) {
          role = t.slice(latin.length + 1).replace(/^(is|was)\s+/, '').replace(/\.$/, '');
          break;
        }
      }
    }
    const date = taipeiDate(metaContent(document, 'meta[property="article:published_time"]'));
    return { author, role, date };
  },
};

async function readLinks() {
  const byHref = new Map();
  for (const locale of LOCALES) {
    const doc = yaml.load(await readFile(`${ROOT}src/content/opinions/${locale}.yaml`, 'utf8'));
    for (const item of doc.items ?? []) {
      if (!item.href || !/^https?:\/\//.test(item.href)) continue;
      if (!byHref.has(item.href)) byHref.set(item.href, []);
      const locales = byHref.get(item.href);
      if (!locales.includes(locale)) locales.push(locale);
    }
  }
  return byHref;
}

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
let lastRequest = 0;

async function fetchRecord(href, rule) {
  const wait = lastRequest + GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequest = Date.now();
  let res;
  try {
    res = await fetch(href, { headers: { 'user-agent': UA }, redirect: 'follow' });
  } catch (err) {
    return { status: 'error', http: null };
  }
  if (!res.ok) return { status: 'error', http: res.status };
  const { document } = parseHTML(await res.text());
  const { author, role, date } = PARSERS[rule](document);
  return { author, role, date, status: author ? 'ok' : 'manual' };
}

async function main() {
  const links = await readLinks();
  const old = new Map();
  if (existsSync(OUT)) {
    for (const r of JSON.parse(await readFile(OUT, 'utf8'))) old.set(r.href, r);
  }

  const out = [];
  let fetched = 0;
  for (const [href, locales] of links) {
    const prev = old.get(href);
    if (prev?.status === 'ok') { out.push({ ...prev, locales }); continue; }
    const rule = ruleFor(hostOf(href));
    if (!rule) {
      out.push({ href, locales, author: null, role: null, date: null, status: 'manual' });
      continue;
    }
    if (fetched >= LIMIT) {
      if (prev) out.push({ ...prev, locales });
      continue;
    }
    fetched++;
    const got = await fetchRecord(href, rule);
    const rec = { href, locales, author: got.author ?? null, role: got.role ?? null,
      date: got.date ?? null, status: got.status };
    if (got.status === 'error') rec.http = got.http;
    out.push(rec);
    console.log(`${fetched}\t${rec.status}\t${rec.author ?? '-'}\t${rec.date ?? '-'}\t${href}`);
  }

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(out, null, 2) + '\n');

  const byStatus = {};
  const byHost = {};
  for (const r of out) {
    byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
    const h = hostOf(r.href);
    byHost[h] ??= {};
    byHost[h][r.status] = (byHost[h][r.status] ?? 0) + 1;
  }
  console.log(`\nrecords: ${out.length}, fetched this run: ${fetched}`);
  console.log('by status:', JSON.stringify(byStatus));
  for (const [h, c] of Object.entries(byHost).sort()) console.log(`  ${h}: ${JSON.stringify(c)}`);
}

await main();
