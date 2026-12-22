// docs/concepts/bridge/build/build.mjs
// Writes the six pages of the 橋樑 (The Bridge) concept from the real content.
//   node docs/concepts/bridge/build/build.mjs
// Content comes from docs/concepts/data/shared.json and src/content/events/. The
// pages do not load any data at run time: this script copies it into the HTML.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DATA = JSON.parse(await readFile(fileURLToPath(new URL('../../data/shared.json', import.meta.url)), 'utf8'));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LANG = { zh: 'zh-Hant', ja: 'ja', en: 'en' };
const KEY = { zh: 'zh-tw', ja: 'ja', en: 'en' };

// ---------------------------------------------------------------- images
const dims = {};
async function dimsOf(base) {
  if (dims[base]) return dims[base];
  const a = await sharp(join(ROOT, 'images', `${base}-640.webp`)).metadata();
  const b = await sharp(join(ROOT, 'images', `${base}-1600.webp`)).metadata();
  return (dims[base] = { w: a.width, h: a.height, W: b.width });
}
async function pic(file, alt, { sizes = '100vw', eager = false, lazy = false, cls = '' } = {}) {
  const base = file.replace(/\.\w+$/, '');
  const d = await dimsOf(base);
  return `<img class="${cls}" src="images/${base}-640.webp" srcset="images/${base}-640.webp ${d.w}w, images/${base}-1600.webp ${d.W}w" sizes="${sizes}" width="${d.w}" height="${d.h}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ''}${lazy ? ' loading="lazy"' : ''} decoding="async">`;
}

// ---------------------------------------------------------------- shared words
const ev = Object.fromEntries(DATA.events.map((e) => [e.dir, e]));
const fmt = (iso) => iso.replaceAll('-', '.');
const MISSING = {
  zh: '譯文未備',
  ja: '翻訳なし',
  en: 'Not translated',
};
const TAG = { zh: '台灣華語', ja: '日本語', en: 'English' };
// New Japanese and English copy written for this design is a draft, not FRA's
// text. It carries this mark on the page.
const DRAFT = { zh: '示意', ja: '示意・文案', en: '<span lang="zh-Hant">示意</span> · draft' };
const draft = (k) => `<span class="draft" lang="${LANG[k]}">${DRAFT[k]}</span>`;

// One block of text in one language. If the text is missing, show the
// TW Mandarin original under lang="zh-Hant" with a dashed "broken arch" note.
function cell(l, text, zhFallback, { tag = 'p', cls = '' } = {}) {
  if (text) return `<${tag} class="${cls}" lang="${LANG[l]}">${text}</${tag}>`;
  return `<div class="missing ${cls}-missing"><span class="missing-note" lang="${LANG[l]}">${MISSING[l]}</span>${zhFallback ? `<${tag} class="${cls} is-fallback" lang="zh-Hant">${zhFallback}</${tag}>` : ''}</div>`;
}

// A small arch glyph, used as the bridge between a title and its translations.
const glyph = (cls = '') => `<svg class="glyph ${cls}" viewBox="0 0 60 22" aria-hidden="true" focusable="false"><path d="M2 21 Q30 -12 58 21" /></svg>`;

// The wordmark: one line arches from 福和 to FRA.
const wordmark = (label) => `<svg class="wordmark" viewBox="0 0 312 120" role="img" aria-label="${esc(label)}"><path class="wm-arch" d="M28 58 C 80 -6, 200 -6, 250 58"/><text x="0" y="108" class="wm-zh">福和會</text><text x="172" y="108" class="wm-en">FRA</text></svg>`;

// Each page shows one language. Browser translation covers the rest.
const HOME = { zh: 'index.html', en: 'en.html', ja: 'ja.html' };
// Pick the text for the page language.
const L = (l, t) => t[l];
// The draft mark, for every Japanese or English sentence written for this design.
const dr = (l) => (l === 'zh' ? '' : draft(l));

// Section head: the title in the page language, then an arch or a short rule.
function head(id, l, t, { level = 2 } = {}) {
  return `<header class="sec-head" id="${id}-title">
  <h${level} lang="${LANG[l]}">${t[l]}</h${level}>
  ${['timeline', 'map'].includes(id) ? glyph('sec-glyph') : '<span class="sec-rule" aria-hidden="true"></span>'}
</header>`;
}

// ---------------------------------------------------------------- chrome
const NAV = {
  en: [
    ['en.html#partners', 'Partners'],
    ['en.html#timeline', 'Exchanges'],
    ['japan.html', 'FRA and Japan'],
    ['event.html', 'Events'],
    ['day.html', 'Daily world news'],
    ['en.html#contact', 'Contact'],
  ],
  zh: [
    ['index.html#partners', '交流夥伴'],
    ['index.html#timeline', '交流年表'],
    ['japan.html', '福和會與日本'],
    ['event.html', '活動紀錄'],
    ['day.html', '十分鐘知天下'],
    ['index.html#contact', '合作聯絡'],
  ],
  ja: [
    ['ja.html#partners', '交流先'],
    ['ja.html#timeline', '交流年表'],
    ['japan.html', '福和会と日本'],
    ['event.html', '活動記録'],
    ['day.html', '十分鐘知天下'],
    ['ja.html#contact', 'お問い合わせ'],
  ],
};

// The language switch. On a home page each item opens that language's home.
// The other pages exist in TW Mandarin only: 中文 marks the page itself, and
// English and 日本語 open the home page in that language.
function langSwitch(l, file) {
  const homePage = Object.values(HOME).includes(file);
  const items = [['zh', '中文'], ['en', 'English'], ['ja', '日本語']].map(([k, label]) => {
    const href = homePage || k !== 'zh' ? HOME[k] : file;
    return `<li><a href="${href}" lang="${LANG[k]}" hreflang="${LANG[k]}"${k === l ? ' aria-current="true"' : ''}>${label}</a></li>`;
  }).join('');
  return `<ul class="lang-switch" aria-label="${L(l, { zh: '語言', ja: '言語', en: 'Language' })}">${items}</ul>`;
}

function header(l, current, file) {
  const items = NAV[l].map(([href, label]) => `<li><a href="${href}"${href === current ? ' aria-current="page"' : ''}>${label}</a></li>`).join('');
  return `<a class="skip" href="#main">${L(l, { zh: '跳到主要內容', ja: '本文へ移動', en: 'Skip to main content' })}</a>
<header class="site-head">
  <div class="wrap head-row">
    <a class="brand" href="${HOME[l]}">${wordmark(L(l, { zh: '福和會 FRA Taiwan 首頁', ja: '福和会 FRA Taiwan ホーム', en: 'FRA Taiwan home' }))}</a>
    <nav class="site-nav" aria-label="${L(l, { zh: '主選單', ja: 'メインメニュー', en: 'Main menu' })}"><ul>${items}</ul></nav>
    <a class="head-cta" href="${HOME[l]}#contact" lang="${LANG[l]}">${L(l, { zh: '合作聯絡', ja: 'お問い合わせ', en: 'Contact' })}</a>
    ${langSwitch(l, file)}
  </div>
</header>`;
}

function footer(l) {
  const T = (t) => L(l, t);
  return `<footer class="site-foot">
  <div class="wrap foot-grid">
    <div class="foot-logo">
      <p class="foot-label">${T({ zh: '標誌提案', ja: 'ロゴ案', en: 'Logo idea' })}</p>
      ${wordmark(T({ zh: '標誌提案：福和會與 FRA 之間的一道拱線', ja: 'ロゴ案：福和会と FRA を結ぶ一本の弧', en: 'Logo idea: one arch between 福和會 and FRA' }))}
      <p class="foot-note">${dr(l)}${T({ zh: '一道拱線，從福和到 FRA。', ja: '福和から FRA へ、一本の弧。', en: 'One arch, from 福和 to FRA.' })}</p>
    </div>
    <div class="foot-logo foot-current">
      <p class="foot-label">${T({ zh: '現行標誌也適用', ja: '現行ロゴでも使えます', en: 'The current logo also fits' })}</p>
      <img src="images/FRAlogo-200.webp" width="200" height="205" alt="${T({ zh: '福和會現行標誌：地球與台灣', ja: '福和会の現行ロゴ：地球と台湾', en: 'The current FRA logo: a globe and Taiwan' })}">
      <p class="foot-note">${dr(l)}${T({ zh: '拱線是頁面的圖形，不是標誌的一部分。換回現行標誌，版面不變。', ja: '弧はページの図形で、ロゴの一部ではありません。現行ロゴに戻しても、レイアウトは変わりません。', en: 'The arch is a page graphic, not part of the logo. With the current logo, the layout stays the same.' })}</p>
    </div>
    <div class="foot-meta">
      <p lang="${LANG[l]}">${T({ zh: '社團法人福和會', ja: '社団法人 福和会', en: 'Formosa Republican Association' })}</p>
      <ul class="foot-social">
        <li><a href="https://www.facebook.com/FansOfFormosaRepublicanAssociation" lang="en">Facebook</a></li>
        <li><a href="https://x.com/FRA_Taiwan" lang="en">X</a></li>
      </ul>
      <p class="foot-concept">${T({ zh: '設計概念「橋樑」，2026 年', ja: 'デザイン案「橋樑」、2026年', en: 'Design concept “The Bridge”, 2026' })}</p>
      <p class="foot-draft">${dr(l)}${T({ zh: '日文與英文頁面的標題、選單、標籤與說明，是本設計案的草稿（示意），不是本會的文字。', ja: '日本語ページの見出し・メニュー・ラベル・説明は、このデザイン案の下書きで、福和会の文章ではありません。', en: 'Headings, menus, labels and notes on the English page are drafts for this design, not FRA’s text.' })}</p>
    </div>
  </div>
</footer>`;
}

const FONTS = 'https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@400;600;700&family=Shippori+Mincho:wght@400;600;700&family=Spectral:ital,wght@0,300;0,400;0,600;1,400&display=swap';

function page({ l, file, title, desc, body, current, cls = '' }) {
  return `<!doctype html>
<html lang="${LANG[l]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="assets/bridge.css">
<script src="assets/bridge.js" defer></script>
</head>
<body class="${cls}">
${header(l, current ?? file, file)}
<main id="main">
${body}
</main>
${footer(l)}
</body>
</html>
`;
}

// ---------------------------------------------------------------- exchanges
// The records of exchange with other countries, from src/content/events/.
// side "out": held abroad. side "tw": held in Taiwan with a partner country.
const COUNTRY = {
  jp: { zh: '日本', ja: '日本', en: 'Japan', km: 2100 },
  us: { zh: '美國', ja: '米国', en: 'United States', km: 12600 },
  au: { zh: '澳洲', ja: 'オーストラリア', en: 'Australia', km: 7300 },
  kr: { zh: '韓國', ja: '韓国', en: 'South Korea', km: 1500 },
  ph: { zh: '菲律賓', ja: 'フィリピン', en: 'Philippines', km: 1200 },
  nl: { zh: '荷蘭', ja: 'オランダ', en: 'Netherlands', km: 9400 },
  ca: { zh: '加拿大', ja: 'カナダ', en: 'Canada', km: 12100 },
  ua: { zh: '烏克蘭', ja: 'ウクライナ', en: 'Ukraine', km: 8200 },
};
const EX = [
  ['20190227', 'out', ['us']],
  ['20190831', 'out', ['jp']],
  ['20191214', 'tw', ['jp', 'us']],
  ['20200428', 'out', ['jp']],
  ['20210208', 'out', ['jp']],
  ['20210219', 'tw', ['au']],
  ['20210613', 'out', ['jp']],
  ['20210625', 'out', ['jp']],
  ['20220127', 'out', ['jp']],
  ['20220302', 'tw', ['us']],
  ['20220820', 'tw', ['jp']],
  ['20230824', 'out', ['jp']],
  ['20240413', 'tw', ['us']],
  ['20240521', 'tw', ['us']],
  ['20240712', 'out', ['jp']],
  ['20250106', 'tw', ['us']],
  ['20250426', 'tw', ['jp', 'nl', 'ca', 'ua']],
  ['20251018-2', 'tw', ['us']],
  ['20260411', 'tw', ['us', 'jp', 'kr', 'ph']],
].map(([dir, side, cc]) => ({ dir, side, cc, e: ev[dir] }));
const countOf = (c) => EX.filter((x) => x.cc.includes(c)).length;

