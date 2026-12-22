// Writes the six pages of the 頭版 concept (named 觀點 until 2026-12-20) from the shared JSON.
// Event report texts come from src/content/events/ (see data.mjs).
//   node docs/concepts/opinion/build/build.mjs
// The pages are plain HTML. They do not load the JSON at run time.
import { writeFileSync, existsSync } from 'node:fs';
import sharp from 'sharp';
import { shared, authors, pieces, TOPICS, OTHER, OUTLET_EN, eventSource } from './data.mjs';
import { EVENT_ALT, NEWS_ALT, OPINION_ALT, OPINION_ALT_EN } from './alts.mjs';
import { markInner, markSvg } from './mark.mjs';

const OUT = new URL('../', import.meta.url);
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const WD = ['日', '一', '二', '三', '四', '五', '六'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const d8 = (d) => new Date(`${d}T00:00:00Z`);
const zhDate = (d) => (d ? `${d.replaceAll('-', '.')}（${WD[d8(d).getUTCDay()]}）` : '日期未載');
const zhLong = (d) => { const x = d8(d); return `${x.getUTCFullYear()} 年 ${x.getUTCMonth() + 1} 月 ${x.getUTCDate()} 日`; };
const zhLongNb = (d) => `<span class="nb">${zhLong(d)}</span>`;
const enDate = (d) => { if (!d) return 'Date not given'; const x = d8(d); return `${x.getUTCDate()} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
const num = (n) => n.toLocaleString('en-US');
// Break chances around numbers, so keep-all headings wrap between words, not inside them.
const wb = (t) => esc(t).replace(/(\d+)/g, '<wbr>$1<wbr>');

// Image sizes, read once, so every <img> has width and height (no layout shift).
const SIZES = {};
async function size(file) {
  if (!SIZES[file]) SIZES[file] = await sharp(new URL(`../images/${file}`, import.meta.url).pathname).metadata();
  return SIZES[file];
}
async function img(base, alt, { w = 640, big = null, cls = '', lazy = true, sizes = '' } = {}) {
  const f = `${base}-${w}.webp`;
  const m = await size(f);
  const srcset = big ? ` srcset="images/${f} ${m.width}w, images/${base}-${big}.webp ${(await size(`${base}-${big}.webp`)).width}w" sizes="${sizes || '100vw'}"` : '';
  return `<img src="images/${f}"${srcset} width="${m.width}" height="${m.height}" alt="${esc(alt)}"${lazy ? ' loading="lazy" decoding="async"' : ''}${cls ? ` class="${cls}"` : ''}>`;
}

// ---- Data -------------------------------------------------------------
const zh = pieces('zh-tw');
const en = pieces('en');
const ja = pieces('ja');
const okRecords = authors.filter((a) => a.status === 'ok');
const lin = okRecords.filter((a) => a.author === '林逸民');
const linZh = lin.filter((a) => a.locales.includes('zh-tw'));
const linTue = linZh.filter((a) => d8(a.date).getUTCDay() === 2).length;
const guests = okRecords.filter((a) => a.author !== '林逸民').sort((a, b) => a.date.localeCompare(b.date));
const manual = authors.filter((a) => a.status !== 'ok').length;
const lead = zh[0];
// Events: every event in the shared list, with its report text.
const LOC = { zh: 'zh-tw', en: 'en', ja: 'ja' };
const EV = shared.events.map((e) => ({ ...e, intl: e.section === 'international', src: eventSource(e.dir) }));
const evDir = (d) => EV.find((e) => e.dir === d);
const PAGE_EVENT = shared.event.dir;            // the one event that has its own page in this concept
const LEAD_EVENT = '20260411-2';                // 福和會2026民防聯合演訓
// The picture for an event on a front page. Most use the hero photo.
const PHOTO = { [PAGE_EVENT]: '20250426_31', '20230824': '20230825_01' };
const photoOf = (e) => PHOTO[e.dir] || (e.hero ? e.hero.replace(/\.\w+$/, '') : null);
const hasImg = (base, w) => existsSync(new URL(`../images/${base}-${w}.webp`, import.meta.url));
const S = shared.slogan;
const people = Object.fromEntries(shared.about.people.map((p) => [p.dir, p]));
const linBio = people['02'].text;
const bullets = (md) => md.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2));
const byYear = (rows) => { const m = new Map(); for (const r of rows) { const y = r.date ? r.date.slice(0, 4) : '—'; if (!m.has(y)) m.set(y, []); m.get(y).push(r); } return m; };
const zhTitle = new Map(zh.map((p) => [p.href, p]));
const enTitle = new Map(en.map((p) => [p.href, p]));
const jaTitle = new Map(ja.map((p) => [p.href, p]));

// Counts used in copy. Checked in the build log.
const facts = {
  records: authors.length, ok: okRecords.length, lin: lin.length, linZh: linZh.length, linTue,
  ltn: zh.filter((p) => p.host === 'talk.ltn.com.tw').length, zh: zh.length, en: en.length, ja: ja.length,
  manual, days: shared.dailyCount,
  events: EV.length, intl: EV.filter((e) => e.intl).length, firstEvent: EV.at(-1).date, lastEvent: EV[0].date,
};
console.log(JSON.stringify(facts));

// ---- Week record (the signature element) ------------------------------
// Monday of the week that holds date d.
const monday = (d) => { const x = d8(d); const wd = (x.getUTCDay() + 6) % 7; x.setUTCDate(x.getUTCDate() - wd); return x; };
const iso = (x) => x.toISOString().slice(0, 10);
function weeksOf(rows) {
  const m = new Map();
  for (const r of rows) if (r.date) { const k = iso(monday(r.date)); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
  return m;
}
// Year rows: one SVG per year, 53 marks.
function yearRecord(rows, { lang = 'zh', label }) {
  const weeks = weeksOf(rows);
  const dated = rows.filter((r) => r.date).sort((a, b) => b.date.localeCompare(a.date));
  const latestWeek = iso(monday(dated[0].date));
  const years = [...new Set(dated.map((r) => r.date.slice(0, 4)))].sort();
  let i = 0;
  const out = years.map((y) => {
    const start = monday(`${y}-01-01`);
    if (start.getUTCFullYear() < +y) start.setUTCDate(start.getUTCDate() + 7);
    const cells = [];
    for (let w = 0; w < 53; w++) {
      const x = new Date(start); x.setUTCDate(x.getUTCDate() + w * 7);
      if (x.getUTCFullYear() !== +y) break;
      const k = iso(x); const hit = weeks.get(k);
      const cls = hit ? (k === latestWeek ? 'wk on now' : 'wk on') : 'wk';
      const t = hit ? `<title>${esc(hit.map((h) => `${h.date} ${h.cleanTitle}`).join('\n'))}</title>` : '';
      cells.push(`<rect class="${cls}" x="${w * 18}" y="0" width="13" height="28" style="--i:${i++}">${t}</rect>`);
    }
    const count = dated.filter((r) => r.date.startsWith(y)).length;
    const countText = lang === 'zh' ? `${count} 篇` : `${count} ${count === 1 ? 'piece' : 'pieces'}`;
    return `<div class="rec-row"><span class="rec-year">${y}</span><svg class="rec-svg" viewBox="0 0 954 28" preserveAspectRatio="none" aria-hidden="true" focusable="false">${cells.join('')}</svg><span class="rec-count">${countText}</span></div>`;
  });
  return `<div class="record" role="group" aria-label="${esc(label)}">${out.join('')}</div>`;
}
// One long strip from the first week to the last, for the writer page.
function strip(rows, from, to, { mark = null, h = 64, cls = 'strip' } = {}) {
  const weeks = weeksOf(rows);
  const a = monday(from); const b = monday(to);
  const n = Math.round((b - a) / 6048e5) + 1;
  const W = 4; const cells = [];
  for (let w = 0; w < n; w++) {
    const x = new Date(a); x.setUTCDate(x.getUTCDate() + w * 7);
    const k = iso(x); const hit = weeks.get(k);
    const inMark = mark ? (k >= iso(monday(mark[0])) && k <= iso(monday(mark[1]))) : true;
    if (!hit && !mark) continue;
    const c = hit ? (inMark ? 'wk on' : 'wk dim') : 'wk';
    if (!hit && mark && !inMark) continue;
    cells.push(`<rect class="${c}" x="${w * W}" y="0" width="${W - 1}" height="${h}" style="--i:${w}"/>`);
  }
  return `<svg class="${cls}" viewBox="0 0 ${n * W} ${h}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${cells.join('')}</svg>`;
}

// ---- Shared parts ------------------------------------------------------
const MARK = (size = 40, label = '') => `<svg class="mark" viewBox="0 0 32 32" width="${size}" height="${size}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true" focusable="false"'}>${markInner(size)}</svg>`;
const FAVICON = `data:image/svg+xml,${encodeURIComponent(markSvg(16))}`;
const FONTS = (jaFont) => `https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;0,6..72,800;1,6..72,400&family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@700;900${jaFont ? '&family=Noto+Serif+JP:wght@400;700' : ''}&display=swap`;

function head({ lang, title, desc, ja = false, page }) {
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="icon" href="${FAVICON}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS(ja)}">
<link rel="stylesheet" href="assets/opinion.css">
<script>document.documentElement.classList.add('js')</script>
<script src="assets/opinion.js" defer></script>
</head>
<body class="p-${page}">
<a class="skip" href="#main">${lang === 'en' ? 'Skip to content' : lang === 'ja' ? '本文へ移動' : '跳到主要內容'}</a>
`;
}

const NAV_ZH = [['index.html', '首頁'], ['index.html#events', '活動'], ['index.html#opinion', '福和觀點'], ['writer.html', '作者'], ['day.html', '十分鐘知天下'], ['index.html#about', '關於本會'], ['index.html#press', '媒體聯絡']];
const NAV_JA = [['ja.html', 'ホーム'], ['ja.html#events', '活動'], ['ja.html#opinion', '論評'], ['ja.html#contact', 'お問い合わせ']];
const NAV_EN = [['en.html', 'Home'], ['en.html#events', 'Events'], ['en.html#opinion', 'Opinion'], ['en.html#about', 'About FRA Taiwan'], ['en.html#press', 'Press contact']];
function nav(current, { lang = 'zh' } = {}) {
  const items = lang === 'en' ? NAV_EN : lang === 'ja' ? NAV_JA : NAV_ZH;
  const links = items.map(([h, t]) => `<li><a href="${h}"${h === current ? ' aria-current="page"' : ''}>${t}</a></li>`).join('');
  // The site has three languages. Every page shows all three, the same way.
  const sw = `<div class="langs" role="group" aria-label="${{ zh: '語言', en: 'Language', ja: '言語' }[lang]}">${[['zh', 'index.html', 'zh-Hant', '中文'], ['en', 'en.html', 'en', 'English'], ['ja', 'ja.html', 'ja', '日本語']]
    .map(([k, h, l, t]) => `<a href="${h}" lang="${l}" hreflang="${l}"${k === lang ? ' aria-current="true"' : ''}>${t}</a>`).join('')}</div>`;
  const t = { zh: ['主選單', '選單'], en: ['Main', 'Menu'], ja: ['メインメニュー', 'メニュー'] }[lang];
  return `<nav class="nav" aria-label="${t[0]}"><div class="nav-in"><button type="button" class="nav-toggle" aria-expanded="false" aria-controls="nav-list">${t[1]}</button><ul id="nav-list">${links}</ul>${sw}</div></nav>`;
}

function masthead({ lang = 'zh', compact = false } = {}) {
  const dom = facts.events - facts.intl;
  const left = lang === 'ja'
    ? `<p class="ear-k">活動の記録</p><p class="ear-v">${facts.firstEvent.slice(0, 4)}年12月から ${facts.events} 回<br> 国内 ${dom} 回、国際交流 ${facts.intl} 回</p>`
    : lang === 'en'
    ? `<p class="ear-k">Events on record</p><p class="ear-v">${facts.events} since December ${facts.firstEvent.slice(0, 4)}: <span class="nb">${dom} in Taiwan,</span> <span class="nb">${facts.intl} international</span></p>`
    : `<p class="ear-k">活動紀錄</p><p class="ear-v">${facts.firstEvent.slice(0, 4)} 年 12 月起 ${facts.events} 場<br> 國內 ${dom} 場，國際交流 ${facts.intl} 場</p>`;
  const right = lang === 'ja'
    ? `<p class="ear-k" lang="zh-Hant">十分鐘知天下</p><p class="ear-v">毎日の国際ニュース要約（台湾華語）<br> <a href="day.html">${num(facts.days)} 日分</a></p>`
    : lang === 'en'
    ? `<p class="ear-k" lang="zh-Hant">十分鐘知天下</p><p class="ear-v">FRA Taiwan’s daily news brief, in TW Mandarin: <a href="day.html">${num(facts.days)} days</a></p>`
    : `<p class="ear-k">十分鐘知天下</p><p class="ear-v">每日國際新聞摘要<br> <a href="day.html">已存 ${num(facts.days)} 天</a></p>`;
  const slogan = lang === 'ja'
    ? `<p class="folio"><span>${S.ja.headline.emphasis}${S.ja.headline.separator}${S.ja.headline.rest}</span><span>${S.ja.values.join('・')}</span><span>${S.ja.bridge[0]}</span><span>${S.ja.name}</span></p>`
    : lang === 'en'
    ? `<p class="folio" lang="en"><span>${esc(S.en.headline.emphasis)}</span><span>${esc(S.en.headline.rest)}</span><span>${esc(S.en.name)}</span></p>`
    : `<p class="folio"><span>${S['zh-tw'].headline.emphasis}${S['zh-tw'].headline.separator}${S['zh-tw'].headline.rest}</span><span>${S['zh-tw'].values.join('・')}</span><span>${S['zh-tw'].bridge[0]}</span><span>${S['zh-tw'].name}</span></p>`;
  const home = { zh: 'index.html', en: 'en.html', ja: 'ja.html' }[lang];
  // The bar keeps the NPO's current logo. The name in TW Mandarin is the masthead below it.
  const org = `<div class="org-bar"><a class="org" href="${home}"><img src="images/FRAlogo-160.webp" width="160" height="164" alt=""><span class="org-en" lang="en">${S.en.name}</span></a>${lang === 'ja'
    ? `<p class="org-line">福和会の活動、論評、毎日のニュース要約 ${SAMPLE()}</p>`
    : lang === 'en'
    ? `<p class="org-line" lang="en">Events, opinion and a daily news brief ${DRAFT}</p>`
    : '<p class="org-line">活動、評論、每日國際新聞</p>'}</div>`;
  const title = (size) => `<a class="mast-title" href="${home}" lang="zh-Hant">${MARK(size)}<span>${S['zh-tw'].name}</span>${lang === 'en' ? '<span class="sr" lang="en"> FRA Taiwan</span>' : ''}</a>`;
  if (compact) {
    return `<header class="mast mast-c">${org}<div class="mast-in">${title(36)}</div></header>`;
  }
  return `<header class="mast">${org}<div class="mast-in">
<div class="ear ear-l"><div>${left}</div></div>
<h1 class="mast-h1">${title(96)}</h1>
<div class="ear ear-r"><div>${right}</div></div>
</div>${slogan}</header>`;
}

function footer({ lang = 'zh' } = {}) {
  const zhPart = `<div class="foot-org"><img src="images/FRAlogo-160.webp" width="160" height="164" alt="${lang === 'en' ? 'FRA Taiwan logo' : lang === 'ja' ? '福和会のロゴ' : '福和會標誌'}" loading="lazy"><div><p class="foot-name" lang="zh-Hant">${S['zh-tw'].name}</p><p class="foot-name-en" lang="en">${S.en.name}</p></div></div>
<div class="foot-slogan" lang="zh-Hant"><p>${S['zh-tw'].headline.emphasis}${S['zh-tw'].headline.separator}${S['zh-tw'].headline.rest}</p><p>${S['zh-tw'].values.join('・')}</p><p>${S['zh-tw'].bridge[0]}</p></div>
<div class="foot-slogan" lang="ja"><p>${S.ja.headline.emphasis}${S.ja.headline.separator}${S.ja.headline.rest}</p><p>${S.ja.values.join('・')}</p><p>${S.ja.bridge[0]}</p></div>
<div class="foot-slogan" lang="en"><p>${esc(S.en.headline.emphasis)}</p><p>${esc(S.en.headline.rest)}</p>${S.en.bridge.map((b) => `<p>${esc(b)}</p>`).join('')}</div>`;
  const note = lang === 'ja'
    ? `<p class="foot-note">デザイン案「頭版」、2026年12月。正式なサイトではありません。「示意」の印がある部分は見本です。</p>`
    : lang === 'en'
    ? `<p class="foot-note" lang="en">Design concept 頭版, December 2026. Not the live site. Text marked “draft” or 示意 is a sample.</p>`
    : `<p class="foot-note">設計提案「頭版」，2026 年 12 月。這不是正式網站。標示「示意」的內容是範例。</p>`;
  return `<footer class="foot"><div class="foot-in">${zhPart}</div>${note}</footer>`;
}

const SAMPLE = (lang = 'zh') => lang === 'en' ? '<span class="tag-sample" lang="en">sample</span>' : '<span class="tag-sample">示意</span>';
const DRAFT = '<span class="tag-sample" lang="en">draft</span>';

// A piece as a link. Pieces kept on the old site or as PDF have no outside page.
function pieceLink(p, text, cls = '') {
  if (p.kind === 'external' && p.href) return `<a class="${cls}" href="${esc(p.href)}" rel="noopener">${text}</a>`;
  return `<span class="${cls} nolink">${text}</span>`;
}
const outletZh = (p) => p.outlet || (p.kind === 'pdf' ? '本會網站 PDF' : p.kind === 'local' ? '本會網站' : p.kind === 'broken' ? '原連結已失效' : '其他網站');

// ---- Front page parts (used by all three languages) ----------------------
const jaDate = (d) => { const x = d8(d); return `${x.getUTCFullYear()}年${x.getUTCMonth() + 1}月${x.getUTCDate()}日`; };
const fmt = (lang, d) => (lang === 'en' ? enDate(d) : lang === 'ja' ? jaDate(d) : d.replaceAll('-', '.'));
const plain = (t) => t.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\s*\n\s*/g, ' ').trim();
// The first lines of an event's own report. TW Mandarin and Japanese: the first sentence.
// English: the first paragraph, cut to three lines by CSS.
function blurb(e, lang) {
  const src = e.src[lang];
  const title = e.title[LOC[lang]];
  let p = plain(src.paras.find((x) => !x.startsWith('#') && x.length > 30 && !plain(x).startsWith(title.slice(0, 20))) || src.paras[0]);
  if (lang !== 'en') { const m = p.match(/^.*?。/s); if (m) p = m[0]; }
  return p;
}
const TX = {
  zh: {
    evH: '本會活動', dom: '國內', domSub: '論壇、講座、民防演訓', intl: '國際交流', intlSub: '訪日、兵推、國際論壇',
    total: (n) => `成立以來 ${n} 場`, count: (n) => `${n} 場`, page: (p, m) => `${p} 張照片，${m} 則媒體報導`,
    recLabel: '本會活動，每年的場數',
    key: ['國內活動', '國際交流', '最近一場'], all: (n) => `全部 ${n} 場活動的名稱與日期`, tagIntl: '國際',
  },
  en: {
    evH: 'Events', dom: 'In Taiwan', domSub: 'Forums, lectures, civil defense', intl: 'International', intlSub: 'Visits to Japan, wargames, international forums',
    total: (n) => `${n} since 2018`, count: (n) => `${n}`, page: (p, m) => `${p} photos, ${m} media links`,
    recLabel: 'FRA Taiwan events, count per year',
    key: ['In Taiwan', 'International', 'Latest'], all: (n) => `Names and dates of all ${n} events`, tagIntl: 'Intl.',
  },
  ja: {
    evH: '活動', dom: '台湾国内', domSub: 'フォーラム、講演会、民間防衛訓練', intl: '国際交流', intlSub: '訪日、机上演習、国際フォーラム',
    total: (n) => `設立から ${n} 回`, count: (n) => `${n} 回`, page: (p, m) => `写真 ${p} 枚、報道 ${m} 件`,
    recLabel: '福和会の活動、年ごとの回数',
    key: ['台湾国内', '国際交流', '最新の活動'], all: (n) => `全 ${n} 回の活動名と日付`, tagIntl: '国際',
  },
};
const evTitle = (e, lang) => (e.title[LOC[lang]] ? (lang === 'zh' ? wb(e.title['zh-tw']) : esc(e.title[LOC[lang]])) : `<span lang="zh-Hant">${esc(e.title['zh-tw'])}</span>`);
const pageHref = (lang) => `event.html${lang === 'en' ? '#en-h' : lang === 'ja' ? '#ja-h' : ''}`;

// One event as a news item: photo, headline, the first lines of its report, date.
async function newsItem(e, lang, { big = false } = {}) {
  const base = photoOf(e);
  const w = big && hasImg(base, 640) ? 640 : hasImg(base, 480) ? 480 : 640;
  const alt = NEWS_ALT[base]?.[lang];
  if (!alt) throw new Error(`no ${lang} alt text for ${base}`);
  const pic = `<span class="nw-pic">${await img(base, alt, { w })}</span>`;
  const hd = `<h4 class="nw-t">${evTitle(e, lang)}</h4>`;
  const own = e.dir === PAGE_EVENT;
  const more = own ? `<span class="nw-more">${TX[lang].page(shared.event.gallery.length, shared.event.links.length)}</span>` : '';
  return `<li class="nw${big ? ' nw-big' : ''}">${own ? `<a class="nw-a" href="${pageHref(lang)}">${pic}${hd}</a>` : `<div class="nw-a">${pic}${hd}</div>`}
<p class="nw-d">${esc(blurb(e, lang))}</p><p class="meta"><time datetime="${e.date}">${fmt(lang, e.date)}</time>${more}</p></li>`;
}

// The events section: one band for events in Taiwan, one for international exchange.
async function eventsSection(lang, dom, intl, lede) {
  const t = TX[lang];
  const nDom = facts.events - facts.intl;
  const band = async (dirs, cls, name, sub, n, bigFirst) => `<div class="band ${cls}"><h3 class="band-h"><span class="band-name">${name}</span><span class="band-sub">${sub}</span><span class="band-n">${t.total(n)}</span></h3>
<ol class="news">${(await Promise.all(dirs.map((d, k) => newsItem(evDir(d), lang, { big: bigFirst && k === 0 })))).join('\n')}</ol></div>`;
  return `<section class="sec events" id="events" aria-labelledby="events-h">
  <div class="sec-head"><h2 id="events-h" class="h2">${t.evH}</h2><p class="sec-lede">${lede}</p></div>
  ${await band(dom, 'band-d', t.dom, t.domSub, nDom, false)}
  ${await band(intl, 'band-i', t.intl, t.intlSub, facts.intl, true)}
</section>`;
}

// Events by the numbers: one mark per event, one row per year. Counted from the shared list.
function eventRecord(lang, { head, lede }) {
  const t = TX[lang];
  const years = [...new Set(EV.map((e) => e.date.slice(0, 4)))].sort();
  const per = years.map((y) => EV.filter((e) => e.date.startsWith(y)).sort((a, b) => a.date.localeCompare(b.date)));
  const max = Math.max(...per.map((r) => r.length));
  let i = 0;
  const rows = per.map((evs, k) => {
    const cells = evs.map((e, n) => {
      const cls = e === EV[0] ? 'wk on now' : e.intl ? 'wk in' : 'wk on';
      const tt = `<title>${esc(`${e.date} ${e.title[LOC[lang]] || e.title['zh-tw']}`)}</title>`;
      return e.intl && e !== EV[0]
        ? `<rect class="${cls}" x="${n * 36 + 1.5}" y="1.5" width="25" height="25" style="--i:${i++}">${tt}</rect>`
        : `<rect class="${cls}" x="${n * 36}" y="0" width="28" height="28" style="--i:${i++}">${tt}</rect>`;
    }).join('');
    return `<div class="rec-row"><span class="rec-year">${years[k]}</span><svg class="rec-svg" viewBox="0 0 ${max * 36 - 8} 28" preserveAspectRatio="xMinYMid meet" aria-hidden="true" focusable="false">${cells}</svg><span class="rec-count">${t.count(evs.length)}</span></div>`;
  });
  const all = [...per].reverse().map((evs) => `<div class="ea-year"><h3 class="ea-y">${evs[0].date.slice(0, 4)}</h3><ol>${[...evs].reverse().map((e) => `<li><time datetime="${e.date}">${e.date.slice(5).replace('-', '.')}</time><span class="ea-t">${e.dir === PAGE_EVENT ? `<a href="${pageHref(lang)}">${evTitle(e, lang)}</a>` : evTitle(e, lang)}${e.intl ? ` <span class="ea-i">${t.tagIntl}</span>` : ''}</span></li>`).join('')}</ol></div>`).join('');
  return `<section class="sec rec ev-rec" id="record" aria-labelledby="rec-h">
  <div class="sec-head"><h2 id="rec-h" class="h2">${head}</h2><p class="sec-lede">${lede}</p></div>
  <div class="record record-ev" role="group" aria-label="${esc(t.recLabel)}">${rows.join('')}</div>
  <p class="rec-key"><span class="key key-on"></span>${t.key[0]}<span class="key key-in"></span>${t.key[1]}<span class="key key-now"></span>${t.key[2]}</p>
  <details class="ev-all"><summary>${t.all(facts.events)}</summary><div class="ea-grid">${all}</div></details>
</section>`;
}

// 福和觀點 as a side column: the newest few pieces, title, date and paper.
function column({ lang, head, sub, rows, pic, foot }) {
  const items = rows.map((r) => `<li><time datetime="${r.date}">${fmt(lang, r.date)}</time>${pieceLink(r, esc(r.title), 'col-t')}<span class="col-o"${r.outletLang ? ` lang="${r.outletLang}"` : ''}>${esc(r.outlet)}</span></li>`).join('');
  return `<aside class="col" id="opinion" aria-labelledby="col-h">
  <h2 id="col-h" class="col-h">${head}</h2>
  <p class="col-sub">${sub}</p>
  ${pic}
  <ol class="col-list">${items}</ol>
  ${foot}
</aside>`;
}

// ---- Home (TW Mandarin) -----------------------------------------------
// Facts of the lead event, copied from the first two paragraphs of its report
// (src/content/events/20260411-2/zh-tw.md).
const LEAD_FACTS = [['日期', '2026.04.11–13'], ['地點', '南投中寮'], ['參訓', '全台三十多個民間自訓團'], ['觀摩', '美國、日本、韓國、菲律賓共七位退役將領']];
async function home() {
  const L = evDir(LEAD_EVENT);
  const src = L.src;
  const vHead = L.title['zh-tw'].split(/(?<=\d)(?=\D)/);
  const tcy = (t) => esc(t).replace(/[0-9A-Za-z%.]+/g, (m) => `<span class="${m.length <= 2 ? 'tcy' : 'upr'}">${m}</span>`);
  const d1 = d8(L.date); const d2 = d8(src.dateEnd);
  const domestic = EV.filter((e) => !e.intl && e.dir !== LEAD_EVENT && e.dir !== PAGE_EVENT).slice(0, 7).map((e) => e.dir).concat(PAGE_EVENT);
  const intl = EV.filter((e) => e.intl).slice(0, 5).map((e) => e.dir);

  // Daily brief preview
  const areas = [...new Set(shared.day.items.map((i) => i.area))];
  const brief = areas.map((a) => {
    const its = shared.day.items.filter((i) => i.area === a);
    return `<div class="br-area"><h3>${a}<span>${its.length} 則</span></h3><ul>${its.slice(0, 2).map((i) => `<li><b>${esc(i.region)}</b><a href="${esc(i.href)}" rel="noopener">${esc(i.text)}</a></li>`).join('')}</ul></div>`;
  }).join('');

  const firstZh = zh.filter((p) => p.date).map((p) => p.date).sort()[0];
  const col = column({
    lang: 'zh', head: '福和觀點',
    sub: `本會的評論專欄。${firstZh.slice(0, 4)} 年起幾乎每週一篇，多數在星期二的自由時報「自由廣場」。`,
    pic: `<figure class="col-fig"><span class="ht ht-s">${await img('20260804', OPINION_ALT['20260804.jpg'], { w: 640, lazy: false })}</span><figcaption>最新一篇的配圖，取自本會網站。</figcaption></figure>`,
    rows: zh.slice(0, 5).map((p) => ({ ...p, title: p.cleanTitle, outlet: `${outletZh(p)}${p.author && p.author !== '林逸民' ? `，${p.author}` : ''}` })),
    foot: `<figure class="col-rec">${strip(zh, firstZh, lead.date, { h: 28, cls: 'strip strip-c' })}<figcaption><span>${firstZh.slice(0, 7).replace('-', '.')}</span><span>每一條是有文章刊出的一週，共 ${facts.zh} 篇</span><span>${lead.date.slice(0, 7).replace('-', '.')}</span></figcaption></figure>
  <p class="col-writer">主要作者是<a href="writer.html">林逸民</a>，已查到作者的 ${facts.ok} 篇裡，他寫了 ${facts.lin} 篇。</p>
  <a class="btn btn-ghost" href="writer.html#archive">全部文章</a>`,
  });

  const html = `${head({ lang: 'zh-Hant', title: '福和會｜活動、福和觀點、十分鐘知天下', desc: `福和會 ${facts.firstEvent.slice(0, 4)} 年成立以來辦了 ${facts.events} 場活動，包括論壇、講座、民防演訓和國際交流。另有每週評論專欄「福和觀點」與每日國際新聞摘要「十分鐘知天下」。`, page: 'home' })}
${masthead()}
${nav('index.html')}
<main id="main">
<div class="front">
<article class="lead" aria-labelledby="lead-h">
  <div class="lead-v">
    <h2 id="lead-h" class="vhead">${vHead.map((s) => `<span>${tcy(s)}</span>`).join('')}</h2>
    <p class="vbyline">${esc(LEAD_FACTS[1][1])}　${tcy(`${d1.getUTCMonth() + 1}`)}月${tcy(`${d1.getUTCDate()}`)}日至${tcy(`${d2.getUTCDate()}`)}日</p>
  </div>
  <div class="lead-main">
    <p class="kicker">本會活動　最新的大型演訓　<time datetime="${L.date}">${fmt('zh', L.date)}</time>–<time datetime="${src.dateEnd}">${src.dateEnd.slice(8)}</time></p>
    <figure class="lead-photo">${await img('2026041113_05', NEWS_ALT['2026041113_05'].zh, { w: 640, big: 1100, lazy: false, sizes: '(min-width: 1181px) 760px, (min-width: 601px) calc(100vw - 200px), calc(100vw - 40px)' })}<figcaption>2026 民防聯訓的參訓隊員，南投中寮。照片取自本會網站的活動頁。</figcaption></figure>
    <div class="lead-body">
      <div class="lead-text">${[src.zh.paras[0], src.zh.paras[3]].map((p) => `<p>${esc(plain(p))}</p>`).join('')}</div>
      <div class="lead-meta">
        <dl class="facts">${LEAD_FACTS.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
        <p class="lead-links"><span class="lead-links-k">報導與影片</span>${src.links.map((l) => `<a href="${esc(l.url)}" rel="noopener">${esc(l.source.replace(/\s+/g, ''))}</a>`).join('')}</p>
        <p class="lead-rel">上一屆：<a href="event.html">${wb(evDir(PAGE_EVENT).title['zh-tw'])}</a>，${TX.zh.page(shared.event.gallery.length, shared.event.links.length)}。</p>
      </div>
    </div>
  </div>
</article>
${col}
</div>

${await eventsSection('zh', domestic, intl, `論壇、講座、民防演訓，還有和美國、日本等國的交流。這裡是最近的 ${domestic.length + intl.length} 場，文字取自各場活動報導的第一句。${SAMPLE()} 這份提案只做了一個活動頁（2025 民防聯合演訓），正式網站上每場活動各有一頁。`)}

${eventRecord('zh', {
    head: `<span class="nb">${facts.firstEvent.slice(0, 4)} 年 12 月</span>成立以來，<span class="nb">${facts.events} 場活動</span>`,
    lede: `每一格是一場活動，照日期由左到右排。黑格是國內活動，白格是國際交流，紅格是最近一場。${facts.events - facts.intl} 場在國內，${facts.intl} 場是國際交流。`,
  })}

<section class="sec brief" id="brief" aria-labelledby="brief-h">
  <div class="sec-head">
    <h2 id="brief-h" class="h2">十分鐘知天下</h2>
    <p class="sec-lede">本會每天整理的國際新聞摘要，存檔共 <span class="nb">${num(facts.days)} 天</span>。這是其中一天：${zhLongNb(shared.day.date)}，${shared.day.items.length} 則，分 ${areas.length} 區。</p>
  </div>
  <div class="br-grid">${brief}</div>
  <a class="btn btn-ghost" href="day.html">看這一天全部 ${shared.day.items.length} 則</a>
</section>

${about()}
${press()}
</main>
${footer()}
</body>
</html>
`;
  writeFileSync(new URL('index.html', OUT), html);
}

function press(lang = 'zh') {
  if (lang === 'en') {
    return `<section class="press" id="press" aria-labelledby="press-h" lang="en">
<div class="press-in"><h2 id="press-h" class="h2">Press contact</h2>
<p class="press-lede">${DRAFT} We could not find a press contact in the site’s content. All four details below are a sample, to show where they go. FRA Taiwan needs to confirm them.</p>
<dl class="press-dl">
<div><dt>Spokesperson</dt><dd>Tommy Y. Lin (<span lang="zh-Hant">林逸民</span>) ${SAMPLE('en')}</dd></div>
<div><dt>Email</dt><dd>press@example.org ${SAMPLE('en')}</dd></div>
<div><dt>Phone</dt><dd>+886 2 0000 0000 ${SAMPLE('en')}</dd></div>
<div><dt>Languages</dt><dd>TW Mandarin, English, Japanese ${SAMPLE('en')}</dd></div>
</dl></div></section>`;
  }
  return `<section class="press" id="press" aria-labelledby="press-h">
<div class="press-in"><h2 id="press-h" class="h2">媒體聯絡</h2>
<p class="press-lede">網站內容裡找不到媒體聯絡資料。下面四項都是範例，用來說明放在哪裡，要請本會確認。</p>
<dl class="press-dl">
<div><dt>發言人</dt><dd>林逸民 ${SAMPLE()}</dd></div>
<div><dt>電子郵件</dt><dd>press@example.org ${SAMPLE()}</dd></div>
<div><dt>電話</dt><dd>(02) 0000-0000 ${SAMPLE()}</dd></div>
<div><dt>受訪語言</dt><dd>中文、英文、日文 ${SAMPLE()}</dd></div>
</dl></div></section>`;
}

// ---- About the NPO (home and English) ----------------------------------
function about(lang = 'zh') {
  const P = shared.about.people;
  const tl = (l) => shared.about.pages[l].body.split('\n').filter((x) => x.startsWith('- '));
  const first = (l) => { const m = tl(l)[0].match(/\*\*(.+?)\*\*\s*(.+)/); return { date: m[1], text: m[2] }; };
  const died = (p) => (p.person.died ? p.person.died.slice(0, 4) : null);
  if (lang === 'en') {
    const f = first('en');
    const lead = ['01', '02', '05', '06', '20'].map((d) => P.find((p) => p.dir === d));
    const VP_EN = ['Solve problems in a steady and practical way.', 'Grow and move forward with a lasting, sustainable approach.', 'Respect the rights of each person, with equal chances for all.', 'Protect the free market and reduce government intervention.', 'Oppose radicalism and subversion.', 'Oppose communist totalitarian dictatorship.'];
    return `<section class="about sec" id="about" aria-labelledby="about-h" lang="en">
<div class="ab-grid">
  <div class="ab-intro"><h2 id="about-h" class="h2">About FRA Taiwan</h2>
  <p class="ab-name"><span lang="zh-Hant">${S['zh-tw'].name}</span> ${esc(S.en.name)}</p>
  <p class="ab-found">${esc(f.date)}: ${esc(f.text)}</p>
  <p class="ab-slogan">${esc(S.en.headline.emphasis)} ${esc(S.en.headline.rest)}</p>
  <p class="muted small">From FRA Taiwan’s own slogan and About page. ${tl('en').length} entries in its timeline.</p></div>
  <div class="ab-values"><h3 class="side-h">What FRA Taiwan stands for ${DRAFT}</h3>
  <ol class="ab-vp">${VP_EN.map((v) => `<li>${esc(v)}</li>`).join('')}</ol>
  <p class="muted small">${DRAFT} Our English summary of the six points on the TW Mandarin site. Not FRA Taiwan’s own translation.</p></div>
  <div class="ab-board"><h3 class="side-h">Leadership</h3>
  <ul class="ab-people">${lead.map((p) => `<li><span class="ab-pn">${esc(p.text.en.frontMatter.name)} <span lang="zh-Hant">${esc(p.text['zh-tw'].frontMatter.name)}</span></span><span class="ab-pr">${esc(p.text.en.frontMatter.role)}</span></li>`).join('')}</ul>
  <p class="muted small">The full board of ${P.length} is on the <a href="index.html#about" hreflang="zh-Hant">TW Mandarin page</a>.</p></div>
</div></section>`;
  }
  const f = first('zh-tw');
  const vp = shared.valuePoints.points['zh-tw'].map((parts) => parts.map((x) => (typeof x === 'string' ? esc(x) : `<strong>${esc(x.strong)}</strong>`)).join(''));
  const groups = [];
  for (const p of P) {
    const role = p.text['zh-tw'].frontMatter.role;
    const g = groups.find((x) => x.role === role);
    (g || (groups.push({ role, ps: [] }), groups.at(-1))).ps.push(p);
  }
  return `<section class="about sec" id="about" aria-labelledby="about-h">
<div class="ab-grid">
  <div class="ab-intro"><h2 id="about-h" class="h2">關於福和會</h2>
  <p class="ab-name">${S['zh-tw'].name} <span lang="en">${esc(S.en.name)}</span></p>
  <p class="ab-found"><time>${esc(f.date)}</time> ${esc(f.text)}</p>
  <p class="ab-slogan">${S['zh-tw'].headline.emphasis}${S['zh-tw'].headline.separator}${S['zh-tw'].headline.rest}<br>${S['zh-tw'].values.join('・')}<br>${S['zh-tw'].bridge[0]}</p>
  <p class="muted small">出處：本會網站「關於本會」，大事記共 ${tl('zh-tw').length} 項。</p></div>
  <div class="ab-values"><h3 class="side-h">本會主張</h3>
  <ol class="ab-vp">${vp.map((v) => `<li>${v}</li>`).join('')}</ol></div>
  <div class="ab-board"><h3 class="side-h">理監事 ${P.length} 人</h3>
  <dl class="ab-dl">${groups.map((g) => `<div><dt>${esc(g.role)}</dt><dd>${g.ps.map((p) => `${esc(p.text['zh-tw'].frontMatter.name)}${died(p) ? `<span class="muted">（${died(p)} 年逝世）</span>` : ''}`).join('、')}</dd></div>`).join('')}</dl></div>
</div></section>`;
}

// ---- Writer page ---------------------------------------------------------
async function writer() {
  const zhRoles = eras(linZh, (a) => a.role);
  const enRecs = lin.filter((a) => a.locales.includes('en'));
  const enRoles = eras(enRecs, (a) => a.role);
  const first = lin.map((a) => a.date).sort()[0];
  const last = lin.map((a) => a.date).sort().at(-1);
  const rows = lin.map((a) => {
    const t = zhTitle.get(a.href) || enTitle.get(a.href);
    const j = jaTitle.get(a.href);
    return { ...a, title: t ? t.cleanTitle : '', jaTitle: j ? j.cleanTitle : null, outlet: (t && t.outlet) || OUTLET_EN[t?.host] || t?.host, lang: a.locales.includes('zh-tw') ? 'zh' : 'en', kind: t?.kind, href: a.href, topic: t?.topic };
  }).sort((a, b) => b.date.localeCompare(a.date));
  const lastRole = {};
  for (const r of rows) { r.showRole = lastRole[r.lang] !== r.role; lastRole[r.lang] = r.role; }
  const yrs = byYear(rows);
  const archive = [...yrs].map(([y, rs]) => `<section class="ar-year" aria-labelledby="ar-${y}"><h3 id="ar-${y}" class="ar-y"><span>${y}</span><span class="ar-n">${rs.length} 篇</span></h3><ol class="ar-list">${rs.map((r) => `<li data-lang="${r.lang}"${r.topic ? ` data-topic="${r.topic.id}"` : ''}><time datetime="${r.date}">${r.date.slice(5).replace('-', '.')}</time><div class="ar-main">${r.lang === 'zh' ? `<a href="${esc(r.href)}" rel="noopener">${esc(r.title)}</a>` : `<a href="${esc(r.href)}" rel="noopener" lang="en">${esc(r.title)}</a>${r.jaTitle ? `<span class="ar-ja" lang="ja">${esc(r.jaTitle)}</span>` : ''}`}${r.showRole ? `<span class="ar-role"${r.lang === 'en' ? ' lang="en"' : ''}>${r.lang === 'en' ? 'Byline role from here on: ' : '從這篇起署名：'}${r.role ? esc(r.role) : (r.lang === 'en' ? 'none given' : '未載職銜')}</span>` : ''}</div><span class="ar-o"${r.lang === 'en' ? ' lang="en"' : ''}>${esc(r.outlet || '')}</span></li>`).join('')}</ol></section>`).join('');
  const roleTable = (list, lang, id) => {
    const few = list.filter((e) => e.n <= 3).length;
    const items = list.map((e) => `<li${e.n <= 3 ? ' data-more' : ''}><p class="role-t"${lang === 'en' ? ' lang="en"' : ''}>${e.role ? esc(e.role) : (lang === 'en' ? '<span class="muted">No role given</span>' : '<span class="muted">署名未載職銜</span>')}</p><p class="role-d"><time datetime="${e.from}">${e.from.replaceAll('-', '.')}</time> 至 <time datetime="${e.to}">${e.to.replaceAll('-', '.')}</time>，${e.n} 篇</p>${strip(e.recs, first, last, { mark: [e.from, e.to], h: 18, cls: 'strip strip-s' })}</li>`).join('');
    return `<div id="${id}"><ol class="roles">${items}</ol>${few ? `<button type="button" class="more-btn" data-more-for="${id}">顯示其他 ${few} 種只用過 1 到 3 次的寫法</button>` : ''}</div>`;
  };
  const bio = bullets(linBio['zh-tw'].body);
  const nZh = linZh.length; const nEn = enRecs.length;
  const guestRows = guests.map((g) => {
    const p = zhTitle.get(g.href);
    return `<tr><th scope="row">${esc(g.author)}</th><td class="g-role">${g.role ? esc(g.role) : '<span class="muted">署名未載職銜</span>'}</td><td>${pieceLink(p, esc(p.cleanTitle.replace(/^【福和會論壇】/, '')))}</td><td class="g-out">${esc(p.outlet)}<br><time datetime="${g.date}">${g.date.replaceAll('-', '.')}</time></td></tr>`;
  }).join('');

  const html = `${head({ lang: 'zh-Hant', title: '福和觀點的作者：林逸民的全部文章｜福和會', desc: `林逸民是福和觀點的主要作者，${first.slice(0, 4)} 年起寫了 ${lin.length} 篇。本頁列出全部文章與各篇署名的職銜。`, ja: true, page: 'writer' })}
${masthead({ compact: true })}
${nav('writer.html')}
<main id="main">
<header class="wr-hero">
  <p class="wr-vname" aria-hidden="true"><span class="vh">林逸民</span></p>
  <div class="wr-hero-main">
    <h1 class="kicker wr-h1">福和觀點的主要作者：林逸民</h1>
    <p class="wr-hero-lede">從 ${zhLongNb(first)} 到 ${zhLongNb(last)}，林逸民寫了 ${lin.length} 篇：中文 ${nZh} 篇，英文 ${nEn} 篇（在本會網站上都另有日文標題）。中文 ${nZh} 篇裡，${facts.linTue} 篇在星期二見報。</p>
    <figure class="barcode">${strip(lin, first, last, { h: 120, cls: 'strip strip-l' })}<figcaption><span>${first.slice(0, 4)}.${first.slice(5, 7)}</span><span>每一條是一週有他署名的文章</span><span>${last.slice(0, 4)}.${last.slice(5, 7)}</span></figcaption></figure>
    <div class="wr-bio">
      <h2 class="side-h">本會網站上的介紹</h2>
      <p class="wr-bio-role">${esc(linBio['zh-tw'].frontMatter.role)}</p>
      <ul>${bio.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
      <p class="muted small">出處：本會網站「關於本會」。</p>
    </div>
  </div>
</header>

<section class="sec" aria-labelledby="roles-h">
  <div class="sec-head">
    <h2 id="roles-h" class="h2">署名職銜的變化</h2>
    <p class="sec-lede">報紙在每篇文章後面印出作者的職銜。下面照原文列出，標點也不改。黑條是用這個職銜的週。</p>
  </div>
  <div class="roles-grid">
    <div><h3 class="side-h">中文，自由時報等</h3>${roleTable(zhRoles, 'zh', 'roles-zh')}</div>
    <div><h3 class="side-h">英文，<span lang="en">Taipei Times</span> 等</h3>${roleTable(enRoles, 'en', 'roles-en')}</div>
  </div>
</section>

<section class="sec archive" id="archive" aria-labelledby="ar-h">
  <div class="sec-head">
    <h2 id="ar-h" class="h2">全部 ${rows.length} 篇</h2>
    <p class="sec-lede">依年份排列，最新的在前。每篇都連到原刊頁面。英文篇如果有日文標題，一起列出。署名職銜只在改變的那一篇標出。可以搜尋標題，或依語言、主題篩選；主題是本站依標題整理的示意分組。</p>
  </div>
  <p class="search"><label for="q">搜尋標題</label><input id="q" type="search" placeholder="例如：國防、罷免、Taiwan" autocomplete="off"></p>
  <div class="filter" role="group" aria-label="依語言篩選">
    <button type="button" class="f-btn" data-filter="all" aria-pressed="true">全部 ${rows.length}</button>
    <button type="button" class="f-btn" data-filter="zh" aria-pressed="false">中文 ${nZh}</button>
    <button type="button" class="f-btn" data-filter="en" aria-pressed="false">英文 ${nEn}</button>
  </div>
  <div class="filter filter-t" role="group" aria-label="依主題篩選中文文章">
    <span class="filter-k">中文文章的主題 ${SAMPLE()}</span>
    <button type="button" class="t-btn" data-topic="all" aria-pressed="true">全部主題</button>
    ${[...TOPICS, OTHER].map((t) => `<button type="button" class="t-btn" data-topic="${t.id}" aria-pressed="false">${t.zh} ${rows.filter((r) => r.lang === 'zh' && r.topic && r.topic.id === t.id).length}</button>`).join('')}
  </div>
  <p class="ar-count" aria-live="polite"></p>
  <div class="ar">${archive}</div>
</section>

<section class="sec guests" id="guests" aria-labelledby="guests-h">
  <div class="sec-head">
    <h2 id="guests-h" class="h2">客座作者</h2>
    <p class="sec-lede">2024 年 2 月，銳傳媒刊出「福和會論壇」系列 7 篇，每篇一位作者。2025 年 10 月，自由時報刊出蕭錫惠 1 篇。職銜照各篇署名刊出。</p>
  </div>
  <div class="table-wrap"><table class="g-table"><thead><tr><th scope="col">作者</th><th scope="col">署名職銜</th><th scope="col">篇名</th><th scope="col">刊出</th></tr></thead><tbody>${guestRows}</tbody></table></div>
  <p class="muted small">另有 ${facts.manual} 篇的作者還要人工確認，本會網站上的舊文與 PDF 也沒有列入。</p>
</section>
${press()}
</main>
${footer()}
</body>
</html>
`;
  writeFileSync(new URL('writer.html', OUT), html);
}
// Group records into runs of the same role text, by date.
function eras(recs, key) {
  const m = new Map();
  for (const r of recs) { const k = key(r) ?? ''; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
  return [...m].map(([role, rs]) => {
    const ds = rs.map((r) => r.date).sort();
    return { role: role || null, from: ds[0], to: ds.at(-1), n: rs.length, recs: rs };
  }).sort((a, b) => a.from.localeCompare(b.from));
}

// ---- English home --------------------------------------------------------
async function english() {
  const rec = (p) => authors.find((a) => a.href === p.href);
  const enRows = en.map((p) => { const r = rec(p); return { ...p, author: r?.status === 'ok' ? r.author : null, role: r?.status === 'ok' ? r.role : null, date: (r?.status === 'ok' && r.date) || p.date }; });
  enRows.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const yrs = byYear(enRows);
  const nameEn = (a) => (a === '林逸民' ? 'Tommy Y. Lin' : a);
  const outlet = (p) => OUTLET_EN[p.host] || ({ 'taipeitimes.com': 'Taipei Times', 'thediplomat.com': 'The Diplomat', 'www.defensenews.com': 'Defense News' })[p.host] || (p.kind === 'pdf' ? 'FRA Taiwan site (PDF)' : p.host);
  const list = [...yrs].map(([y, rs]) => `<section class="en-year" aria-labelledby="y-${y}"><h3 class="en-y" id="y-${y}">${y}</h3><ol>${rs.map((p) => `<li><time datetime="${p.date || ''}">${p.date ? enDate(p.date) : 'No date'}</time>${pieceLink(p, esc(p.title), 'en-t')}<span class="en-o">${esc(outlet(p))}${p.author ? `. By ${esc(nameEn(p.author))}` : ''}</span></li>`).join('')}</ol></section>`).join('');
  const bio = bullets(linBio.en.body);
  // The lead is the newest large event that has FRA Taiwan's own English report and its own page.
  const E = evDir(PAGE_EVENT);
  const withEn = EV.filter((e) => e.title.en && e.src.en && e.dir !== PAGE_EVENT);
  const domestic = withEn.filter((e) => !e.intl).slice(0, 4).map((e) => e.dir);
  const intl = withEn.filter((e) => e.intl).slice(0, 5).map((e) => e.dir);
  const col = column({
    lang: 'en', head: 'Opinion <span lang="zh-Hant">福和觀點</span>',
    sub: `${DRAFT} FRA Taiwan’s column. The English pieces run mostly in the Taipei Times.`,
    pic: `<figure class="col-fig"><span class="ht ht-s">${await img('20260224', OPINION_ALT_EN['20260224.jpg'], { w: 640, lazy: false })}</span><figcaption>${DRAFT} Picture printed with the latest piece, from FRA Taiwan’s site.</figcaption></figure>`,
    rows: enRows.slice(0, 5).map((p) => ({ ...p, outlet: `${outlet(p)}${p.author ? `. By ${nameEn(p.author)}` : ''}` })),
    foot: `<a class="btn btn-ghost" href="#archive">All ${enRows.length} English pieces</a>`,
  });
  const html = `${head({ lang: 'en', title: 'FRA Taiwan | Events, opinion and a daily news brief', desc: `FRA Taiwan has held ${facts.events} events since ${facts.firstEvent.slice(0, 4)}: forums, lectures, civil defense exercises and international exchanges. Its opinion column has ${facts.en} pieces in English.`, page: 'en' })}
${masthead({ lang: 'en' })}
${nav('en.html', { lang: 'en' })}
<main id="main">
<p class="draft-note">${DRAFT} The English headings and notes on this page are a design draft. They are not FRA Taiwan’s own text and not a checked translation. Event titles and reports, opinion titles, bylines, the slogan and the bio are FRA Taiwan’s own.</p>
<div class="front">
<article class="lead lead-x" aria-labelledby="lead-h">
  <div class="lead-main">
    <p class="kicker">Event report <time datetime="${E.date}">${d8(E.date).getUTCDate()}</time>–<time datetime="${shared.event.dateEnd}">${enDate(shared.event.dateEnd)}</time></p>
    <h2 id="lead-h" class="en-h1">${esc(E.title.en)}</h2>
    <figure class="lead-photo">${await img('20250426_31', NEWS_ALT['20250426_31'].en, { w: 640, big: 1600, lazy: false, sizes: '(min-width: 1181px) 880px, 100vw' })}</figure>
    <div class="lead-body">
      <div class="lead-text">${E.src.en.paras.slice(0, 2).map((p) => `<p>${esc(plain(p))}</p>`).join('')}</div>
      <div class="lead-meta">
        <a class="btn" href="${pageHref('en')}">Read the report: ${TX.en.page(shared.event.gallery.length, shared.event.links.length)}</a>
        <p class="lead-rel">${DRAFT} The 2026 exercise ran from 11 to 13 April 2026 in Zhongliao, Nantou. Its report is in TW Mandarin only so far: <a href="index.html" hreflang="zh-Hant" lang="zh-Hant">${esc(evDir(LEAD_EVENT).title['zh-tw'])}</a>.</p>
      </div>
    </div>
  </div>
</article>
${col}
</div>

${await eventsSection('en', domestic, intl, `${DRAFT} Forums, lectures and civil defense exercises in Taiwan, and exchanges with Japan and the United States. These are the most recent events that have FRA Taiwan’s own report in English. In this concept only one event has its own page.`)}

${eventRecord('en', {
    head: `${facts.events} events since December ${facts.firstEvent.slice(0, 4)}`,
    lede: `${DRAFT} Each mark is one event, in date order from left to right. A black mark is an event in Taiwan. A white mark is an international exchange. The red mark is the latest one. ${facts.events - facts.intl} were in Taiwan and ${facts.intl} were international.`,
  })}

<div class="sec en-split">
  <section id="archive" class="en-archive" aria-labelledby="ar-h">
    <h2 id="ar-h" class="h2">All ${enRows.length} English pieces</h2>
    <p class="sec-lede">${DRAFT} Newest first. Each title links to the page where it was printed.</p>
    ${list}
  </section>
  <aside id="writer" class="en-writer" aria-labelledby="wr-h">
    <h2 id="wr-h" class="h2">The main writer</h2>
    <p class="en-wname">${esc(linBio.en.frontMatter.name)} <span lang="zh-Hant">林逸民</span></p>
    <p class="en-wrole">${esc(linBio.en.frontMatter.role)}</p>
    <ul class="en-bio">${bio.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
    <p class="muted small">Source: FRA Taiwan’s “About” page.</p>
    <p class="en-wn">${DRAFT} ${facts.lin} pieces by him, in all languages, out of ${facts.ok} with a known writer.</p>
    <a class="btn btn-ghost" href="writer.html" hreflang="zh-Hant">His full list and roles <span lang="zh-Hant">（中文頁）</span></a>
  </aside>
</div>
${about('en')}
${press('en')}
</main>
${footer({ lang: 'en' })}
</body>
</html>
`;
  writeFileSync(new URL('en.html', OUT), html);
}

// ---- Japanese page (one sample page) ---------------------------------------
async function japanese() {
  const rows = ja.filter((p) => p.date && p.kind === 'external').sort((a, b) => b.date.localeCompare(a.date));
  const outlet = (p) => OUTLET_EN[p.host] || ({ 'taipeitimes.com': 'Taipei Times', 'thediplomat.com': 'The Diplomat', 'www.defensenews.com': 'Defense News' })[p.host] || p.host;
  const E = evDir(PAGE_EVENT);
  const withJa = EV.filter((e) => e.title.ja && e.src.ja && e.dir !== PAGE_EVENT);
  const domestic = withJa.filter((e) => !e.intl).slice(0, 4).map((e) => e.dir);
  const intl = withJa.filter((e) => e.intl).slice(0, 5).map((e) => e.dir);
  const col = column({
    lang: 'ja', head: '論評 <span lang="zh-Hant">福和觀點</span>',
    sub: `${SAMPLE()} 福和会の論評コラムです。本会サイトには、日本語のタイトルがついた論評が ${facts.ja} 本あります。各タイトルは英語の原文につながります。`,
    pic: `<figure class="col-fig"><span class="ht ht-s">${await img('20260224', '机で書きものをする女性と、その後ろで書類を読む二人の男性を描いたイラスト。部屋には本と地図が並んでいる。', { w: 640, lazy: false })}</span><figcaption>${SAMPLE()} 最新の論評の挿絵。本会サイトより。</figcaption></figure>`,
    rows: rows.slice(0, 6).map((p) => ({ ...p, outlet: outlet(p), outletLang: 'en' })),
    foot: '',
  });
  const html = `${head({ lang: 'ja', title: '福和会｜活動と論評（日本語版の見本）', desc: `福和会は${facts.firstEvent.slice(0, 4)}年の設立から ${facts.events} 回の活動を行いました。日本語のタイトルがついた論評は ${facts.ja} 本あります。`, ja: true, page: 'ja' })}
${masthead({ lang: 'ja' })}
${nav('ja.html', { lang: 'ja' })}
<main id="main">
<p class="draft-note">${SAMPLE()} このページは日本語版の見本です。見出しと説明文は仮の文章です。活動のタイトルと報告、論評のタイトル、スローガンは本会サイトの日本語版から引用しています。</p>
<div class="front">
<article class="lead lead-x" aria-labelledby="lead-h">
  <div class="lead-main">
    <p class="kicker">活動報告　<time datetime="${E.date}">${jaDate(E.date)}</time>〜<time datetime="${shared.event.dateEnd}">${d8(shared.event.dateEnd).getUTCDate()}日</time></p>
    <h2 id="lead-h" class="ja-h1">${esc(E.title.ja)}</h2>
    <figure class="lead-photo">${await img('20250426_31', NEWS_ALT['20250426_31'].ja, { w: 640, big: 1600, lazy: false, sizes: '(min-width: 1181px) 880px, 100vw' })}</figure>
    <div class="lead-body">
      <div class="lead-text">${E.src.ja.paras.slice(0, 2).map((p) => `<p>${esc(plain(p))}</p>`).join('')}</div>
      <div class="lead-meta">
        <a class="btn" href="${pageHref('ja')}">報告を読む（${TX.ja.page(shared.event.gallery.length, shared.event.links.length)}）</a>
        <p class="lead-rel">${SAMPLE()} 2026年の訓練は4月11日から13日まで南投県中寮で行われました。報告はまだ台湾華語のみです：<a href="index.html" hreflang="zh-Hant" lang="zh-Hant">${esc(evDir(LEAD_EVENT).title['zh-tw'])}</a></p>
      </div>
    </div>
  </div>
</article>
${col}
</div>

${await eventsSection('ja', domestic, intl, `${SAMPLE()} 台湾国内のフォーラム、講演会、民間防衛訓練と、日本や米国との交流です。本会の日本語の報告がある活動のうち、新しいものを並べました。この案では、活動のページは一つだけ作っています。`)}

${eventRecord('ja', {
    head: `${facts.firstEvent.slice(0, 4)}年12月の設立から、活動 ${facts.events} 回`,
    lede: `${SAMPLE()} 一つの印が一回の活動で、日付の順に左から並んでいます。黒は台湾国内の活動、白は国際交流、赤は最新の活動です。国内が ${facts.events - facts.intl} 回、国際交流が ${facts.intl} 回です。`,
  })}

<section class="sec ja-contact" id="contact" aria-labelledby="contact-h">
  <h2 id="contact-h" class="h2">お問い合わせ</h2>
  <p class="sec-lede">取材や交流のご相談は、メールでお寄せください。${SAMPLE()}</p>
  <p><a class="btn" href="mailto:fratwn2018@gmail.com">fratwn2018@gmail.com</a></p>
</section>
</main>
${footer({ lang: 'ja' })}
</body>
</html>
`;
  writeFileSync(new URL('ja.html', OUT), html);
}

// ---- Event page ----------------------------------------------------------
async function event() {
  const ev = shared.event;
  const T = ev.text;
  const drop = new Set(ev.links.map((l) => l.source));
  const paras = (body, lang) => body.split('\n\n').map((s) => s.trim()).filter((s) => s && !drop.has(s) && !/^(Focus Taiwan|ICRT|Taipei Times|Taiwan News):/.test(s)).map((s) => `<p>${esc(s)}</p>`).join('');
  const photos = (await Promise.all(ev.gallery.map(async (g, k) => {
    const base = g.replace('.jpg', '');
    const m = await size(`${base}-1600.webp`);
    return `<li><button type="button" class="ph" data-full="images/${base}-1600.webp" data-w="${m.width}" data-h="${m.height}" data-n="${k + 1}" aria-label="放大第 ${k + 1} 張：${esc(EVENT_ALT[g])}">${await img(base, EVENT_ALT[g], { w: 640, lazy: k >= 40 })}</button></li>`;
  }))).join('');
  const links = ev.links.map((l) => `<li><a href="${esc(l.url)}" rel="noopener">${esc(l.source)}</a><span>${esc(new URL(l.url).host.replace(/^www\./, ''))}</span></li>`).join('');
  const html = `${head({ lang: 'zh-Hant', title: `${T['zh-tw'].frontMatter.title}｜福和會`, desc: T['zh-tw'].frontMatter.summary, ja: true, page: 'event' })}
${masthead({ compact: true })}
${nav('index.html#events')}
<main id="main">
<article class="ev">
<header class="ev-head">
  <p class="kicker">本會活動　<time datetime="${ev.date}">${ev.date.replaceAll('-', '.')}</time>–<time datetime="${ev.dateEnd}">${ev.dateEnd.slice(5).replace('-', '.')}</time></p>
  <h1 class="ev-h1">${wb(T['zh-tw'].frontMatter.title)}</h1>
  <p class="ev-alt"><span lang="ja">${esc(T.ja.frontMatter.title)}</span><span lang="en">${esc(T.en.frontMatter.title)}</span></p>
</header>
<figure class="ev-hero">${await img('20250426_31', EVENT_ALT['20250426_31.jpg'], { w: 640, big: 1600, lazy: false, sizes: '(min-width: 1440px) 1296px, 100vw' })}<figcaption>${esc(EVENT_ALT['20250426_31.jpg'])}</figcaption></figure>
<div class="ev-body">
  <div class="ev-zh">${paras(T['zh-tw'].body)}</div>
  <aside class="ev-side">
    <section aria-labelledby="media-h"><h2 id="media-h" class="side-h">媒體報導 ${ev.links.length} 則</h2><ol class="media">${links}</ol></section>
  </aside>
</div>
<div class="ev-trans">
  <section lang="ja" aria-labelledby="ja-h"><h2 id="ja-h" class="side-h">日本語</h2>${paras(T.ja.body)}</section>
  <section lang="en" aria-labelledby="en-h"><h2 id="en-h" class="side-h">English</h2>${paras(T.en.body)}</section>
</div>
<section class="gal" aria-labelledby="gal-h">
  <h2 id="gal-h" class="h2">照片 ${ev.gallery.length} 張</h2>
  <p class="sec-lede">點一下照片可以放大。放大後可以用左右鍵換照片，按 Esc 關閉。</p>
  <ul class="gal-grid">${photos}</ul>
</section>
</article>
<dialog class="lb" aria-label="照片放大檢視">
  <figure class="lb-fig"><img class="lb-img" src="images/${ev.gallery[0].replace('.jpg', '')}-1600.webp" width="1600" height="1200" alt="" loading="lazy"><figcaption class="lb-cap"></figcaption></figure>
  <div class="lb-bar"><button type="button" class="lb-prev">上一張</button><span class="lb-n" aria-live="polite"></span><button type="button" class="lb-next">下一張</button><button type="button" class="lb-close">關閉</button></div>
</dialog>
</main>
${footer()}
</body>
</html>
`;
  writeFileSync(new URL('event.html', OUT), html);
}

// ---- Day page ------------------------------------------------------------
async function day() {
  const D = shared.day;
  const areas = [...new Set(D.items.map((i) => i.area))];
  const cols = areas.map((a, k) => {
    const its = D.items.filter((i) => i.area === a);
    const regions = [...new Set(its.map((i) => i.region))];
    return `<section class="day-area" id="area-${k + 1}" aria-labelledby="area-h-${k + 1}"><h2 class="day-h" id="area-h-${k + 1}">${a}<span>${its.length} 則</span></h2>${regions.map((r) => `<h3 class="day-r">${esc(r)}</h3><ul class="day-list">${its.filter((i) => i.region === r).map((i) => `<li><p>${esc(i.text)}</p><a href="${esc(i.href)}" rel="noopener">原文<span class="src">Reuters</span><span class="sr">：${esc(i.text)}</span></a></li>`).join('')}</ul>`).join('')}</section>`;
  }).join('');
  const html = `${head({ lang: 'zh-Hant', title: `十分鐘知天下 ${D.date}｜福和會`, desc: `福和會每日國際新聞摘要，${zhLong(D.date)}，${D.items.length} 則。`, page: 'day' })}
${masthead({ compact: true })}
${nav('day.html')}
<main id="main">
<header class="day-head">
  <div>
    <p class="kicker">十分鐘知天下　每日國際新聞摘要</p>
    <h1 class="day-h1"><time datetime="${D.date}">${zhLong(D.date)}</time><span class="day-wd">星期${WD[d8(D.date).getUTCDay()]}</span></h1>
  </div>
  <dl class="day-facts">
    <div><dt>這一天</dt><dd>${D.items.length} 則</dd></div>
    <div><dt>分區</dt><dd>${areas.length} 區</dd></div>
    <div><dt>存檔</dt><dd>${num(facts.days)} 天</dd></div>
  </dl>
  <nav class="day-jump" aria-label="跳到分區"><ul>${areas.map((a, k) => `<li><a href="#area-${k + 1}">${a}</a></li>`).join('')}</ul></nav>
</header>
<p class="day-note">每則一句話，連到外電原文。本日 ${D.items.length} 則都出自 Reuters。</p>
<div class="day-grid">${cols}</div>
</main>
${footer()}
</body>
</html>
`;
  writeFileSync(new URL('day.html', OUT), html);
}

await home();
await writer();
await english();
await japanese();
await event();
await day();
console.log('wrote 6 pages');