// Short labels drawn on the arch chart. Real event names, shortened.
const ANNOT = {
  '20190227': { zh: 'CPAC 2019', ja: 'CPAC 2019' },
  '20190831': { zh: 'J-CPAC 2019', ja: 'J-CPAC 2019' },
  '20230824': { zh: '訪日 2023', ja: '訪日団 2023' },
  '20240521': { zh: '龐培歐演講', ja: 'ポンペオ講演' },
  '20250426': { zh: '民防聯合演訓', ja: '民間防衛合同訓練' },
  '20260411': { zh: '民主之盾論壇', ja: '「民主之盾」フォーラム' },
};

// Exchanges in time order, numbered 1…n. The chart and the rows share the number.
const EXS = EX.slice().sort((a, b) => a.e.date.localeCompare(b.e.date));
const exNo = (dir) => EXS.findIndex((x) => x.dir === dir) + 1;
const exTitle = (x, l) => x.e.title[KEY[l]] || x.e.title['zh-tw'];

// One slot per exchange, grouped by year, so arches never overlap. Each arch
// is low and wide, like a bridge span: its height shows the distance to the
// farthest partner country (Japan lowest, the USA highest), and it is always
// at least twice as wide as it is tall.
const SHORT = {
  zh: { jp: '日本', us: '美國', au: '澳洲', kr: '韓國', ph: '菲律賓', nl: '荷蘭', ca: '加拿大', ua: '烏克蘭' },
  ja: { jp: '日本', us: '米国', au: '豪州', kr: '韓国', ph: '比国', nl: '蘭', ca: '加', ua: '宇' },
  en: { jp: 'Japan', us: 'US', au: 'Australia', kr: 'Korea', ph: 'Philippines', nl: 'NL', ca: 'Canada', ua: 'Ukraine' },
};
function archChart(l) {
  const W = 1320, H = 196, AX = 96, PAD = 40, G = 44;
  const years = [...new Set(EXS.map((x) => x.e.date.slice(0, 4)))];
  const S = (W - 2 * PAD - 60 - (years.length - 1) * G) / (EXS.length - 1);
  const hw = S / 2 - 1.5;
  const hOf = (km) => 9 + Math.sqrt(km / 12600) * 13;
  let x = PAD + 30, prev = null;
  const xs = EXS.map((e) => { const y = e.e.date.slice(0, 4); if (prev && y !== prev) x += G; if (prev) x += S; prev = y; return x; });
  const band = years.map((y) => {
    const idx = EXS.map((e, i) => [e, i]).filter(([e]) => e.e.date.startsWith(y)).map(([, i]) => xs[i]);
    return { y, a: Math.min(...idx) - hw - 6, b: Math.max(...idx) + hw + 6 };
  });
  const yearsSvg = band.map((b, i) => `${i ? `<line class="ax-grid" x1="${(b.a - G / 2 + 6).toFixed(1)}" x2="${(b.a - G / 2 + 6).toFixed(1)}" y1="${AX - 52}" y2="${AX + 62}"/>` : ''}<text class="ax-year" x="${((b.a + b.b) / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle">${b.y}</text>`).join('');
  const cname = (c) => COUNTRY[c][l];
  const arches = EXS.map((e, i) => {
    const cx = xs[i];
    const h = Math.max(...e.cc.map((c) => hOf(COUNTRY[c].km)));
    const up = e.side === 'out';
    const n = i + 1;
    const label = l === 'en'
      ? `${n}. ${e.e.date.replaceAll('-', '.')} ${exTitle(e, l)} (${e.cc.map(cname).join(', ')})`
      : `${n}. ${e.e.date.replaceAll('-', '.')} ${exTitle(e, l)}（${e.cc.map(cname).join(l === 'ja' ? '・' : '、')}）`;
    const who = e.cc.length > 1 ? L(l, { zh: `${e.cc.length} 國`, ja: `${e.cc.length}か国`, en: `${e.cc.length} nations` }) : SHORT[l][e.cc[0]];
    // Number on the far side of the line, place under or over the arch.
    const yN = up ? AX + 21 : AX - 10;
    const yW = up ? AX - h - 10 : AX + h + 21;
    return `<g class="arch arch-${e.side}" data-ex="${e.dir}" tabindex="${i === EXS.length - 1 ? 0 : -1}" role="link" aria-label="${esc(label)}"><rect class="arch-hit" x="${(cx - S / 2).toFixed(1)}" y="${up ? AX - h - 26 : AX - 24}" width="${S.toFixed(1)}" height="${(h + 50).toFixed(1)}"/><path d="M${(cx - hw).toFixed(1)} ${AX} Q${cx.toFixed(1)} ${(up ? AX - 2 * h : AX + 2 * h).toFixed(1)} ${(cx + hw).toFixed(1)} ${AX}"/><line class="arch-hang" x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${AX}" y2="${(up ? AX - h : AX + h).toFixed(1)}"/><circle cx="${cx.toFixed(1)}" cy="${AX}" r="2.6"/><text class="arch-n" x="${cx.toFixed(1)}" y="${yN}" text-anchor="middle">${n}</text><text class="arch-who" x="${cx.toFixed(1)}" y="${yW.toFixed(1)}" text-anchor="middle">${who}</text></g>`;
  }).join('');
  return `<div class="chart-scroll" tabindex="-1"><svg class="arch-chart" viewBox="0 0 ${W} ${H}" role="group" aria-label="${L(l, { zh: '交流拱線圖', ja: '交流のアーチ図', en: 'Chart of exchanges, one arch each' })}">
<line class="axis" x1="${PAD}" x2="${W - PAD}" y1="${AX}" y2="${AX}"/>${yearsSvg}${arches}
</svg></div>`;
}

function exchangeRows(l, part) {
  let year = '';
  return EX.slice().reverse().filter((x) => (part === 'new' ? x.e.date >= '2024' : x.e.date < '2024')).map((x) => {
    const y = x.e.date.slice(0, 4);
    const yr = y !== year ? `<li class="ex-year" aria-hidden="true">${(year = y)}</li>` : '';
    const where = x.side === 'out'
      ? L(l, { zh: '海外', ja: '海外', en: 'Abroad' })
      : L(l, { zh: '台灣', ja: '台湾', en: 'Taiwan' });
    const cc = x.cc.map((c) => `<span class="cc">${COUNTRY[c][l]}</span>`).join(L(l, { zh: '、', ja: '・', en: ', ' }));
    // A missing translation: the TW Mandarin original, under a dashed line.
    const titles = cell(l, x.e.title[KEY[l]] && esc(x.e.title[KEY[l]]), esc(x.e.title['zh-tw']), { cls: 'ex-t' });
    return `${yr}<li class="ex" id="ex-${x.dir}" data-ex="${x.dir}"><p class="ex-date"><span class="ex-n">${exNo(x.dir)}</span><time datetime="${x.e.date}">${fmt(x.e.date).slice(5)}</time></p><p class="ex-where"><span class="ex-side ex-side-${x.side}">${where}</span> ${cc}</p><div class="ex-titles">${titles}</div></li>`;
  }).join('');
}

// ---------------------------------------------------------------- home
const COAST = JSON.parse(await readFile(join(ROOT, 'build', 'coast.json'), 'utf8'));
const S = DATA.slogan;
const strip = (t) => t.replace(/^【福和觀點】/, '');
// Allowed line breaks inside the slogan lines. The words do not change: the
// function only adds <wbr> where a line may break, and the CSS forbids any
// other break (word-break: keep-all).
const PHRASES = ['台灣與全球', '保守價值的', '台湾と', '世界、', '保守主義', '価値観の', '保守的な価値は', '時代遅れでは'];
const phrase = (t) => {
  let out = t;
  for (const p of PHRASES) out = out.replace(p, `${p}<wbr>`);
  if (out.replace(/<wbr>/g, '') !== t) throw new Error('slogan changed');
  return out;
};

// The three columns under the bridge: FRA's work with its allies in Taiwan,
// the United States and Japan. Every item is a real record from the content.
// Sources are listed in DESIGN.md under "Alliance columns: sources".
// Japanese and English text that FRA has not published carries the draft mark.
const ALLY = [
  {
    id: 'tw',
    name: { zh: '台灣', ja: '台湾', en: 'Taiwan' },
    head: { zh: '在台灣，與盟友同場', ja: '台湾で、各国の友人と', en: 'In Taiwan, with allies' },
    items: [
      { dir: '20260411', when: '2026.04.11',
        title: { ja: '「民主之盾：<wbr>第一列島線の<wbr><span class="nw">全社会</span><wbr><span class="nw">レジリエンス協力」</span><wbr>フォーラム', en: '“Shield of Democracy: Whole-of-Society Resilience in the First Island Chain” forum' },
        line: { zh: '台北晶華酒店。美國、日本、韓國、菲律賓的國防戰略專家同台。', ja: '台北・晶華酒店。米国、日本、韓国、フィリピンの国防戦略の専門家が登壇。', en: 'Regent Taipei. Defense experts from the US, Japan, South Korea and the Philippines.' },
        href: { zh: 'https://www.cna.com.tw/news/aipl/202604110040.aspx' } },
      { dir: '20250426', when: '2025.04.26–27',
        line: { zh: '竹山。日本台灣交流協會台北事務所大橋秀夫主任、荷蘭、加拿大、烏克蘭的來賓到場觀摩。', ja: '竹山。日本、オランダ、カナダ、ウクライナから視察に訪れた。', en: 'Zhushan. Observers came from Japan, the Netherlands, Canada and Ukraine.' },
        href: { zh: 'event.html' } },
      { dir: '20191214', when: '2019.12.14',
        line: { zh: '與日本保守派聯盟共同主辦，美、日、台學者專家與談。', ja: '日本保守連盟（JCU）と共催。米・日・台の専門家が登壇。', en: 'Co-hosted with the Japanese Conservative Union. Speakers from the US, Japan and Taiwan.' },
        href: { zh: 'https://youtu.be/p6qIFo0ohDc' } },
    ],
  },
  {
    id: 'us',
    name: { zh: '美國', ja: '米国', en: 'United States' },
    head: { zh: '與美國，談台美關係', ja: '米国と、台米関係を語る', en: 'With the US, on US–Taiwan ties' },
    items: [
      { dir: '20250106', when: '2025.01.06',
        line: { zh: '美國前國務卿龐培歐，二度為本會來台專題演講。', ja: 'ポンペオ前米国務長官が、福和会のために二度目の来台講演。', en: 'Former Secretary of State Mike Pompeo gave his second keynote for FRA in Taiwan.' },
        href: { zh: 'https://www.cna.com.tw/news/aipl/202501060120.aspx', en: 'https://focustaiwan.tw/politics/202501060007' } },
      { dir: '20240521', when: '2024.05.21',
        line: { zh: '張榮發基金會國際會議廳。龐培歐觀禮總統就職後，為本會演講。', ja: '張榮發基金会 国際会議場。大統領就任式に出席したポンペオ氏が講演。', en: 'Chang Yung-Fa Foundation, Taipei. Pompeo spoke for FRA after the presidential inauguration.' },
        href: { zh: 'https://www.cna.com.tw/news/aipl/202405210155.aspx' } },
      { dir: '20240413', when: '2024.04.13',
        title: { ja: '台湾関係法45周年 福和会フォーラム', en: 'Taiwan Relations Act at 45: FRA forum' },
        line: { zh: '台大公衛學院。美國前國務卿中國政策顧問余茂春以預錄影片演說。', ja: '台湾大学。元米国務長官の中国政策顧問・余茂春氏がビデオで講演。', en: 'National Taiwan University. Miles Yu, former China policy adviser to the Secretary of State, spoke by video.' },
        href: { zh: 'https://www.cna.com.tw/news/aipl/202404130246.aspx' } },
    ],
  },
  {
    id: 'jp',
    name: { zh: '日本', ja: '日本', en: 'Japan' },
    head: { zh: '在日本，與議員和智庫', ja: '日本で、議員とシンクタンクと', en: 'In Japan, with lawmakers and think tanks' },
    items: [
      { dir: '20240712', when: '2024.07.12–15',
        line: { zh: '日本戰略研究論壇主辦，本會協辦並由林逸民理事長率團。前防衛大臣小野寺五典在兵推中扮演首相。', ja: '日本戦略研究フォーラム主催、福和会が共催。小野寺五典・元防衛大臣が首相役を務めた。', en: 'Run by the Japan Forum for Strategic Studies, co-hosted by FRA. Former Defense Minister Itsunori Onodera played the Prime Minister.' },
        href: { zh: 'https://www.cna.com.tw/news/aipl/202407130224.aspx' } },
      { dir: '20230824', when: '2023.08.24–28',
        line: { zh: '京都、滋賀、東京。拜會經濟保障大臣高市早苗與參眾議員。', ja: '京都、滋賀、東京。高市早苗経済安全保障担当大臣と国会議員を訪問。', en: 'Kyoto, Shiga and Tokyo. Meetings with Economic Security Minister Sanae Takaichi and members of the Diet.' },
        href: { zh: 'japan.html#j-20230824' } },
      { dir: '20190831', when: '2019.08.31–09.01',
        line: { zh: '日本保守聯盟邀請，顏慶章理事長率團參加。', ja: '日本保守連盟（JCU）の招待で、顏慶章理事長が代表団を率いた。', en: 'Invited by the Japanese Conservative Union. FRA president Yen (<span lang="zh-Hant">顏慶章</span>) led the delegation.' },
        href: { zh: 'japan.html#j-20190831' } },
    ],
  },
];

function allyCols(l) {
  return ALLY.map((c, i) => {
    const items = c.items.map((it) => {
      const own = ev[it.dir].title[KEY[l]];
      // Own drafts (it.title) may hold <wbr> phrase breaks; FRA titles are escaped.
      const title = own ? esc(own) : (it.title && it.title[l]) || esc(ev[it.dir].title['zh-tw']);
      const href = it.href[l] || it.href.zh;
      const iso = ev[it.dir].date;
      return `<li class="ally-it">
    <p class="ally-when"><time datetime="${iso}">${it.when}</time></p>
    <p class="ally-t"><a href="${esc(href)}" lang="${LANG[l]}">${title}</a></p>
    <p class="ally-line" lang="${LANG[l]}">${it.line[l]}</p>
  </li>`;
    }).join('');
    return `<section class="col ally ally-${c.id}" style="--i:${i}" aria-labelledby="ally-${c.id}">
  <p class="ally-name" lang="${LANG[l]}">${c.name[l]}</p>
  <h2 id="ally-${c.id}" class="ally-h" lang="${LANG[l]}">${c.head[l]}</h2>
  <ol class="ally-list">${l === 'zh' ? '' : `<li class="ally-draft">${draft(l)}</li>`}${items}</ol>
</section>`;
  }).join('');
}

async function home(l) {
  const T = l === 'ja' ? homeJa : l === 'en' ? homeEn : homeZh;
  const hz = S['zh-tw'], hj = S.ja, he = S.en;
  // The slogan in the page language: the bridge line is the h1.
  const slogan = {
    zh: { bridge: phrase(hz.bridge[0]), head: `${hz.headline.emphasis}${hz.headline.separator}${hz.headline.rest}`, values: hz.values.join('・') },
    // Break only after 、: the second phrase stays on one line.
    ja: { bridge: hj.bridge[0].replace(/^(.+?、)(.+)$/, '$1<wbr><span class="nw">$2</span>'), head: `${hj.headline.emphasis}${hj.headline.separator}${hj.headline.rest}`, values: hj.values.join('・') },
    en: { bridge: he.bridge[1], head: he.bridge[0], values: '' },
  }[l];

  const note = {
    zh: '標語、活動名稱與活動內文取自本會網站。日文頁與英文頁裡，本會沒有發布譯文的地方，以台灣華語原文顯示並以虛線標出；標有「示意」的文字是本設計案的草稿。',
    ja: 'スローガン、行事名、行事の本文は福和会のサイトからの引用です。福和会の日本語訳がない箇所は台湾華語の原文を表示し、点線で示します。「示意」と記した文章は、このデザイン案の下書きで、福和会の文章ではありません。',
    en: 'The slogan, event names and event texts come from FRA’s own site. Where FRA has published no English version, the TW Mandarin original is shown with a dashed line. Text marked <span lang="zh-Hant">示意</span> is a draft for this design, not FRA’s text.',
  };

  // Partners by country.
  const P = l === 'ja' ? partnersJa : l === 'en' ? partnersEn : partnersZh;
  const countries = await Promise.all(P.map(async (p, i) => `<article class="country${i === 0 ? ' country-lead' : ''}" aria-labelledby="c-${p.id}">
  <div class="country-name">
    <h3 id="c-${p.id}" lang="${LANG[l]}">${(p.name[l] || '').replace('第一列島線と', '第一列島線と<wbr>').replace('第一島鏈與', '第一島鏈與<wbr>')}</h3>
    <p class="country-km" lang="${LANG[l]}">${p.km}</p>
    <p class="country-count" lang="${LANG[l]}"><span class="num">${p.count}</span> <span>${p.countLabel}</span></p>
  </div>
  <ul class="country-list">${l !== 'zh' ? `<li class="cl-draft">${draft(l)}<span lang="${LANG[l]}">${L(l, { ja: 'この欄の日本語は福和会のサイトの記録をもとにした下書きです。', en: 'The English in this list is a draft based on the records on FRA’s site.' })}</span></li>` : ''}${p.items.map((it) => `<li><p class="cl-who" lang="${LANG[l]}">${it.who}</p><p class="cl-what" lang="${LANG[l]}">${it.what}</p></li>`).join('')}</ul>
  <figure class="country-photo">${await pic(p.photo, p.alt, { sizes: i === 0 ? '(min-width: 900px) 560px, 100vw' : '(min-width: 900px) 420px, 100vw' })}<figcaption lang="${LANG[l]}">${dr(l)}${p.caption}</figcaption></figure>
  ${p.more ? `<p class="country-more" lang="${LANG[l]}">${p.more}</p>` : ''}
</article>`));

  // FRA's opinion columns, in the page language only.
  const enOps = DATA.opinions.en.items, jaOps = DATA.opinions.ja.items, zhOps = DATA.opinions['zh-tw'].items;
  const host = (u) => (new URL(u).hostname.includes('taipeitimes') ? 'Taipei Times' : new URL(u).hostname.includes('ltn') ? L(l, { zh: '自由時報', ja: '自由時報', en: 'Liberty Times' }) : new URL(u).hostname.includes('thediplomat') ? 'The Diplomat' : new URL(u).hostname);
  const ops = l === 'en' ? enOps.slice(0, 3) : l === 'ja' ? jaOps.slice(0, 3) : zhOps.filter((x) => /ltn\.com\.tw/.test(x.href)).slice(0, 3);
  const voices = ops.map((o) => `<li class="voice"><p class="voice-date"><time datetime="${o.date}">${fmt(o.date)}</time></p><a href="${esc(o.href)}" lang="${LANG[l]}"><span class="v-outlet">${host(o.href)}${l === 'ja' && /\(英語\)$/.test(o.title) ? '・記事は英語' : ''}</span><span class="v-title">${esc(strip(o.title).replace(/\s*\(英語\)$/, ''))}</span></a></li>`).join('');

  // People. Names and roles in the page language; a missing role shows the
  // TW Mandarin original under a dashed line.
  const people = DATA.about.people;
  const byName = Object.fromEntries(people.map((p) => [p.text['zh-tw'].frontMatter.name, p]));
  // The en records of 07 and 08 are swapped in the content: 07 holds Maysing
  // Yang (楊黃美幸), 08 holds Yung-hsing Chen (陳永興). Pair them by person.
  const enOf = (p) => {
    const n = p.text['zh-tw'].frontMatter.name;
    if (n === '陳永興') return byName['楊黃美幸'].text.en;
    if (n === '楊黃美幸') return byName['陳永興'].text.en;
    return p.text.en;
  };
  const first = (body) => (body || '').split('\n').map((s) => s.replace(/^- /, '').trim()).filter(Boolean)[0] || '';
  const personCard = (p, big) => {
    const z = p.text['zh-tw'];
    const r = l === 'zh' ? z : l === 'ja' ? p.text.ja : enOf(p);
    const died = p.person.died ? `<p class="p-died" lang="${LANG[l]}">${L(l, { zh: '逝世', ja: '逝去', en: 'Died' })} <time datetime="${p.person.died}">${fmt(p.person.died)}</time></p>` : '';
    const name = r ? r.frontMatter.name : z.frontMatter.name;
    const role = r
      ? `<span lang="${LANG[l]}">${esc(r.frontMatter.role.replace(/ Dr\.$| Prof\.$/, ''))}</span>`
      : `<span class="p-miss" lang="${LANG[l]}">${MISSING[l]}</span><span lang="zh-Hant">${esc(z.frontMatter.role)}</span>`;
    const cred = r && first(r.body) ? first(r.body) : first(z.body);
    const credLang = r && first(r.body) ? LANG[l] : 'zh-Hant';
    return `<li class="person${big ? ' person-big' : ''}">
  <p class="p-name"><span lang="${r ? LANG[l] : 'zh-Hant'}">${esc(name)}</span></p>
  <p class="p-roles">${role}</p>
  ${big ? `<p class="p-cred" lang="${credLang}">${esc(cred)}</p>` : ''}${died}
</li>`;
  };
  const leaders = ['陳彥升', '林逸民'].map((n) => personCard(byName[n], true)).join('');
  const boardList = people.filter((p) => !['陳彥升', '林逸民'].includes(p.text['zh-tw'].frontMatter.name)).map((p) => personCard(p, false));
  const board = boardList.slice(0, 8).join('');
  const boardMore = boardList.slice(8).join('');

  const latestOp = ops[0];
  const nowEv = ev['20250426'].title[KEY[l]];
  const body = `
<section class="hero" aria-labelledby="hero-title">
  <div class="wrap hero-wrap">
    <div class="span" aria-hidden="true">
      <svg class="span-arch" viewBox="0 0 1200 300" preserveAspectRatio="none" focusable="false">
        <path class="span-curve" pathLength="1" d="M0 300 Q600 -260 1200 300"/>
        <line class="span-hanger" x1="400" y1="51.1" x2="400" y2="300"/>
        <line class="span-hanger" x1="800" y1="51.1" x2="800" y2="300"/>
        <line class="span-deck" x1="0" y1="299" x2="1200" y2="299"/>
      </svg>
    </div>
    <div class="span-core span-core-${l}" lang="${LANG[l]}">
      <p class="core-name">${L(l, { zh: '福和會', ja: '福和会', en: 'FRA Taiwan' })}<span class="core-sub">${L(l, { zh: '2018 年 12 月創立', ja: '2018年12月設立', en: 'Formosa Republican Association' })}</span></p>
      <h1 class="bridge-line" id="hero-title">${slogan.bridge}</h1>
      <p class="slogan-head">${slogan.head}${slogan.values ? `<span class="slogan-values">${slogan.values}</span>` : ''}</p>
      <p class="core-act"><a class="btn" href="#timeline">${T.ctaTimeline}</a><a class="btn btn-solid" href="#contact">${T.ctaContact}</a></p>
    </div>
    <div class="tri tri-ally">${allyCols(l)}</div>
    <p class="hero-fact" lang="${LANG[l]}">${dr(l)}${T.fact}</p>
    <p class="hero-note" lang="${LANG[l]}">${dr(l)}${note[l]}</p>
  </div>
</section>

<nav class="now wrap" aria-label="${T.nowLabel}" lang="${LANG[l]}">
  <ul>
    <li><a href="event.html"><span class="now-k">${T.nowEvent}</span><span class="now-v">${l === 'ja' ? esc(nowEv).replace('2025年民間防衛合同訓練', '2025年<wbr>民間防衛<wbr>合同訓練') : esc(nowEv)}</span><span class="now-d">2025.04.26–27</span></a></li>
    <li><a href="day.html"><span class="now-k">${T.nowDayK}</span><span class="now-v">${T.nowDay}</span><span class="now-d">2026.01.10</span></a></li>
    <li><a href="${esc(latestOp.href)}"><span class="now-k">${T.nowOp}</span><span class="now-v">${esc(strip(latestOp.title).replace(/\s*\(英語\)$/, ''))}</span><span class="now-d">${fmt(latestOp.date)}</span></a></li>
  </ul>
</nav>

<section class="sec wrap" id="partners" aria-labelledby="partners-title">
  ${head('partners', l, { zh: '交流夥伴，依國家', ja: '国別の交流先', en: 'Partners, by country' })}
  <p class="lede" lang="${LANG[l]}">${dr(l)}${T.partnersLede}</p>
  <div class="countries">${countries.join('')}</div>
</section>

<section class="sec wrap" id="timeline" aria-labelledby="timeline-title">
  ${head('timeline', l, { zh: '交流年表 2019–2026', ja: '交流年表 2019–2026', en: 'Exchanges, 2019–2026' })}
  <p class="lede" lang="${LANG[l]}">${dr(l)}${T.timelineLede}</p>
  <p class="chart-legend" lang="${LANG[l]}">${dr(l)}<span class="lg-out"><svg viewBox="0 0 30 14" aria-hidden="true"><path d="M2 13 A13 12 0 0 1 28 13"/></svg>${T.legendOut}</span><span class="lg-tw"><svg viewBox="0 0 30 14" aria-hidden="true"><path d="M2 1 A13 12 0 0 0 28 1"/></svg>${T.legendTw}</span><span class="lg-many">${T.legendMany}</span></p>
  ${archChart(l)}
  <p class="chart-cap" lang="${LANG[l]}" aria-live="polite" data-hint=""></p>
  <p class="scroll-hint" lang="${LANG[l]}">${dr(l)}${T.scrollHint}</p>
  <p class="chart-key" lang="${LANG[l]}">${dr(l)}${T.chartKey} ${T.capHint}</p>
  <div class="ex-head" aria-hidden="true" lang="${LANG[l]}"><span>${T.colDate}</span><span>${T.colWhere}</span><span>${T.colTitle}</span></div>
  <ol class="ex-list">${exchangeRows(l, 'new')}</ol>
  <details class="ex-more">
    <summary lang="${LANG[l]}">${T.moreRows(EX.filter((x) => x.e.date < '2024').length)}</summary>
    <ol class="ex-list">${exchangeRows(l, 'old')}</ol>
  </details>
</section>

<section class="sec wrap" id="voice" aria-labelledby="voice-title">
  ${head('voice', l, { zh: '福和觀點', ja: '福和会の論説', en: 'FRA viewpoints' })}
  <p class="lede" lang="${LANG[l]}">${dr(l)}${T.voiceLede}</p>
  <ol class="voices">${voices}</ol>
</section>

<section class="sec wrap" id="people" aria-labelledby="people-title">
  ${head('people', l, { zh: '理事會', ja: '役員', en: 'Board' })}
  <ul class="leaders">${leaders}</ul>
  <ul class="board">${board}</ul>
  ${boardMore ? `<details class="ex-more board-more"><summary lang="${LANG[l]}">${L(l, { zh: `顯示其餘 ${boardList.length - 8} 位理事與監事`, ja: `ほかの役員 ${boardList.length - 8} 名を表示`, en: `Show ${boardList.length - 8} more board members` })}</summary><ul class="board">${boardMore}</ul></details>` : ''}
</section>

${contact(l)}
`;
  return page({
    l,
    file: HOME[l],
    title: L(l, { zh: '福和會 FRA Taiwan — 台灣與全球保守價值的聯繫橋樑', ja: '福和会 FRA Taiwan — 台湾と世界、保守主義価値観の架け橋', en: 'FRA Taiwan — Link Taiwan to Global Conservative Society' }),
    desc: L(l, { zh: '福和會是台灣的保守價值組織。本頁列出本會與台灣、美國、日本盟友的合作，以及與各國的交流紀錄。', ja: '福和会は台湾の保守系NPO。台湾・米国・日本の友人との協力と、各国との交流の記録を示します。', en: 'FRA Taiwan is a conservative NPO in Taiwan. This page shows its work with allies in Taiwan, the US and Japan, and its record of exchanges.' }),
    body,
    current: '',
    cls: `is-home home-${l}`,
  });
}

function contact(l) {
  const ask = {
    zh: '邀請講者、合辦論壇、安排訪問，請寫信給本會。',
    ja: '講演者のお招き、フォーラムの共催、訪問のご相談は、メールでお知らせください。',
    en: 'To invite a speaker, co-host a forum or plan a visit, write to us.',
  };
  const t = { zh: '合作聯絡', ja: 'お問い合わせ', en: 'Contact for partners' };
  const addr = {
    zh: '<span lang="zh-Hant">105403 台北市南京東路三段346號3樓</span>',
    en: '<span lang="en">3F, No. 346, Sec 3, Nanjing E. Rd., Songshan Dist., Taipei City 105, Taiwan</span>',
    ja: `<span lang="zh-Hant">105403 台北市南京東路三段346號3樓</span><span class="dd-note" lang="ja">${draft('ja')}日本語の住所表記は準備中です。上の台湾華語の表記をお使いください。</span>`,
  };
  return `<section class="contact" id="contact" aria-labelledby="contact-title">
  <div class="wrap">
    ${head('contact', l, t)}
    <p class="contact-ask" lang="${LANG[l]}">${dr(l)}${ask[l]}</p>
    <dl class="contact-list" lang="${LANG[l]}">
      <div><dt>${L(l, { zh: '電子郵件', ja: 'メール', en: 'Email' })}</dt><dd><a href="mailto:fratwn2018@gmail.com" lang="en">fratwn2018@gmail.com</a></dd></div>
      <div><dt>${L(l, { zh: '電話', ja: '電話', en: 'Phone' })}</dt><dd><a href="tel:+886227166180">+886-2-2716-6180</a></dd></div>
      <div><dt>${L(l, { zh: '地址', ja: '所在地', en: 'Address' })}</dt><dd>${addr[l]}</dd></div>
    </dl>
  </div>
</section>`;
}

// ---------------------------------------------------------------- home copy
const n = (x) => x.toLocaleString('en');
const LTN = DATA.opinions['zh-tw'].items.filter((x) => /ltn\.com\.tw/.test(x.href)).length;
const homeZh = {
  fact: `本站記錄了本會與日本、美國等 ${new Set(EX.flatMap((x) => x.cc)).size} 國夥伴的<span class="nw">交流 <span class="num">${EX.length}</span> 次</span>。以上三欄各選三件。`,
  colTitle: '活動名稱',
  nowDayK: '十分鐘知天下',
  ctaTimeline: '看交流年表',
  ctaContact: '合作聯絡',
  capHint: '指向或選取一道拱線，圖下會顯示活動名稱。用 Tab 進入圖表後，可用左右方向鍵移動，Enter 跳到該列。',
  legendMany: '多國參與的活動只畫一道拱線，高度取最遠的國家，並註明國家數。',
  moreRows: (n) => `顯示 2019 至 2023 年的 ${n} 筆交流`,
  nowLabel: '近期',
  nowEvent: '活動紀錄',
  nowDay: `2026 年 1 月 10 日，30 則國際新聞`,
  nowOp: '福和觀點',
  partnersLede: `本站記錄了 ${EX.length} 次與海外夥伴的交流。日本 ${countOf('jp')} 次，美國 ${countOf('us')} 次。以下依國家列出合作的組織與人。`,
  timelineLede: '每一道拱線是一次交流。拱線越高，對方離台北越遠。',
  legendOut: '線上的金色拱線：在海外舉辦',
  legendTw: '線下的深色拱線：在台灣舉辦，有海外夥伴參與',
  scrollHint: '圖表可左右滑動。',
  colDate: '日期',
  colWhere: '地點與國家',
  chartKey: '距離為由台北起算的大圓距離，四捨五入，僅供比較。拱線越高，距離越遠：最低是日本（約 2,100 km），最高是美國（約 12,600 km）。',
  voiceLede: `福和觀點每週發表，本站收錄 ${DATA.opinions['zh-tw'].items.length} 篇，其中 ${LTN} 篇刊於自由時報。以下是最近的三篇。`,
};
const homeJa = {
  fact: `このサイトには、日本・米国など ${new Set(EX.flatMap((x) => x.cc)).size} か国のパートナーとの<span class="nw">交流 <span class="num">${EX.length}</span> 件</span>が記録されています。上の三欄は、それぞれ三件を選んだものです。`,
  colTitle: '行事名',
  nowDayK: '十分鐘知天下（台湾華語）',
  ctaTimeline: '交流年表を見る',
  ctaContact: 'お問い合わせ',
  capHint: 'アーチを指すか選ぶと、図の下に行事名が表示されます。Tab で図に入り、左右の矢印キーで移動、Enter でその行へ移ります。',
  legendMany: '複数の国が参加した行事はアーチ一本で示し、高さは最も遠い国で決め、国の数を記します。',
  moreRows: (n) => `2019〜2023年の交流 ${n} 件を表示`,
  nowLabel: '最近の記録',
  nowEvent: '活動記録',
  nowDay: '2026年1月10日、国際ニュース30件',
  nowOp: '福和会の論説',
  partnersLede: `このサイトには、海外のパートナーとの交流が ${EX.length} 件記録されています。日本 ${countOf('jp')} 件、米国 ${countOf('us')} 件。国ごとに、相手の団体と人を示します。`,
  timelineLede: '一本のアーチが一回の交流です。アーチが高いほど、相手は台北から遠くにいます。',
  legendOut: '線の上の金色のアーチ：海外で開催',
  legendTw: '線の下の紺色のアーチ：台湾で開催、海外のパートナーが参加',
  scrollHint: '図は左右にスクロールできます。',
  colDate: '日付',
  colWhere: '場所と国',
  chartKey: '距離は台北からの大圏距離の概数で、比較のためのものです。アーチが高いほど遠く、最も低いのは日本（約2,100 km）、最も高いのは米国（約12,600 km）です。',
  voiceLede: `福和会の論説「福和觀點」は毎週発表されます。英語版は ${DATA.opinions.en.items.length} 本あり、日本語の題名がついています。最新の三本です（記事は英語）。`,
};

const homeEn = {
  fact: `FRA’s site records <span class="nw"><span class="num">${EX.length}</span> exchanges</span> with partners in ${new Set(EX.flatMap((x) => x.cc)).size} countries, Japan and the US first. The three columns above show three of them each.`,
  colTitle: 'Event',
  nowDayK: '十分鐘知天下, daily world news',
  ctaTimeline: 'See the exchanges',
  ctaContact: 'Contact',
  capHint: 'Point at or select an arch to see the event name under the chart. Press Tab to enter the chart, the left and right arrow keys to move, and Enter to jump to the row.',
  legendMany: 'An event with several countries has one arch. Its height is set by the farthest country, and the label gives the number of countries.',
  moreRows: (n) => `Show the ${n} exchanges from 2019 to 2023`,
  nowLabel: 'Recent',
  nowEvent: 'Event record',
  nowDay: '10 January 2026: 30 world news briefs (TW Mandarin)',
  nowOp: 'FRA viewpoint, Taipei Times',
  partnersLede: `FRA’s site records ${EX.length} exchanges with partners abroad: ${countOf('jp')} with Japan and ${countOf('us')} with the US. Below, the organizations and people, by country.`,
  timelineLede: 'Each arch is one exchange. The higher the arch, the farther the partner is from Taipei.',
  legendOut: 'Brass arch above the line: held abroad',
  legendTw: 'Dark arch below the line: held in Taiwan, with partners from abroad',
  scrollHint: 'The chart scrolls sideways.',
  colDate: 'Date',
  colWhere: 'Place and country',
  chartKey: 'Distances are rounded great-circle distances from Taipei, for comparison only. The higher the arch, the longer the distance: lowest is Japan (about 2,100 km), highest the US (about 12,600 km).',
  voiceLede: `FRA publishes a viewpoint column every week. ${DATA.opinions.en.items.length} of them have an English version, most in the Taipei Times. These are the latest three.`,
};

const partnersEn = [
  {
    id: 'jp', name: COUNTRY.jp, km: 'About 2,100 km from Taipei', count: countOf('jp'), countLabel: 'exchanges since 2019',
    items: [
      { who: 'Japanese Conservative Union (JCU)', what: 'Invited FRA to J-CPAC 2019. In December 2019 it co-hosted the forum “Strengthening Strategic Partnership between Japan and Taiwan” with FRA.' },
      { who: 'Japan Forum for Strategic Studies (JFSS)', what: 'FRA co-hosted its 4th “Taiwan Strait Crisis Policy Simulation” in 2024. Chairman Tommy Y. Lin led the delegation.' },
      { who: 'Kyoto, Shiga and Sanae Takaichi', what: 'On the 2023 visit, FRA met Mayor Daisaku Kadokawa, Governor Taizo Mikazuki and then Economic Security Minister Sanae Takaichi.' },
      { who: 'Dr. <span lang="zh-Hant">王輝生</span>, a Taiwanese doctor in Japan', what: 'From 2020 to 2022 the protective suits, masks and pulse oximeters FRA gave to Japan went through him.' },
    ],
    photo: '20230825_02.jpg', alt: 'The 2023 FRA delegation to Japan holding a banner', caption: 'August 2023, the FRA delegation to Japan.',
    more: '<a class="more" href="japan.html">FRA and Japan: the full record (TW Mandarin)</a>',
  },
  {
    id: 'us', name: COUNTRY.us, km: 'About 12,600 km from Taipei', count: countOf('us'), countLabel: 'exchanges since 2019',
    items: [
      { who: 'American Conservative Union (ACU)', what: 'From 27 February to 2 March 2019, FRA members attended CPAC 2019, hosted by the ACU.' },
      { who: 'Former Secretary of State Mike Pompeo', what: 'FRA welcomed him to Taiwan in 2022. He gave the “Never Give an Inch” keynote in 2024 and spoke at the “Towards Permanent World Peace” forum in 2025.' },
      { who: 'Steve Bannon', what: 'Spoke by recorded video at the December 2019 international forum.' },
      { who: 'Taiwan Relations Act at 45', what: 'On 13 April 2024, FRA held a forum for the 45th anniversary of the Act.' },
    ],
    photo: '20240521_06.jpg', alt: 'The 2024 Pompeo lecture: the whole audience with the FRA banner', caption: '21 May 2024, the “Never Give an Inch” lecture by Mike Pompeo.',
  },
  {
    id: 'au', name: COUNTRY.au, km: 'About 7,300 km from Taipei', count: countOf('au'), countLabel: 'exchange',
    items: [
      { who: 'Taiwan–Australia alumni and youth associations', what: 'On 19 February 2021 they co-hosted a wine evening in support of Australia with a project that FRA supports.' },
    ],
    photo: '20210219_01.jpg', alt: 'The 2021 evening in support of Australia', caption: '19 February 2021, Taipei.',
  },
  {
    id: 'multi', name: { en: 'The first island chain, and more' }, km: 'South Korea, the Philippines, the Netherlands, Canada, Ukraine', count: 3, countLabel: 'multi-country exchanges',
    items: [
      { who: '2026 “Shield of Democracy” forum', what: 'Defense experts from the US, Japan, South Korea and the Philippines, among them General Charles A. Flynn and Shigeru Iwasaki, former Chief of Staff of Japan’s Joint Staff.' },
      { who: '2025 Civil Defense Joint Exercise', what: 'Observers from Japan, the Netherlands, Canada and Ukraine.' },
      { who: '2024 JFSS simulation', what: 'The embassies in Japan of the UK, the Czech Republic, Estonia, Lithuania, Finland and Australia sent observers.' },
    ],
    photo: '20260411_01.jpg', alt: 'Speakers of the 2026 “Shield of Democracy” forum with the FRA banner', caption: '11 April 2026, Taipei.',
  },
];

const partnersZh = [
  {
    id: 'jp', name: COUNTRY.jp, km: '距台北約 2,100 km', count: countOf('jp'), countLabel: '次交流，2019 年起',
    items: [
      { who: '日本保守聯盟 JCU', what: '2019 年邀本會參加 J-CPAC 2019，同年 12 月與本會共同主辦「強化日本與台灣策略夥伴關係」國際論壇。' },
      { who: '日本戰略研究論壇 JFSS', what: '2024 年第四屆「台灣海峽危機政策模擬」兵棋推演，本會協辦並由林逸民理事長率團參與。' },
      { who: '京都市、滋賀縣、高市早苗', what: '2023 年訪日，拜會門川大作市長、三日月大造知事，與時任經濟保障大臣高市早苗。' },
      { who: '王輝生醫師（大田一博）', what: '旅日台灣醫師。2020 至 2022 年本會捐給日本的防護衣、口罩與血氧計，經由他送到關西與各地。' },
    ],
    photo: '20230825_02.jpg', alt: '2023 年福和會訪日團，手持「台灣福和會日本訪問團」布條合影', caption: '2023 年 8 月，台灣福和會日本訪問團。',
    more: '<a class="more" href="japan.html">福和會與日本：完整紀錄</a>',
  },
  {
    id: 'us', name: COUNTRY.us, km: '距台北約 12,600 km', count: countOf('us'), countLabel: '次交流，2019 年起',
    items: [
      { who: '美國保守聯盟 ACU', what: '2019 年 2 月 27 日至 3 月 2 日，本會成員參加 ACU 主辦的 CPAC 2019。' },
      { who: '前國務卿龐培歐', what: '2022 年訪台時本會歡迎；2024 年「寸步不讓」演講暨新書座談；2025 年「邁向世界永久和平：美台的共同使命」論壇主講。' },
      { who: '班農', what: '2019 年 12 月國際論壇，以預錄演講參與。' },
      { who: '台灣關係法 45 週年', what: '2024 年 4 月 13 日，福和會論壇「邁向台美關係新里程碑」。' },
    ],
    photo: '20240521_06.jpg', alt: '2024 年龐培歐演講暨新書座談，全場與福和會布條合影', caption: '2024 年 5 月 21 日，「寸步不讓」龐培歐演講暨新書座談。',
  },
  {
    id: 'au', name: COUNTRY.au, km: '距台北約 7,300 km', count: countOf('au'), countLabel: '次交流',
    items: [
      { who: '台澳校友工商聯誼會、台澳青年聯合會', what: '2021 年 2 月 19 日，與本會支持的台灣佇遮計畫共同主辦「救救無尾熊，澳洲紅酒喝起來」酒會。' },
    ],
    photo: '20210219_01.jpg', alt: '2021 年聲援澳洲酒會現場', caption: '2021 年 2 月 19 日，台北。',
  },
  {
    id: 'multi', name: { zh: '第一島鏈與更多國家', ja: '第一列島線とその他の国', en: 'The first island chain, and more' }, km: '韓國、菲律賓、荷蘭、加拿大、烏克蘭', count: 3, countLabel: '次多國交流',
    items: [
      { who: '2026「民主之盾」論壇', what: '前美國印太司令部陸軍司令佛林、前日本自衛隊統合幕僚長岩崎茂、前韓美聯合司令部副司令任浩永、前菲律賓陸軍副司令李奧戴夫圭尼德。' },
      { who: '2025 民防聯合演訓觀摩', what: '日本台灣交流協會台北事務所大橋秀夫主任、荷蘭駐台辦事處、加拿大駐台北貿易辦事處、烏克蘭自由民主聯盟東亞主席馬幕楊。' },
      { who: '2024 JFSS 兵棋推演', what: '英國、捷克、愛沙尼亞、立陶宛、芬蘭、澳洲駐日使館派遣觀察員到場。' },
    ],
    photo: '20260411_01.jpg', alt: '2026 年「民主之盾」論壇講者與福和會布條合影', caption: '2026 年 4 月 11 日，台北晶華酒店。',
  },
];
const partnersJa = [
  {
    id: 'jp', name: COUNTRY.jp, km: '台北から約 2,100 km', count: countOf('jp'), countLabel: '件の交流（2019年から）',
    items: [
      { who: '日本保守連盟（JCU）', what: '2019年、J-CPAC 2019に福和会を招待しました。同年12月には、国際フォーラム「日本と台湾の戦略的パートナーシップの強化」を福和会と共催しました。' },
      { who: '日本戦略研究フォーラム（JFSS）', what: '2024年の第4回「台湾海峡危機政策シミュレーション」を福和会が共催し、林逸民会長が代表団を率いて参加しました。' },
      { who: '京都市・滋賀県・高市早苗氏', what: '2023年の訪日で、門川大作京都市長、三日月大造滋賀県知事、当時の経済安全保障担当大臣・高市早苗氏を訪問しました。' },
      { who: '王輝生医師（大田一博）', what: '在日台湾人医師。2020〜2022年、福和会から日本への防護服、マスク、パルスオキシメーターは、王医師を通じて届けられました。' },
    ],
    photo: '20230825_02.jpg', alt: '2023年の福和会訪日団。「台湾福和会日本訪問団」の横断幕を持って記念撮影', caption: '2023年8月、台湾福和会日本訪問団。',
    more: '<a class="more" href="japan.html">福和会と日本：すべての記録（台湾華語・日本語）</a>',
  },
  {
    id: 'us', name: COUNTRY.us, km: '台北から約 12,600 km', count: countOf('us'), countLabel: '件の交流（2019年から）',
    items: [
      { who: '米国保守連盟（ACU）', what: '2019年2月27日〜3月2日、ACU主催のCPAC 2019に福和会のメンバーが参加しました。' },
      { who: 'マイク・ポンペオ前国務長官', what: '2022年の訪台を歓迎しました。2024年には「一歩も引かない」基調講演・著書フォーラム、2025年には「恒久的な世界平和に向けて」フォーラムで講演しました。' },
      { who: 'スティーブ・バノン氏', what: '2019年12月の国際フォーラムに、事前録画のスピーチで参加しました。' },
      { who: '台湾関係法45周年', what: '2024年4月13日、米台関係法45周年福和会フォーラムを開催しました。' },
    ],
    photo: '20240521_06.jpg', alt: '2024年のポンペオ氏講演会。会場の全員が福和会の横断幕と記念撮影', caption: '2024年5月21日、ポンペオ前国務長官の講演会。',
  },
  {
    id: 'au', name: COUNTRY.au, km: '台北から約 7,300 km', count: countOf('au'), countLabel: '件の交流',
    items: [
      { who: '台湾オーストラリア同窓生起業家リンク、オーストラリア台湾青年協会', what: '2021年2月19日、福和会が支援するHISPと共に、オーストラリア支援のチャリティー会を共催しました。' },
    ],
    photo: '20210219_01.jpg', alt: '2021年、オーストラリア支援の会の会場', caption: '2021年2月19日、台北。',
  },
  {
    id: 'multi', name: { zh: '第一島鏈與更多國家', ja: '第一列島線とその他の国', en: 'The first island chain, and more' }, km: '韓国、フィリピン、オランダ、カナダ、ウクライナ', count: 3, countLabel: '件の多国間交流',
    items: [
      { who: '2026年「民主之盾」フォーラム', what: '米国、日本、韓国、フィリピンの国防専門家が参加しました。日本からは岩崎茂・元自衛隊統合幕僚長が登壇しました。' },
      { who: '2025年 民間防衛合同訓練', what: '日本、オランダ、カナダ、ウクライナなどから専門家や関係者が視察に訪れました。' },
      { who: '2024年 JFSS シミュレーション', what: '英国、チェコ、エストニア、リトアニア、フィンランド、オーストラリアなどの在日大使館がオブザーバーを派遣しました。' },
    ],
    photo: '20260411_01.jpg', alt: '2026年「民主之盾」フォーラムの登壇者と福和会の横断幕', caption: '2026年4月11日、台北。',
  },
];

// ---------------------------------------------------------------- event page
async function eventPage() {
  const E = DATA.event;
  const z = E.text['zh-tw'], e = E.text.en;
  const sources = new Set(E.links.map((x) => x.source));
  const paras = (body, l) => {
    const ps = body.split(/\n\n+/).map((s) => s.trim()).filter(Boolean);
    const outlets = [];
    const out = [];
    for (const p of ps) {
      if (sources.has(p) || /^(Focus Taiwan|ICRT|Taipei Times|Taiwan News):/.test(p)) { outlets.push(p); continue; }
      if (/\r?\n1\./.test(p)) {
        const [lead, ...items] = p.split(/\r?\n/);
        out.push(`<p>${esc(lead)}</p><ol class="tasks">${items.map((it) => `<li>${esc(it.replace(/^\d+\.\s*/, ''))}</li>`).join('')}</ol>`);
      } else out.push(`<p>${esc(p)}</p>`);
    }
    return { html: out.join(''), outlets };
  };
  const pz = paras(z.body), pe = paras(e.body);

const ALT = {"01": "會場舞台：投影片寫著「內政部政務次長 馬士元博士 致詞」，台前掛著「2025民防聯合演訓」布條。", "02": "參訓人員背著背包，從巴士走下來。", "03": "停車場上，參訓人員在黑色廂型車旁報到。", "04": "戶外停車場，兩名男子低頭看手上的文件。", "05": "室內報到桌，工作人員為參訓人員登記。", "06": "報到桌前，參訓人員背著裝備領取資料。", "07": "掛著「內政部消防署訓練中心」牌子的大門，人們排隊進入。", "08": "穿紅色背心的隊員低頭看黃色表單。", "09": "隊員背著大型背包，背包上綁著睡袋與頭盔。", "10": "挑高的大廳裡，站滿背著裝備的參訓人員。", "11": "參訓人員俯身在桌上填寫黃色表單。", "13": "投影片寫著「內政部政務次長 馬士元博士 致詞」，講者持麥克風站在台側。", "14": "投影片寫著「福和會理事長 陳彥升博士 致詞」，講者站在台前。", "15": "講者站在「2025民防聯合演訓」布條後方致詞。", "16": "會場全景：紅色座椅上坐滿參訓人員，一人在前方持麥克風。", "17": "投影片寫著「聯訓召集人 劉玉皙教授」，講者站在台前。", "18": "兩名講者站在「演訓流程說明」投影片前。", "19": "投影片寫著「現場指揮官 脆脆 致詞」，講者戴黑帽站在台前。", "20": "投影片寫著「台南民團協會理事長 謝長穎 致詞」，穿紅色背心的講者持麥克風。", "21": "會議室裡，幾位外國來賓坐著聆聽。", "22": "長桌會議室，觀摩人員坐在座位上。", "23": "會議室裡，一名女士站著持麥克風發言。", "24": "會議室前方有三面投影，觀摩人員坐在長桌後。", "25": "會議室裡，有人在座位之間走動交談。", "26": "會議室前方三面紅色投影片顯示福和會標誌，來賓坐在前排。", "27": "空蕩的水泥室內空間，擺著摺疊椅與一張桌子。", "28": "白色救護車，車身有紅十字與「紫南宮 捐贈」字樣。", "29": "陰雨中的訓練場，一棟高樓標著「T-2」。", "30": "戶外空地上，參訓人員坐在地上聽取任務說明。", "31": "戴頭盔、穿紅色背心的隊員坐在地上，有人站在中間說明。", "32": "騎樓下，參訓人員圍成一圈討論。", "33": "夜間，參訓人員在建築物外待命。", "34": "夜色中，隊員蹲在地上，其中一人背後寫著「裁判」。", "35": "雨中，部分隊員撐傘，在草地上列隊。"};
  // 12 chosen photos first; the other 22 sit in a closed <details> and load
  // only when it opens. Every tile has its photo's main colour as background.
  const PICK = ["01", "07", "09", "14", "16", "17", "21", "28", "29", "31", "34", "35"];
  const numOf = (f) => f.match(/_(\d+)\./)[1];
  const tile = async (f, lazy) => {
    const base = f.replace(/\.\w+$/, '');
    const d = await dimsOf(base);
    const { dominant: c } = await sharp(join(ROOT, 'images', `${base}-640.webp`)).stats();
    const alt = ALT[numOf(f)];
    return `<li><a class="g-item" style="background-color:rgb(${c.r},${c.g},${c.b})" href="images/${base}-1600.webp" data-full="images/${base}-1600.webp" data-w="${d.W}" data-h="${Math.round(d.h * d.W / d.w)}">${await pic(f, alt, { sizes: '(min-width: 900px) 260px, 45vw', lazy })}<span class="sr">（放大檢視）</span></a></li>`;
  };
  const chosen = E.gallery.filter((f) => PICK.includes(numOf(f)));
  const rest = E.gallery.filter((f) => !PICK.includes(numOf(f)));
  const gallery = await Promise.all(chosen.map((f) => tile(f, false)));
  const galleryRest = await Promise.all(rest.map((f) => tile(f, true)));

  const observers = [
    { c: 'jp', zh: '日本台灣交流協會台北事務所 大橋秀夫主任' },
    { c: 'nl', zh: '荷蘭駐台辦事處 Jikkie Verlare' },
    { c: 'ca', zh: '加拿大駐台北貿易辦事處' },
    { c: 'ua', zh: '烏克蘭自由民主聯盟東亞主席 馬幕楊' },
  ];
  const hOf = (km) => Math.sqrt(km / 12600) * 120;
  const obsArch = `<svg class="obs-chart" viewBox="0 0 640 204" aria-hidden="true" focusable="false"><line class="axis" x1="0" x2="640" y1="140" y2="140"/>${observers.map((o, i) => {
    const h = hOf(COUNTRY[o.c].km), x0 = 40, x1 = 150 + i * 140;
    return `<path d="M${x0} 140 Q${(x0 + x1) / 2} ${140 - 2 * h} ${x1} 140"/><circle cx="${x1}" cy="140" r="3"/><text class="obs-l" x="${x1}" y="170" text-anchor="middle">${COUNTRY[o.c].zh}</text><text class="obs-km" x="${x1}" y="196" text-anchor="middle">約 ${COUNTRY[o.c].km.toLocaleString('en')} km</text>`;
  }).join('')}<circle class="home" cx="40" cy="140" r="5"/><text class="obs-l" x="40" y="170" text-anchor="middle">台灣</text></svg>`;

  const body = `
<article class="event">
  <header class="ev-head wrap">
    <p class="crumb"><a href="index.html#timeline">交流年表</a> <span aria-hidden="true">／</span> <span>活動紀錄</span></p>
    <div class="span span-small" aria-hidden="true">
      <svg class="span-arch" viewBox="0 0 1200 300" preserveAspectRatio="none" focusable="false"><path class="span-curve" pathLength="1" d="M0 300 Q600 -260 1200 300"/><line class="span-hanger" x1="400" y1="51.1" x2="400" y2="300"/><line class="span-hanger" x1="800" y1="51.1" x2="800" y2="300"/><line class="span-deck" x1="0" y1="299" x2="1200" y2="299"/></svg>
    </div>
    <div class="ev-titles">
      <h1 lang="zh-Hant">${esc(z.frontMatter.title)}</h1>
    </div>
    <dl class="ev-facts">
      <div><dt>日期</dt><dd><time datetime="2025-04-26">2025.04.26</time>–<time datetime="2025-04-27">27</time></dd></div>
      <div><dt>地點</dt><dd>竹山 內政部消防署訓練中心</dd></div>
      <div><dt>規模</dt><dd>百人，國內至今最大規模的民防演訓</dd></div>
      <div><dt>照片</dt><dd>${E.gallery.length} 張</dd></div>
    </dl>
  </header>

  <figure class="ev-hero">${await pic('20250426_30.jpg', ALT['30'], { sizes: '100vw', eager: true })}<figcaption class="wrap">各地自訓團在訓練中心戶外集合，聽取任務說明。</figcaption></figure>

  <section class="sec wrap ev-obs" aria-labelledby="obs-title">
    ${head('obs', 'zh', { zh: '來觀摩的國際友人' })}
    <div class="obs-grid">
      ${obsArch}
      <ul class="obs-list">${observers.map((o) => `<li><p class="obs-c"><span lang="zh-Hant">${COUNTRY[o.c].zh}</span></p><p class="obs-who" lang="zh-Hant">${o.zh}</p></li>`).join('')}</ul>
    </div>
  </section>

  <section class="sec wrap" aria-labelledby="text-title">
    ${head('text', 'zh', { zh: '活動紀錄' })}
    <div class="ev-text" lang="zh-Hant">${pz.html}</div>
  </section>

  <section class="sec wrap" id="photos" aria-labelledby="photos-title">
    ${head('photos', 'zh', { zh: `照片 ${E.gallery.length} 張` })}
    <p class="lede">先列出 12 張，其餘 ${E.gallery.length - 12} 張在下方展開。點選照片放大，可用左右方向鍵切換，Esc 關閉。</p>
    <ol class="gallery gallery-top">${gallery.join('')}</ol>
    <details class="g-more">
      <summary>顯示其餘 ${galleryRest.length} 張照片</summary>
      <ol class="gallery gallery-rest">${galleryRest.join('')}</ol>
    </details>
  </section>

  <section class="sec wrap" aria-labelledby="press-title">
    ${head('press', 'zh', { zh: '媒體報導' })}
    <div class="press-grid">
      <div lang="zh-Hant"><p class="col-tag">台灣華語媒體 ${E.links.length} 則</p><ol class="press">${E.links.map((x) => `<li><a href="${esc(x.url)}">${esc(x.source)}</a><span class="press-host" lang="en">${new URL(x.url).hostname.replace(/^www\./, '')}</span></li>`).join('')}</ol></div>
      <div><p class="col-tag">英文媒體報導 ${pe.outlets.length} 則</p><ul class="press">${pe.outlets.map((o) => `<li lang="en">${esc(o)}</li>`).join('')}</ul><p class="press-note">本會網站只列出這 ${pe.outlets.length} 則報導的名稱，沒有連結。</p></div>
    </div>
  </section>
</article>

<dialog class="viewer" aria-label="照片檢視">
  <figure><img alt="" width="1600" height="900"><figcaption><span class="v-count"></span></figcaption></figure>
  <button class="v-btn v-prev" type="button" aria-label="上一張">‹</button>
  <button class="v-btn v-next" type="button" aria-label="下一張">›</button>
  <button class="v-btn v-close" type="button" aria-label="關閉">×</button>
</dialog>
`;
  return page({ l: 'zh', file: 'event.html', title: '福和會2025民防聯合演訓 — 福和會 FRA Taiwan', desc: '2025 年 4 月 26 至 27 日，福和會於竹山主辦民防聯合演訓。活動紀錄、國際觀摩來賓、34 張照片與媒體報導。', body });
}

// ---------------------------------------------------------------- day page
async function dayPage() {
  const D = DATA.day;
  const areas = [];
  for (const it of D.items) {
    let a = areas.find((x) => x.name === it.area);
    if (!a) areas.push((a = { name: it.area, items: [] }));
    a.items.push(it);
  }
  // The Reuters section, read from the link itself, for example
  // /world/asia-pacific/… becomes "World / Asia Pacific".
  const section = (href) => {
    const parts = new URL(href).pathname.split('/').filter(Boolean).slice(0, -1);
    return parts.map((x) => x.split('-').map((w) => (w === 'us' ? 'US' : w[0].toUpperCase() + w.slice(1))).join(' ')).join(' / ');
  };
  let n = 0;
  const secs = areas.map((a, ai) => `<section class="area" id="area-${ai + 1}" aria-labelledby="area-${ai + 1}-t">
  <header class="area-head"><h2 id="area-${ai + 1}-t" lang="zh-Hant">${a.name}</h2><p class="area-n"><span class="num">${a.items.length}</span> 則</p></header>
  <ol class="briefs" start="${n + 1}">${a.items.map((it) => { n++; return `<li class="brief">
    <p class="b-region" lang="zh-Hant">${esc(it.region)}</p>
    <p class="b-text" lang="zh-Hant">${esc(it.text)}</p>
    <a class="b-src" href="${esc(it.href)}"><span class="b-outlet" lang="en">Reuters</span><span class="b-slug" lang="en">${esc(section(it.href))}</span><span class="sr">（英文原文）</span></a>
  </li>`; }).join('')}</ol>
</section>`).join('');

  const body = `
<article class="day wrap">
  <header class="day-head">
    <p class="crumb"><a href="index.html">首頁</a> <span aria-hidden="true">／</span> <span>十分鐘知天下</span></p>
    <h1 lang="zh-Hant"><span class="day-series">十分鐘知天下</span><span class="day-date"><time datetime="2026-01-10">2026 年 1 月 10 日</time>（六）</span></h1>
    <div class="day-intro">
      <p>每天把國際新聞寫成一句台灣華語。這一天有 <strong>${D.items.length}</strong> 則，分屬 ${areas.length} 個地區，全部取自路透社的英文報導。</p>
      <p>左邊是本會的一句摘要，右邊是路透社原文的連結與版別。英文報導在右，台灣華語在左，這個欄目每天做的，就是這段橋。</p>
      <p class="day-note">十分鐘知天下只以台灣華語發行。日文與英文讀者可用瀏覽器的翻譯功能閱讀。</p>
    </div>
  </header>
  <div class="day-grid">
    <nav class="day-index" aria-label="地區">
      <ol>${areas.map((a, i) => `<li><a href="#area-${i + 1}"><span lang="zh-Hant">${a.name}</span><span class="num">${a.items.length}</span></a></li>`).join('')}</ol>
    </nav>
    <div class="day-body">${secs}</div>
  </div>
  <p class="day-archive">本站收錄十分鐘知天下 ${DATA.dailyCount.toLocaleString('en')} 天，自 2020 年 11 月 5 日起。</p>
</article>`;
  return page({ l: 'zh', file: 'day.html', title: '十分鐘知天下 2026.01.10 — 福和會 FRA Taiwan', desc: '2026 年 1 月 10 日的十分鐘知天下：30 則國際新聞，依地區分組，附路透社原文連結。', body });
}

// ---------------------------------------------------------------- japan page
async function japanPage() {
  // Places that the content names. Lon/lat of the city.
  const PLACES = {
    tpe: { zh: '台北', en: 'Taipei', lon: 121.56, lat: 25.03 },
    tyo: { zh: '東京', ja: '東京', en: 'Tokyo', lon: 139.69, lat: 35.68 },
    kan: { zh: '關西', ja: '関西', sub: '京都・滋賀・大阪', en: 'Kansai', lon: 135.77, lat: 35.01 },
    hok: { zh: '北海道', ja: '北海道', sub: '札幌', en: 'Hokkaido', lon: 141.35, lat: 43.06 },
    oit: { zh: '大分', ja: '大分', en: 'Ōita', lon: 131.61, lat: 33.24 },
  };
  const ROUTES = [
    ['kan', '2020.04'], ['hok', '2021.02'], ['kan', '2021.06'], ['kan', '2022.01'], ['oit', '2022.01'], ['kan', '2023.08'], ['tyo', '2023.08'],
  ];
  // Same projection as build/coast.json (made from Natural Earth 1:50m,
  // public domain): equirectangular, true to scale at 34°N.
  const { W, H, main: landMain, other: landOther } = COAST;
  const K = 1000 / 27, KY = K / Math.cos((34 * Math.PI) / 180);
  const px = (p) => [(p.lon - 119.5) * K, (46 - p.lat) * KY];
  const grat = [];
  for (let lon = 120; lon <= 145; lon += 5) { const x = (lon - 119.5) * K; grat.push(`<line class="grat" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="0" y2="${H}"/><text class="grat-l" x="${(x + 6).toFixed(1)}" y="${H - 10}">${lon}°E</text>`); }
  for (let lat = 25; lat <= 45; lat += 5) { const y = (46 - lat) * KY; grat.push(`<line class="grat" x1="0" x2="${W}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"/><text class="grat-l" x="8" y="${(y - 6).toFixed(1)}">${lat}°N</text>`); }
  const land = `<defs><clipPath id="map-clip"><rect width="${W}" height="${H}"/></clipPath></defs><g clip-path="url(#map-clip)"><path class="land-other" d="${landOther}"/><path class="land" d="${landMain}"/></g>`;
  const [tx, ty] = px(PLACES.tpe);
  const seen = {};
  const routes = ROUTES.map(([k, when]) => {
    const [x, y] = px(PLACES[k]);
    const i = (seen[k] = (seen[k] || 0) + 1);
    const mx = (tx + x) / 2, my = (ty + y) / 2;
    const dx = x - tx, dy = y - ty, len = Math.hypot(dx, dy);
    const bend = 0.18 + i * 0.07;
    const cx = mx + (dy / len) * len * bend * 1, cy = my - (dx / len) * len * bend;
    return `<path class="route" d="M${tx.toFixed(1)} ${ty.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}"><title>${when}</title></path>`;
  }).join('');
  const counts = ROUTES.reduce((a, [k]) => ((a[k] = (a[k] || 0) + 1), a), {});
  const nodes = Object.entries(PLACES).map(([k, p]) => {
    const [x, y] = px(p);
    // 北海道 sits near the right edge: its labels go to the left of the dot.
    const anchor = k === 'hok' ? 'end' : 'start';
    const lx = k === 'tpe' ? x + 16 : k === 'hok' ? x - 14 : x + 14, ly = k === 'tpe' ? y + 10 : y + 10;
    return `<circle class="node${k === 'tpe' ? ' node-home' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${k === 'tpe' ? 7 : 5}"/><text class="node-l" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}">${p.zh}</text>${p.sub ? `<text class="node-sub" x="${lx.toFixed(1)}" text-anchor="${anchor}" y="${(ly + 30).toFixed(1)}">${p.sub}</text>` : ''}${counts[k] ? `<text class="node-n" x="${lx.toFixed(1)}" text-anchor="${anchor}" y="${(ly + (p.sub ? 56 : 30)).toFixed(1)}">${counts[k]} 次</text>` : ''}`;
  }).join('');
  const map = `<figure class="map-fig"><svg class="route-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="航線圖：從台北到日本各地的交流。關西 4 次、東京 1 次、北海道 1 次、大分 1 次。">${land}${grat.join('')}${routes}${nodes}</svg><figcaption class="map-src">海岸線：Natural Earth 1:50m（公有領域），經簡化。</figcaption></figure>`;

  const ch = JAPAN_CHAPTERS;
  const chapters = await Promise.all(ch.map(async (c) => {
    const e = ev[c.dir];
    const t = (k) => e && e.title[KEY[k]] ? esc(e.title[KEY[k]]) : '';
    return `<article class="chap" id="j-${c.dir}" aria-labelledby="j-${c.dir}-t">
  <div class="chap-when"><p class="chap-date"><time datetime="${c.iso}">${c.when}</time></p><p class="chap-where">${c.where}</p></div>
  <div class="chap-body">
    <h3 id="j-${c.dir}-t" lang="zh-Hant">${t('zh')}</h3>
    <details class="chap-more"><summary lang="zh-Hant">閱讀紀錄</summary>
    <div class="chap-text" lang="zh-Hant">${c.zh}</div>
    </details>
    ${c.links ? `<ul class="chap-links">${c.links.map(([u, s]) => `<li><a href="${esc(u)}">${esc(s)}</a></li>`).join('')}</ul>` : ''}
  </div>
  ${c.photo ? `<figure class="chap-photo">${await pic(c.photo, c.alt, { sizes: '(min-width: 900px) 380px, 100vw' })}</figure>` : ''}
</article>`;
  }));

  const people = JAPAN_PEOPLE.map((p) => `<li><p class="jp-name" lang="zh-Hant">${p.zh}</p><p class="jp-role" lang="zh-Hant">${p.role}</p><p class="jp-when">${p.when}</p></li>`).join('');

  const body = `
<article class="japan">
  <header class="jp-hero wrap">
    <div class="jp-hero-text">
      <p class="crumb"><a href="index.html#partners">交流夥伴</a> <span aria-hidden="true">／</span> <span>日本</span></p>
      <h1><span lang="zh-Hant">福和會與日本</span></h1>
      <div class="jp-lede">
        <p lang="zh-Hant">從 2019 年的 J-CPAC 到 2026 年的「民主之盾」論壇，本站記錄了 ${countOf('jp')} 次本會與日本的交流。疫情期間，物資在兩國之間往返；疫情之後，本會到京都、滋賀與東京拜會當年的朋友。</p>
      </div>
    </div>
    <figure class="jp-hero-photo">${await pic('20230827_02.jpg', '滋賀縣歡迎福和會的布條「熱烈歓迎 台湾福和会滋賀県訪問」前的合影', { sizes: '(min-width: 900px) 560px, 100vw', eager: true })}<figcaption><span lang="ja">熱烈歓迎 台湾福和会滋賀県訪問</span> <span>2023.08.25</span></figcaption></figure>
  </header>

  <section class="sec wrap map-sec" aria-labelledby="map-title">
    ${head('map', 'zh', { zh: '從台北出發的航線' })}
    <p class="lede">每一條線是一次送到日本的物資或一次拜訪。地圖只畫出內容寫明地點的交流：關西 4 次、東京 1 次、北海道 1 次、大分 1 次。J-CPAC 2019 與 2024 年兵棋推演的城市，原文沒有寫明，所以不畫。</p>
    ${map}
  </section>

  <section class="sec wrap" aria-labelledby="both-title">
    ${head('both', 'zh', { zh: '往與返' })}
    <div class="ledger">
      <div class="ledger-col">
        <h3 class="ledger-h"><span lang="zh-Hant">台灣 → 日本</span></h3>
        <ol>
          <li><p class="lg-n">防護衣・面罩</p><p class="lg-d">2020.04 關西</p></li>
          <li><p class="lg-n"><span class="num">200,000</span> 片口罩</p><p class="lg-d">2021.02 北海道</p></li>
          <li><p class="lg-n">產經新聞全版廣告</p><p class="lg-d">2021.06.13 130 家台灣企業與團體，本會參與其中</p></li>
          <li><p class="lg-n"><span class="num">400,000</span> 片口罩</p><p class="lg-d">2021.06 大阪港 → 關西醫療機構</p></li>
          <li><p class="lg-n"><span class="num">100</span> 台血氧計</p><p class="lg-d">2022.01 滋賀縣、大分市各 50 台</p></li>
        </ol>
      </div>
      <svg class="ledger-arch" viewBox="0 0 140 64" aria-hidden="true" focusable="false"><path d="M2 62 A68 58 0 0 1 138 62"/></svg>
      <div class="ledger-col">
        <h3 class="ledger-h"><span lang="zh-Hant">日本 → 台灣</span></h3>
        <ol>
          <li><p class="lg-n"><span class="num">1,240,000</span> 劑 AZ 疫苗</p><p class="lg-d">2021.06.04 專機運送來台</p></li>
          <li><p class="lg-n">感謝狀</p><p class="lg-d">2021 札幌醫院、台北駐日經濟文化代表處札幌分處</p></li>
          <li><p class="lg-n">京都市長表彰</p><p class="lg-d">2020 年防護衣捐贈之後</p></li>
          <li><p class="lg-n">朝日新聞四分之一版報導</p><p class="lg-d">2022.01「來自台灣的捐贈，友好的 100 台」</p></li>
        </ol>
      </div>
    </div>
  </section>

  <section class="sec wrap" aria-labelledby="chap-title">
    ${head('chap', 'zh', { zh: '十二次交流' })}
    <p class="lede">依時間排列。文字取自本會網站。</p>
    <div class="chaps">${chapters.join('')}</div>
  </section>

  <section class="sec wrap" aria-labelledby="who-title">
    ${head('who', 'zh', { zh: '見過面的人' })}
    <p class="lede">職銜依本會網站的紀錄。</p>
    <ul class="jp-people">${people}</ul>
  </section>

  <section class="sec wrap" aria-labelledby="press-title">
    ${head('press', 'zh', { zh: '日本媒體的報導' })}
    <p class="lede">2022 年 1 月的血氧計捐贈，五家日本報紙報導。2021 年 6 月的口罩，NHK、朝日新聞、每日新聞、共同通訊社、產經新聞都有報導。</p>
    <ul class="jp-press">
      <li><a href="https://www.asahi.com/articles/ASQ1V7HZMQ1TPTJB00C.html" lang="ja">朝日新聞</a></li>
      <li><a href="https://www.chunichi.co.jp/article/408866" lang="ja">中日新聞</a></li>
      <li><a href="https://www.sankei.com/article/20220128-UBMOQJRO6NLVLACBWB3ATTATKM/" lang="ja">産経新聞</a></li>
      <li><a href="https://www.kyoto-np.co.jp/articles/-/726929" lang="ja">京都新聞</a></li>
      <li><a href="https://mainichi.jp/articles/20220203/ddl/k25/040/242000c" lang="ja">毎日新聞</a></li>
    </ul>
  </section>
</article>
${contact('zh')}
`;
  return page({ l: 'zh', file: 'japan.html', title: '福和會與日本 — 福和會 FRA Taiwan', desc: '福和會與日本的交流：J-CPAC、2023 年訪日、JFSS 兵棋推演，以及疫情期間的物資往返。', body });
}

const JAPAN_CHAPTERS = [
  { dir: '20190831', iso: '2019-08-31', when: '2019.08.31–09.01', where: '日本',
    zh: '<p>日本保守聯盟於2019年8月31日、2019年9月1日兩日，邀集亞太各國保守價值組織，舉辦日本保守政治行動大會J-CPAC 2019。</p><p>福和會身為台灣保守價值組織的代表，獲邀參與J-CPAC大會，由福和會理事長顏慶章率團參加。</p>',
    ja: '<p>台湾の保守的価値組織の代表として、福和会はJ-CPAC会議に参加するよう招待され、福和会理事長である顏慶章が率いました。</p>',
    photo: 'JCAPC2019_01.jpg', alt: 'J-CPAC 2019 會場，講者在台上演講' },
  { dir: '20191214', iso: '2019-12-14', when: '2019.12.14', where: '台北',
    zh: '<p>福和會結合日本保守派聯盟，邀請美、日、台學者專家，展開為期一天的研討會。由福和會顏理事長慶章與日本保守派聯盟饗庭直道議長共同主持。</p><p>日本講者有：日本國際問題研究專家藤井嚴喜教授、前海上自衛隊護衛艦隊司令官金田秀昭將軍、前仙台市長梅原克彥、旅日台灣問題評論家林建良醫師，以及日本保守派聯盟議長饗庭直道。</p>',
    ja: '<p>日本からの講演者には、日本の国際問題アナリスト藤井厳喜、元海上自衛隊護衛艦隊司令官金田秀昭、元仙台市長梅原克彦、医師・台湾問題の評論家林建良、JCU議長あえば直道。</p>',
    photo: '20191214_3.jpg', alt: '2019 年國際論壇會場',
    links: [['https://youtu.be/p6qIFo0ohDc', '論壇直播‧上午'], ['https://youtu.be/rEDKOo-OemM', '論壇直播‧下午']] },
  { dir: '20200428', iso: '2020-04-28', when: '2020.04.28', where: '關西',
    zh: '<p>福和會理事長林逸民醫師……對第一線醫護人員的需求感同身受，立即倡議發起捐贈醫療物資援助日本。</p>',
    ja: '<p>こうした緊急事態を受け、福和会の林逸民会長は、日本を支援するための医療物資寄贈を直ちに開始しました。</p>',
    photo: '20190428_1.jpg', alt: '林逸民理事長站在要寄往日本的防護物資紙箱前' },
  { dir: '20210208', iso: '2021-02-08', when: '2021.02.08', where: '北海道',
    zh: '<p>2021年日本關東、關西地區醫療物資已經充足，但是較偏遠地區仍有缺乏，福和會發起捐贈20萬片醫療口罩給予北海道。</p><p>札幌醫院以感謝狀致意；也獲得外交部肯定，台北駐日經濟文化代表處札幌分處頒發感謝狀。</p>',
    ja: '<p>2021年には、北海道への医療用マスク20万枚の寄贈を開始。</p><p>台北駐日経済文化代表処札幌分処は感謝状を提示しました。</p>',
    photo: '20210208.jpg', alt: '台北駐日經濟文化代表處札幌分處頒給福和會的感謝狀' },
  { dir: '20210613', iso: '2021-06-13', when: '2021.06.13', where: '產經新聞',
    zh: '<p>台灣疫情擴大亟需疫苗時，日本以最快作業速度，於6月4日，以專機專程運送來台，提供台灣124萬劑阿斯特捷利康疫苗。</p><p>由台灣傳統基金會、台灣櫻花返鄉會發起，130家台灣企業與團體於6月13日，在日本產經新聞刊登全版廣告表達謝意。福和會也參與其中，與有榮焉。</p>',
    ja: '<p>台湾がCOVID-19ワクチンを最も必要としたちょうどその時、日本はすぐに124万回分のアストラゼネカワクチンを台湾に送りました。</p>',
    photo: '20210613_03.jpg', alt: '產經新聞全版廣告「ありがとう日本！」' },
  { dir: '20210625', iso: '2021-06-25', when: '2021.06.25', where: '大阪・關西',
    zh: '<p>福和會募集40萬片口罩，6月4日日本送來疫苗，短短5天內，6月9日，口罩已經運抵日本大阪港辦理通關手續，25日抵輝生醫院，分送關西各需要的醫療機構。</p>',
    ja: '<p>FRAは400,000枚のマスクを調達しました。 6月4日、日本はワクチンを送りました。 6月9日、わずか5日で、マスクは大阪に到着し、通関手続きを経て、25日に輝生病院に到着し、関西のさまざまな医療機関に送られました。</p>',
    photo: '20210625_01.jpg', alt: '口罩紙箱前的交接合影',
    links: [['https://talk.ltn.com.tw/article/paper/1457037', '台日相「絆」 開啟良善正循環'], ['https://www.taiwanembassy.org/jposa/post/27587.html', '駐大阪辦事處新聞稿']] },
  { dir: '20220127', iso: '2022-01-27', when: '2022.01.27', where: '滋賀・大分',
    zh: '<p>台灣善心企業，以及台北市北區扶輪社，為此慨然捐款，由福和會辦理，再度透過旅日的王輝生醫師（日本名大田一博），捐贈日本滋賀縣政府、大分市政府，各50台台灣製造的血氧計，共100台。</p>',
    ja: '<p>福和会はこの支援を通じて、日本への医療物資寄贈という非政府間外交（民間外交）を継続し、台湾製のパルスオキシメーター50台を滋賀県へ寄贈しました。</p>',
    photo: '20220127_2.jpg', alt: '朝日新聞報導「友好の100台 台湾から贈る」' },
  { dir: '20220820', iso: '2022-08-20', when: '2022.08.20', where: '台北',
    zh: '<p>由聯邦商業銀行主辦，台灣好德公益文化協會王義郎理事長主導，福和會也共襄盛舉，並廣邀各界熱誠企業，共同主辦「台灣摯友日本前首相安倍晉三慈善追思音樂會」。</p>',
    ja: '',
    photo: '20220820_09.jpg', alt: '安倍晉三追思音樂會舞台' },
  { dir: '20230824', iso: '2023-08-24', when: '2023.08.24–28', where: '京都・滋賀・東京',
    zh: '<ol class="days"><li><b>24 日</b>拜會京都市，門川大作市長身著和服正裝接待。</li><li><b>25 日</b>前往拜會滋賀縣三日月大造知事。</li><li><b>26 日</b>參與日美台關係研究所座談交流會。</li><li><b>27 日</b>在日台灣同鄉交流會、日本關東信賴台灣之友會舉辦晚會。</li><li><b>28 日</b>前往拜會日本參眾議員，包括經濟保障大臣高市早苗。</li></ol>',
    ja: `<p class="ja-gap">${draft('ja')}福和会の日本語版は、この訪問ではなく、コロナ禍の医療物資寄贈について書かれています。訪問の日程は台湾華語版のみです。</p><p>日本において新型コロナウイルスの感染が急速に拡大し、医療物資が深刻に不足していた時期、福和会は在日台湾人医師・王輝生氏の呼びかけに応じ、防護服、フェイスシールド、マスク、パルスオキシメーターなどの医療物資を日本へ寄贈しました。</p>`,
    photo: '20230825_03.jpg', alt: '福和會訪日團與日方合影' },
  { dir: '20240712', iso: '2024-07-12', when: '2024.07.12–15', where: '日本',
    zh: '<p>日本戰略研究論壇每年舉辦「台灣海峽危機政策模擬」兵棋推演，2024年為第四屆。福和會身為協辦單位，由理事長林逸民醫學博士率團躬逢其盛。</p><p>於兵推前，與台日雙方參與人員於明治紀念館餐敘，出席者包括兵推時扮演日本內閣首相的前防衛大臣小野寺五典議員。</p>',
    ja: '<p>本演習の共催者として、福和会（Formosa Republican Association, FRA）は立法委員の陳冠廷氏と郭国文氏を招待し、林逸民博士（福和会理事長）が団長として代表団を率いました。</p>',
    photo: '20240712_03.jpg', alt: '兵棋推演期間的餐敘' },
  { dir: '20250426', iso: '2025-04-26', when: '2025.04.26–27', where: '竹山',
    zh: '<p>聯訓活動並邀請到多位國際友人蒞臨，包括日本台灣交流協會台北事務所大橋秀夫主任。</p><p><a href="event.html">閱讀這次民防聯合演訓的完整紀錄</a></p>',
    ja: '<p>本訓練には、日本、オランダ、カナダ、ウクライナなどの友好国から専門家や関係者が視察・交流のために来訪しました。</p>' },
  { dir: '20260411', iso: '2026-04-11', when: '2026.04.11', where: '台北',
    zh: '<p>福和會榮譽理事長林逸民總結第一島鏈分工，日本貢獻防衛領導與創新，韓國提供工業實力，台灣憑民主價值與半導體核心角色，菲律賓則獻地理與海域優勢。</p><p>講者包括前日本自衛隊統合幕僚長岩崎茂。</p>',
    ja: '',
    photo: '20260411_01.jpg', alt: '民主之盾論壇講者合影' },
];

const JAPAN_PEOPLE = [
  { zh: '高市早苗', role: '經濟保障大臣（時任）', when: '2023.08.28' },
  { zh: '門川大作', role: '京都市長（時任）', when: '2023.08.24' },
  { zh: '三日月大造', role: '滋賀縣知事', when: '2023.08.25' },
  { zh: '小野寺五典', role: '前防衛大臣。兵棋推演中扮演日本內閣首相', when: '2024.07' },
  { zh: '長野禮子', role: '日本戰略研究論壇事務局長', when: '2024.07' },
  { zh: '饗庭直道', role: '日本保守派聯盟議長', when: '2019.12.14' },
  { zh: '藤井嚴喜', role: '日本國際問題研究專家', when: '2019.12.14' },
  { zh: '金田秀昭', role: '前海上自衛隊護衛艦隊司令官', when: '2019.12.14' },
  { zh: '梅原克彥', role: '前仙台市長', when: '2019.12.14' },
  { zh: '王輝生（大田一博）', role: '旅日台灣醫師', when: '2020–2022' },
  { zh: '岩崎茂', role: '前日本自衛隊統合幕僚長', when: '2026.04.11' },
  { zh: '大橋秀夫', role: '日本台灣交流協會台北事務所主任', when: '2025.04.26' },
];

// ---------------------------------------------------------------- write
const out = {
  'index.html': await home('zh'),
  'en.html': await home('en'),
  'ja.html': await home('ja'),
  'event.html': await eventPage(),
  'day.html': await dayPage(),
  'japan.html': await japanPage(),
};
// Spelling slips in the English source records (src/content). Only plain
// misspellings are fixed here, for display. Names are left as they are,
// because the right spelling of a person's name cannot be guessed.
const SPELL = [['Excutive', 'Executive'], ['Organizationss', 'Organizations'], ['communcation', 'communication'], ['reponse', 'response'], ['Taiwan”forum', 'Taiwan” forum'], ['Kirk– Calls', 'Kirk – Calls']];
const spell = (h) => SPELL.reduce((t, [x, y]) => t.replaceAll(x, y), h);
// Keep a number with its counter (19 件, 12 次) on one line. Text nodes only.
const keepNumPart = (h) => h.replace(/>([^<>]+)</g, (m, t) => `>${t.replace(/(\d[\d,]*)(\s?)(件|回|本|名|か国|次|則|篇|張|位|國)(?![\u3040-\u30ff])/g, '<span class="nw">$1$2$3</span>')}<`);
// Only inside <body>, and never inside <svg>, <script> or <style>.
const keepNum = (h) => {
  const i = h.indexOf('<body');
  return h.slice(0, i) + h.slice(i).split(/(<svg[\s\S]*?<\/svg>|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>)/).map((x, n) => (n % 2 ? x : keepNumPart(x))).join('');
};
for (const [f, html] of Object.entries(out)) await writeFile(join(ROOT, f), keepNum(spell(html)));
console.log('wrote', Object.keys(out).join(' '));
