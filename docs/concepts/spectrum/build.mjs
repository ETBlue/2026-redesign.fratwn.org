// docs/concepts/spectrum/build.mjs
// Writes the six 光譜 pages from docs/concepts/data/shared.json.
//   node docs/concepts/spectrum/build.mjs
// The HTML files it writes are plain and need no build step to view.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const OUT = fileURLToPath(new URL('.', import.meta.url));
const d = JSON.parse(readFileSync(new URL('../data/shared.json', import.meta.url), 'utf8'));
const dims = {};
for (const f of readdirSync(`${OUT}images`)) {
  const m = await sharp(`${OUT}images/${f}`).metadata();
  dims[f] = [m.width, m.height];
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const dot = (iso) => iso.replaceAll('-', '.');
const img = (name, w, alt, extra = '') => {
  const f = `${name}-${w}.webp`;
  const [W, H] = dims[f];
  return `<img src="images/${f}" width="${W}" height="${H}" alt="${esc(alt)}" ${extra}>`;
};
const host = (u) => new URL(u).hostname.replace(/^www\./, '');

const MARK = `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M2 18H15V28H25V18H38V36H2Z" fill="#1C2126"/><rect x="15" y="4" width="10" height="10" fill="#E0A21C"/></svg>`;
const FAVICON = `data:image/svg+xml,${encodeURIComponent(MARK.replace(' aria-hidden="true" focusable="false"', ' xmlns="http://www.w3.org/2000/svg"'))}`;

function head({ lang, title, desc, jp = false }) {
  const fams = ['family=Archivo:wdth,wght@62..125,400..800', 'family=Noto+Sans+TC:wght@400;500;700;900'];
  if (jp) fams.push('family=Noto+Sans+JP:wght@400;700');
  return `<!doctype html>
<html lang="${lang}" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="icon" href="${FAVICON}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fams.join('&')}&display=swap">
<link rel="stylesheet" href="assets/site.css">
<script src="assets/site.js" defer></script>
</head>
<body>`;
}

// The site has three languages. Every page shows all three, the same way.
const LANGS = [['zh', 'index.html', 'zh-Hant', '中文'], ['en', 'en.html', 'en', 'English'], ['ja', 'ja.html', 'ja', '日本語']];
function langBar(cur) {
  const label = { zh: '語言', en: 'Language', ja: '言語' }[cur];
  const items = LANGS.map(([k, href, l, t]) => `<li><a href="${href}" lang="${l}" hreflang="${l}"${k === cur ? ' aria-current="true"' : ''}>${t}</a></li>`).join('');
  return `<nav class="langs" aria-label="${label}"><ul class="wrap">${items}</ul></nav>`;
}

// lang: false or 'zh' for TW Mandarin, true or 'en' for English, 'ja' for Japanese.
function header(page, lang = 'zh') {
  const L = lang === true ? 'en' : lang || 'zh';
  const en = L === 'en';
  const items = {
    en: [['en.html#values', 'Values', 'values'], ['en.html#work', 'What we do', 'work', 'opt'], ['event.html#en', 'Events', 'event'], ['quiz.html', 'Quiz (TW)', 'quiz', 'opt'], ['en.html#join', 'Join', 'join', 'nav-join']],
    zh: [['index.html#values', '主張', 'values'], ['quiz.html', '測驗', 'quiz'], ['index.html#work', '本會工作', 'work', 'opt'], ['event.html', '活動', 'event'], ['day.html', '十分鐘知天下', 'day'], ['index.html#join', '加入', 'join', 'nav-join']],
    ja: [['ja.html#japan', '日本との交流', 'japan'], ['event.html#ja', '活動', 'event'], ['ja.html#contact', 'お問い合わせ', 'join', 'nav-join']],
  }[L];
  const nav = items.map(([href, label, key, cls]) => {
    const cur = key === page ? ' aria-current="page"' : '';
    return `<a href="${href}"${cls ? ` class="${cls}"` : ''}${cur}>${label}</a>`;
  }).join('\n      ');
  const t = { zh: ['跳到主要內容', '選單', '主選單', 'index.html'], en: ['Skip to content', 'Menu', 'Main', 'en.html'], ja: ['本文へ移動', 'メニュー', 'メインメニュー', 'ja.html'] }[L];
  return `<a class="skip" href="#main">${t[0]}</a>
<header class="site-top">
  ${langBar(L)}
  <div class="wrap masthead">
    <a class="brand" href="${t[3]}">${MARK}<span><b lang="zh-Hant">福和會</b><small lang="en">FRA Taiwan</small></span></a>
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav">${t[1]}</button>
    <nav id="nav" class="nav" aria-label="${t[2]}">
      ${nav}
    </nav>
  </div>
</header>`;
}

function footer(lang = 'zh') {
  const L = lang === true ? 'en' : lang || 'zh';
  const en = L === 'en';
  const ja = L === 'ja';
  const s = d.slogan[{ zh: 'zh-tw', en: 'en', ja: 'ja' }[L]];
  const lockup = ja
    ? `<span class="h">${s.headline.emphasis}${s.headline.separator}${s.headline.rest}</span>
        <span class="v">${s.values.join('・')}</span>
        <span class="b">${s.bridge[0]}</span>
        <span class="n">${s.name}</span>`
    : en
    ? `<span class="h" lang="en">${esc(s.headline.emphasis)}</span>
        <span class="v" lang="en" style="letter-spacing:0;font-family:var(--lat);font-weight:600">${esc(s.headline.rest)}</span>
        ${s.bridge.map((b) => `<span class="b" lang="en">${esc(b)}</span>`).join('')}
        <span class="n" lang="en">${esc(s.name)}</span>`
    : `<span class="h">${s.headline.emphasis}${s.headline.separator}${s.headline.rest}</span>
        <span class="v">${s.values.join('・')}</span>
        <span class="b">${s.bridge[0]}</span>
        <span class="n">${s.name}</span>`;
  const links = ja
    ? [['ja.html#japan', '日本との交流'], ['event.html#ja', '2025年民間防衛合同訓練'], ['ja.html#contact', 'お問い合わせ'], ['index.html', '中文', 'zh-Hant'], ['en.html', 'English', 'en']]
    : en
    ? [['en.html#values', 'Values'], ['en.html#work', 'What we do'], ['event.html#en', 'Civil Defense Joint Exercise 2025'], ['quiz.html', 'Left or right? Quiz (TW Mandarin)'], ['index.html', '中文', 'zh-Hant'], ['ja.html', '日本語', 'ja'], ['en.html#join', 'Join or donate']]
    : [['index.html#values', '保守價值'], ['quiz.html', '左派還是右派？大測驗'], ['index.html#work', '本會的工作'], ['event.html', '2025民防聯合演訓'], ['day.html', '十分鐘知天下'], ['en.html', 'English', 'en'], ['ja.html', '日本語', 'ja']];
  return `<footer class="foot dark">
  <div class="wrap foot-grid">
    <p class="lockup">
        ${lockup}
    </p>
    <nav aria-label="${ja ? 'フッター' : en ? 'Footer' : '頁尾選單'}"><ul>
      ${links.map(([h, t, l]) => `<li><a href="${h}"${l ? ` lang="${l}"` : ''}>${t}</a></li>`).join('\n      ')}
    </ul></nav>
    <div class="contact">
      ${ja ? '<p>メール：<a href="mailto:fratwn2018@gmail.com">fratwn2018@gmail.com</a></p>' : en ? '<p>Email: <a href="mailto:fratwn2018@gmail.com">fratwn2018@gmail.com</a></p>' : '<p>來信：<a href="mailto:fratwn2018@gmail.com" class="num">fratwn2018@gmail.com</a></p>'}
      <div class="logo-now">
        <img src="images/FRAlogo-160.webp" width="160" height="164" alt="${ja ? '福和会の現在のロゴ' : en ? 'The current FRA Taiwan logo' : '福和會現行標誌'}">
        <span>${ja ? '現在のロゴです。ページ上部のロゴはデザイン案です。' : en ? 'The current logo. The bar mark at the top of the page is a design proposal.' : '現行標誌。頁首的光譜標誌是設計提案。'}</span>
      </div>
    </div>
    <p class="legal">${ja ? '© 福和会 FRA Taiwan。これはデザイン案で、正式なサイトではありません。' : en ? '© FRA Taiwan (<span lang="zh-Hant">福和會</span>). A design concept, not the live website.' : '© 福和會 FRA Taiwan。這是設計提案，不是正式網站。'}</p>
  </div>
</footer>
</body>
</html>
`;
}

// ---------- Quiz parsing ----------
function parseQuiz() {
  const L = d.quiz.body.split('\n').map((l) => l.trim()).filter(Boolean);
  const intro = [];
  const sections = { core: [], applied: [] };
  let part = 'pre';
  let leftJiao = [];
  let cur = null;
  let side = null;
  const appliedIntro = [];
  for (const line of L) {
    if (line.startsWith('## ')) {
      const t = line.slice(3);
      if (t.startsWith('什麼是左膠')) part = 'jiao';
      else if (t.startsWith('測驗開始')) part = 'core';
      else if (t.startsWith('實例應用')) part = 'applied';
      cur = null;
      continue;
    }
    if (part === 'pre') { intro.push(line); continue; }
    if (part === 'jiao') { leftJiao.push(line); continue; }
    if (line.startsWith('### ')) {
      cur = { title: line.slice(4), explain: [], scene: '', L: [], R: [] };
      sections[part].push(cur);
      side = null;
      continue;
    }
    if (!cur) { if (part === 'applied') appliedIntro.push(line); continue; }
    if (line.startsWith('#### ')) { cur.scene = line.slice(5); continue; }
    if (line.startsWith('✌')) { side = 'L'; cur.L.push(line.replace(/^✌\s*/, '')); continue; }
    if (line.startsWith('☝')) { side = 'R'; cur.R.push(line.replace(/^☝\s*/, '')); continue; }
    if (!side) cur.explain.push(line); else cur[side].push(line);
  }
  // The last bold line of each side is the label.
  for (const q of [...sections.core, ...sections.applied]) {
    for (const s of ['L', 'R']) {
      const lines = q[s];
      const i = lines.length - 1;
      q[s + 'label'] = lines[i].replace(/^\*\*|\*\*$/g, '');
      q[s + 'first'] = lines[0];
      q[s + 'rest'] = lines.slice(1, i);
    }
  }
  return { intro, leftJiao, appliedIntro, ...sections };
}
const quiz = parseQuiz();

const block = (lines) => lines.map((l) => {
  if (/^\*\*[^*]+\*\*$/.test(l)) return `<h4>${esc(l.slice(2, -2))}</h4>`;
  if (l.startsWith('> ')) return `<blockquote><p>${md(l.slice(2))}</p></blockquote>`;
  return `<p>${md(l)}</p>`;
}).join('');

// Answer order per question number, so the left answer is not always on the left.
const SWAP = [0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0];
function qItem(q, n, total, full, swap = SWAP[n - 1]) {
  const reveal = full && (q.Lrest.length || q.Rrest.length)
    ? `<div class="reveal"><div><h4 class="side-tag">左派的說明</h4>${block(q.Lrest)}</div><div><h4 class="side-tag">右派的說明</h4>${block(q.Rrest)}</div></div>` : '';
  const explain = full && q.explain.length
    ? `<details class="explain"><summary>這題在問什麼</summary>${block(q.explain)}</details>` : '';
  const btnL = `<button class="ans" type="button" data-side="L" aria-pressed="false">${md(q.Lfirst)}<span class="label">${esc(q.Llabel)}</span></button>`;
  const btnR = `<button class="ans" type="button" data-side="R" aria-pressed="false">${md(q.Rfirst)}<span class="label">${esc(q.Rlabel)}</span></button>`;
  return `<li class="q">
        <div class="q-head">
          <span class="q-n num">${n} / ${total}</span>
          <h3>${esc(q.title)}</h3>
          ${q.scene ? `<p class="scene">${esc(q.scene)}</p>` : ''}
        </div>
        <div class="q-answers">
          ${swap ? btnR + btnL : btnL + btnR}
        </div>
        ${reveal}
        ${explain}
      </li>`;
}

const TONE = ['d5', 'd4', 'd3', 'd2', 'd1', 'd0', 'd1', 'g', 'd3', 'd4', 'd5'];
const meter = (placeholder) => `<div class="meter" data-meter>
        <div class="meter-band" aria-hidden="true">${TONE.map((t) => `<i class="${t}"></i>`).join('')}<span class="meter-marker"></span></div>
        <p class="meter-text" aria-live="polite">${placeholder}</p>
        <div class="meter-axis" aria-hidden="true"><span>左端</span><span>中間偏左</span><span>保守價值</span><span>右端</span></div>
        <p class="meter-note">測驗的答案只會落在中間五格。兩端的激進，不在題目裡。</p>
      </div>`;
const payoff = (forum) => `<div class="payoff">
        <p class="payoff-lead">金色這一塊是保守價值。它不在光譜的最右端：本會的價值主張之一是「反對<strong>激進</strong>與<strong>顛覆</strong>」，兩端的激進都不是保守。</p>
        <ul class="steps">
          <li><a href="${forum}"><b>來聽左右大論壇</b><span>本會從2025年8月起辦了三場</span></a></li>
          <li><a href="day.html"><b>讀十分鐘知天下</b><span>每天的國際新聞，已有 2,088 天</span></a></li>
          <li><a href="mailto:fratwn2018@gmail.com?subject=%E5%8A%A0%E5%85%A5%E7%A6%8F%E5%92%8C%E6%9C%83"><b>寫信加入福和會</b><span class="num">fratwn2018@gmail.com</span></a></li>
        </ul>
      </div>`;

// ---------- Shared pieces ----------
function heroBand(label, en = false, cls = '') {
  const tone = ['d5', 'd4', 'd3', 'd2', 'd1', 'd0', 'd1', null, 'd3', 'd4', 'd5'];
  const bars = tone.map((t) => t
    ? `<div class="bar ${t}"></div>`
    : `<div class="slot"><div class="piece"><span${en === 'ja' ? ' lang="ja"' : en ? ' lang="en"' : ''}>${label}</span></div></div>`).join('');
  return `<div class="band ${cls}" role="img" aria-label="${en === 'ja' ? '左から右へ11本のバーが並ぶ政治のスペクトラム。中央より右の1本が空いていて、その上に金色のピースが浮かんでいる。' : en ? 'A political spectrum of eleven bars from left to right. One bar, right of the center, is missing. A gold piece hangs above the empty place.' : '一條從左到右、十一格的政治光譜。中間偏右的一格是空的，一塊金色的方塊懸在空格上方。'}">${bars}</div>
      <div class="band-axis" aria-hidden="true"><span>${en === 'ja' ? '左' : en ? 'Left' : '左'}</span><span>${en === 'ja' ? '右' : en ? 'Right' : '右'}</span></div>`;
}

function compareRows(rows, caption) {
  return `<figure class="slots">
        <div class="slots-row">
        ${rows.map(([country, party, tw, l]) => {
          const name = party.match(/<strong>(.+?)<\/strong>/)[1];
          return `<div class="slot-col${tw ? ' tw' : ''}">
          <div class="blk"><span>${name}</span></div>
          <p${l ? ` lang="${l}"` : ''}>${country}</p>
        </div>`;
        }).join('\n        ')}
        </div>
        <figcaption>${caption}</figcaption>
      </figure>`;
}

function workBand(labels, en = false) {
  const tone = ['d5', 'd4', 'd3', 'd2', 'd1', 'd0', 'd1', null, 'd3', 'd4', 'd5'];
  const ids = ['w-forum', 'w-defense', 'w-intl', 'w-daily', 'w-opinion'];
  const bars = tone.map((t) => t
    ? `<div class="bar ${t}"></div>`
    : `<div class="slot filled"><ul class="stack">${labels.map((l, i) => `<li><a href="#${ids[i]}">${l}</a></li>`).join('')}</ul></div>`).join('');
  return `<nav class="workband" aria-label="${en ? 'Five areas of work' : '本會的五類工作'}">
      <div class="band fill">${bars}</div>
      <p class="workband-note">${en ? 'Five areas of work, stacked in the empty place. Each one links to its part below.' : '五類工作，疊起來補上光譜上空著的那一格。點一塊，跳到下面的說明。'}</p>
    </nav>`;
}

const pointsZh = d.valuePoints.points['zh-tw'].map((parts) => parts.map((p) => typeof p === 'string' ? esc(p) : `<strong>${esc(p.strong)}</strong>`).join(''));

// Opinion titles chosen because they name no party in Taiwan.
const opZh = d.opinions['zh-tw'].items.filter((x) => ['2026-07-21', '2026-06-30', '2026-06-09'].includes(x.date));
const opEn = d.opinions.en.items.filter((x) => /Bipartisanship|freedom not in vain|Go-Bag/.test(x.title));
const news3 = [d.day.items[0], d.day.items[11], d.day.items[14]];

const recentEvents = d.events.slice(0, 6);
// The 30 items of 2026-01-10 as bars, with gaps between the four areas.
function dayMini(en = false) {
  const it = d.day.items;
  const areas = [...new Set(it.map((x) => x.area))];
  return `<div class="daymini" aria-hidden="true">${it.map((x, i) => `<i${i && it[i - 1].area !== x.area ? ' class="first"' : ''}></i>`).join('')}</div>
          <p class="daymini-key"${en ? ' lang="zh-Hant"' : ''}>${areas.map((a) => `${a} <span class="num">${it.filter((x) => x.area === a).length}</span>`).join('　')}${en ? '' : ''}</p>`;
}

// ---------- Home (TW Mandarin) ----------
function home() {
  const s = d.slogan['zh-tw'];
  const homeQs = [quiz.core[1], quiz.core[2], quiz.core[3]];
  return `${head({ lang: 'zh-Hant', title: '福和會：保守價值並非守舊', desc: '在台灣的公共討論裡，保守價值這一塊常常空著。社團法人福和會2018年成立，倡議保守價值。' })}
${header('home')}
<main id="main">
  <section class="wrap hero animate" aria-labelledby="hero-h">
    <div class="hero-grid">
      ${heroBand('保守價值')}
      <h1 id="hero-h"><span>${s.headline.emphasis}</span><span>${s.headline.rest}</span></h1>
      <div class="hero-side">
        <blockquote>
          <p>「台灣長年來政治只分藍綠，不像歐美主要國家分左右。」</p>
          <cite>本會〈你是左派還是右派？大測驗〉</cite>
        </blockquote>
        <p class="lede">英國、日本、美國的政治光譜上，都有一個保守政黨。在台灣的公共討論裡，保守價值這一塊常常空著。社團法人福和會2018年成立，倡議的就是這一塊。</p>
        <div class="btn-row">
          <a class="btn solid" href="#quiz">看你在光譜的哪裡</a>
          <a class="btn line" href="#work">本會做的事</a>
        </div>
      </div>
      <p class="slogan-rest">
        <span class="values">${s.values.join('・')}</span>
        <span class="bridge">${s.bridge[0]}</span>
        <span class="name">${s.name}</span>
      </p>
    </div>
  </section>

  <section class="section wrap" id="values" aria-labelledby="values-h">
    <div class="sec-head">
      <h2 id="values-h">別的民主國家，光譜上都有這一塊</h2>
      <p class="intro">在英國、日本、美國，保守政黨是主要政黨之一。這是本會〈保守價值〉一文的說法。</p>
    </div>
    <div class="compare">
      <blockquote class="quote">
        <p>全球重要的民主國家，國內主要政黨之中，往往都有保守政黨，並經常是執政黨，例如英國的<strong>保守黨</strong>、日本的<strong>自民黨</strong>等等，或居於主要反對黨，如美國的<strong>共和黨</strong>。</p>
        <cite>本會〈保守價值〉</cite>
      </blockquote>
      ${compareRows([
        ['英國', '保守政黨：<strong>保守黨</strong>'],
        ['日本', '保守政黨：<strong>自民黨</strong>'],
        ['美國', '保守政黨：<strong>共和黨</strong>'],
        ['台灣', '保守價值：<strong>公共討論裡常空著</strong>', true],
      ], '依本會〈保守價值〉一文：英國、日本、美國的主要政黨裡，都有一個保守政黨。台灣這一格說的是公共討論裡的保守價值。<span class="sample">示意</span>')}
    </div>
    <div class="points">
      <h2>在台灣，<br>保守的意思是</h2>
      <ul>
        ${pointsZh.map((p) => `<li><b class="key" aria-hidden="true">${[...p.matchAll(/<strong>(.+?)<\/strong>/g)].map((m) => m[1]).join('・')}</b><span>${p}</span></li>`).join('\n        ')}
      </ul>
      <blockquote class="pull">
        <p>「所謂的保守，不是守舊，而是處理事情的態度以穩健為首要。」</p>
        <cite>本會〈你是左派還是右派？大測驗〉</cite>
      </blockquote>
    </div>
  </section>

  <section class="section dark" id="quiz" aria-labelledby="quiz-h">
    <div class="wrap" data-quiz>
      <div class="sec-head">
        <h2 id="quiz-h">你站在光譜的哪裡？</h2>
        <p class="intro">三個問題，取自本會的〈你是左派還是右派？大測驗〉。兩個答案的順序是打亂的，選了之後才會看到它屬於哪一派。</p>
      </div>
      <ol class="q-list">
      ${homeQs.map((q, i) => qItem(q, i + 1, 3, false)).join('\n      ')}
      </ol>
      ${meter('選了答案，你的位置就會出現在這條光譜上。')}
      ${payoff('#work')}
      <div class="btn-row" style="margin-top:40px"><a class="btn solid" href="quiz.html">做完整的12題測驗</a></div>
    </div>
  </section>

  <section class="section wrap" id="work" aria-labelledby="work-h">
    <div class="sec-head">
      <h2 id="work-h">福和會怎麼補上這一塊</h2>
      <p class="intro">2018年12月10日，福和會開記者會宣布成立。之後的工作分成五類。</p>
    </div>
    ${workBand(['論壇', '民防', '國際連結', '十分鐘知天下', '福和觀點'])}
    <ul class="work">
      <li id="w-forum">
        <h3>論壇</h3>
        <div class="body">
          <p class="lead-in">福和會左右大論壇，三場：</p>
          <ol class="forums"><li><b>第一場</b><span class="num">2025.08.16</span></li><li><b>第二場</b><span class="num">2025.10.18</span></li><li><b>第三場</b><span class="num">2026.01.17</span></li></ol>
          <p>另有健保（2020、2021）、勞動力（2022、2023）、能源暨零碳（2024）、食品安全（2024）與數位平台反詐欺（2026）國是論壇。</p>
        </div>
        <figure>${img('20260117_02', 640, '左右大論壇第三場，與談人坐在「左右大論壇」布條後方',)}<figcaption>福和會左右大論壇 第三場，2026年1月17日</figcaption></figure>
      </li>
      <li id="w-defense" class="wide">
        <h3>民防</h3>
        <figure class="wide-photo">${img('2026041113_05', 1600, '民防聯合演訓的隊員圍成一圈，手疊在一起', 'sizes="(max-width: 860px) 100vw, 60vw" srcset="images/2026041113_05-640.webp 640w, images/2026041113_05-1600.webp 1600w"')}<figcaption>福和會2026民防聯合演訓</figcaption></figure>
        <div class="body">
          <ul class="facts">
            <li><span class="num">2025.04.26</span><span>福和會2025民防聯合演訓，竹山，總規模百人</span></li>
            <li><span class="num">2025.09.27</span><span>福和會2025民防論壇</span></li>
            <li><span class="num">2026.04.11</span><span>福和會2026民防聯合演訓</span></li>
          </ul>
          <p>2025年的聯訓是全國各自訓團第一次聯合演訓。民防人員的目標是救災和救難，不直接參與軍事衝突。</p>
          <a class="more" href="event.html">看2025民防聯合演訓的34張照片</a>
        </div>
        
      </li>
      <li id="w-intl" class="half">
        <h3>國際連結</h3>
        <div class="body">
          <ul class="facts">
            <li><span class="num">2019.02.27</span><span>參加美國保守聯盟的 <span lang="en">CPAC 2019</span></span></li>
            <li><span class="num">2019.08.31</span><span>參加日本 <span lang="en">J-CPAC 2019</span>，參與2節座談並發表主題演講</span></li>
            <li><span class="num">2023.08.24</span><span>訪日，會見經濟保障大臣高市早苗</span></li>
            <li><span class="num">2024.07.12</span><span>協辦日本戰略研究論壇「台灣海峽危機政策模擬」兵棋推演</span></li>
          </ul>
        </div>
      </li>
      <li id="w-daily" class="half">
        <h3>十分鐘知天下</h3>
        <div class="body">
          <p>工作人員每天整理國際新聞，分成印太、歐俄、美洲、亞非四區。每則一兩句，附原始報導的連結。到現在共有 <span class="num">2,088</span> 天。</p>
          ${dayMini()}
          <a class="more" href="day.html">看2026年1月10日的全部30則</a>
        </div>
        <ul class="titles news" aria-label="2026年1月10日的三則">
          ${news3.map((n) => `<li><span class="tag">${esc(n.region)}</span><a href="${esc(n.href)}">${esc(n.text)}</a></li>`).join('\n          ')}
        </ul>
      </li>
      <li id="w-opinion" class="op">
        <h3>福和觀點</h3>
        <div class="body">
          <p>本會理事寫給報紙的評論。中文共 <span class="num">308</span> 則，其中 <span class="num">271</span> 則刊在《自由時報》言論版。另有日文 <span class="num">59</span> 則、英文 <span class="num">57</span> 則。</p>
        </div>
        <ul class="titles">
          ${opZh.map((o) => `<li><span class="num">${dot(o.date)}</span><a href="${esc(o.href)}">${esc(o.title.replace('【福和觀點】', ''))}</a></li>`).join('\n          ')}
        </ul>
      </li>
    </ul>
  </section>

  <section class="section wrap" id="next" aria-labelledby="next-h">
    <div class="sec-head"><h2 id="next-h">下一場活動</h2></div>
    <div class="next">
      <article class="next-card">
        <p class="date"><span class="num">2027.01.16</span><span class="sample">示意</span></p>
        <h3>福和會左右大論壇 第四場<span class="sample">示意</span></h3>
        <p class="muted">台北</p>
        <p class="note">下一場活動的日期、主題與地點還沒公布。這張卡片用示意資料排版。</p>
      </article>
      <div class="recent">
        <h3>最近的活動</h3>
        <ul>
          ${recentEvents.map((e) => `<li><span class="num">${dot(e.date)}</span><span>${esc(e.title['zh-tw'])}</span></li>`).join('\n          ')}
        </ul>
      </div>
    </div>
    <div class="join" id="join">
      <h2>加入福和會，或捐款支持</h2>
      <div class="body">
        <p>想參加論壇、民防訓練，或加入本會，請寫信到 <a href="mailto:fratwn2018@gmail.com" class="num">fratwn2018@gmail.com</a>。</p>
        <div class="btn-row">
          <a class="btn solid" href="mailto:fratwn2018@gmail.com?subject=%E5%8A%A0%E5%85%A5%E7%A6%8F%E5%92%8C%E6%9C%83">寫信申請入會</a>
          <a class="btn line" href="#join" aria-describedby="donate-note">捐款方式<span class="sample">示意</span></a>
        </div>
        <p id="donate-note" style="font-size:14px;margin-top:14px">捐款方式還沒放上網站，這個按鈕是示意。</p>
      </div>
    </div>
  </section>
</main>
${footer()}`;
}

// ---------- English home ----------
function en() {
  const s = d.slogan.en;
  const pts = [
    'Solve problems in a <strong>steady</strong> and <strong>practical</strong> way.',
    'Grow and <strong>develop</strong> with <strong>sustainable</strong>, long-term thinking.',
    'Respect <strong>individual rights</strong>. Give everyone <strong>equal opportunity</strong>.',
    'Protect the <strong>free market</strong>. Reduce <strong>government intervention</strong>.',
    'Oppose <strong>radical</strong> change and <strong>subversion</strong>.',
    'Oppose <strong>communist totalitarian rule</strong>.',
  ];
  const q = d.valuePoints.quote.en;
  return `${head({ lang: 'en', title: 'FRA Taiwan: Conservative Value is Right!', desc: 'In Taiwan’s public discussion, the place of conservative values is often empty. FRA Taiwan, a civic association founded in 2018, speaks for these values.' })}
${header('home', true)}
<main id="main">
  <section class="wrap hero animate" aria-labelledby="hero-h">
    <div class="hero-grid">
      ${heroBand('Conservative', true)}
      <h1 id="hero-h">${esc(s.headline.emphasis)}</h1>
      <div class="hero-side">
        <blockquote>
          <p style="font-weight:600">“Taiwan’s politics has long been split into Blue and Green, not into Left and Right like the main democracies of Europe and America.”</p>
          <cite>FRA quiz “Are you left or right?” Translated from TW Mandarin.</cite>
        </blockquote>
        <p class="lede">The UK, Japan and the US each have a conservative party on their political spectrum. In Taiwan’s public discussion, the place of conservative values is often empty. FRA Taiwan, a civic association founded in December 2018, speaks for these values.</p>
        <div class="btn-row">
          <a class="btn solid" href="#work">What we do</a>
          <a class="btn line" href="quiz.html" hreflang="zh-Hant">Take the quiz (TW Mandarin)</a>
        </div>
      </div>
      <p class="slogan-rest">
        <span class="values">${esc(s.headline.rest)}</span>
        ${s.bridge.map((b) => `<span class="bridge">${esc(b)}</span>`).join('\n        ')}
        <span class="name">${esc(s.name)}</span>
      </p>
    </div>
  </section>

  <section class="section wrap" id="values" aria-labelledby="values-h">
    <div class="sec-head">
      <h2 id="values-h">Other democracies have this piece</h2>
      <p class="intro">In the UK, Japan and the US, a conservative party is one of the main parties. This is how FRA’s page on conservative values puts it.</p>
    </div>
    <div class="compare">
      <blockquote class="quote">
        <p>Among the main parties of major democracies, there is often a conservative party, and it is often in government, like the <strong>Conservative Party</strong> in the UK and the <strong>Liberal Democratic Party</strong> in Japan, or as the main opposition, like the <strong>Republican Party</strong> in the US.</p>
        <cite>FRA, “Conservative values”. Translated from TW Mandarin.</cite>
      </blockquote>
      ${compareRows([
        ['UK', 'Conservative party: <strong>Conservative Party</strong>'],
        ['Japan', 'Conservative party: <strong>Liberal Democratic Party</strong>'],
        ['US', 'Conservative party: <strong>Republican Party</strong>'],
        ['Taiwan', 'Conservative values: <strong>often empty in public debate</strong>', true],
      ], 'From FRA’s page on conservative values: the UK, Japan and the US each have a conservative party among their main parties. The Taiwan place stands for conservative values in public discussion.<span class="sample" lang="zh-Hant">示意</span>')}
    </div>
    <div class="points">
      <h2>What conservative means in Taiwan</h2>
      <ul>
        ${pts.map((p) => `<li><b class="key" aria-hidden="true">${[...p.matchAll(/<strong>(.+?)<\/strong>/g)].map((m) => m[1]).join(' · ')}</b><span>${p}</span></li>`).join('\n        ')}
      </ul>
      <blockquote class="pull">
        <p>${esc(q.text)}</p>
        <cite><a href="${esc(q.source.href)}">${esc(q.source.label)}</a></cite>
      </blockquote>
    </div>
  </section>

  <section class="section dark" id="forum" aria-labelledby="forum-h">
    <div class="wrap">
      <div class="sec-head">
        <h2 id="forum-h">Left and right, in public forums</h2>
        <p class="intro">Since August 2025, FRA has held three Left-Right Forums: on 16 August 2025, 18 October 2025 and 17 January 2026.</p>
      </div>
      <div class="compare">
        <div class="quote">
          <p>FRA’s quiz “Are you left or right?” asks 12 questions. One of them: your phone breaks. One answer smashes it on the floor: it is broken, so just get a new one. The other answer first checks whether the battery is simply empty, then checks the parts it can handle itself, and sends the phone for repair only when it cannot fix it.</p>
          <p class="muted" style="font-size:16px">The quiz is in TW Mandarin. Translated here in short.</p>
          <div class="btn-row"><a class="btn solid" href="quiz.html" hreflang="zh-Hant">Open the quiz (TW Mandarin)</a></div>
        </div>
        <figure style="grid-column:6/13;margin:0">${img('20260117_02', 1600, 'Speakers at the third Left-Right Forum, seated behind a banner with the forum name', 'sizes="(max-width: 860px) 100vw, 56vw" srcset="images/20260117_02-640.webp 640w, images/20260117_02-1600.webp 1600w"')}<figcaption class="muted" style="font-size:13px;margin-top:8px;color:#B9BFC4">The third Left-Right Forum, 17 January 2026</figcaption></figure>
      </div>
    </div>
  </section>

  <section class="section wrap" id="work" aria-labelledby="work-h">
    <div class="sec-head">
      <h2 id="work-h">How FRA fills the gap</h2>
      <p class="intro">FRA Taiwan announced its founding at a press conference on 10 December 2018. Its work falls into five areas.</p>
    </div>
    ${workBand(['Forums', 'Civil defense', 'International', 'World news', 'Viewpoints'], true)}
    <ul class="work">
      <li id="w-forum">
        <h3>Forums</h3>
        <div class="body">
          <p class="lead-in">Left-Right Forums, three so far:</p>
          <ol class="forums"><li><b>No. 1</b><span class="num">2025.08.16</span></li><li><b>No. 2</b><span class="num">2025.10.18</span></li><li><b>No. 3</b><span class="num">2026.01.17</span></li></ol>
          <p>Also national forums on healthcare (2020, 2021), the labor force (2022, 2023), energy and zero carbon (2024), food security (2024) and fraud on digital platforms (2026).</p>
        </div>
        <figure>${img('20250106_09', 640, 'Forum guests and audience, with an FRA banner held up in front',)}<figcaption>“Towards Permanent World Peace” forum with Mike Pompeo, 6 January 2025</figcaption></figure>
      </li>
      <li id="w-defense" class="wide">
        <h3>Civil defense</h3>
        <figure class="wide-photo">${img('2026041113_05', 1600, 'Civil defense volunteers in a circle, hands stacked together', 'sizes="(max-width: 860px) 100vw, 60vw" srcset="images/2026041113_05-640.webp 640w, images/2026041113_05-1600.webp 1600w"')}<figcaption>2026 Civil Defense Joint Exercise</figcaption></figure>
        <div class="body">
          <ul class="facts">
            <li><span class="num">2025.04.26</span><span>2025 Civil Defense Joint Exercise, Zhushan, over 100 people</span></li>
            <li><span class="num">2025.09.27</span><span>2025 Civil Defense Forum</span></li>
            <li><span class="num">2026.04.11</span><span>2026 Civil Defense Joint Exercise</span></li>
          </ul>
          <p>Civil defense teams train for rescue and relief. They do not take part directly in armed conflict.</p>
          <a class="more" href="event.html#en">See the 2025 exercise, with 34 photos</a>
        </div>
        
      </li>
      <li id="w-intl" class="half">
        <h3>International links</h3>
        <div class="body">
          <ul class="facts">
            <li><span class="num">2019.02.27</span><span>CPAC 2019, United States</span></li>
            <li><span class="num">2019.08.31</span><span>J-CPAC 2019, Japan: two panels and a keynote speech</span></li>
            <li><span class="num">2023.08.24</span><span>Visit to Japan, meeting Takaichi Sanae, then Minister for Economic Security</span></li>
            <li><span class="num">2024.07.12</span><span>Co-organized the 4th Taiwan Strait crisis policy simulation of the Japan Forum for Strategic Studies</span></li>
          </ul>
        </div>
      </li>
      <li id="w-daily" class="half">
        <h3><span lang="zh-Hant">十分鐘知天下</span></h3>
        <div class="body">
          <p>“The world in ten minutes”: FRA staff sum up the world news every day, in four areas, one or two sentences each, with a link to the source. The archive has <span class="num">2,088</span> days. It is in TW Mandarin.</p>
          ${dayMini(true)}
          <a class="more" href="day.html" hreflang="zh-Hant">See all 30 items of 10 January 2026</a>
        </div>
      </li>
      <li id="w-opinion" class="op">
        <h3>FRA Viewpoints</h3>
        <div class="body">
          <p>Opinion pieces by FRA directors in newspapers: <span class="num">57</span> in English, <span class="num">59</span> in Japanese and <span class="num">308</span> in TW Mandarin. Most TW Mandarin pieces appear in the Liberty Times.</p>
        </div>
        <ul class="titles">
          ${opEn.map((o) => `<li><span class="num">${dot(o.date)} · ${host(o.href)}</span><a href="${esc(o.href)}">${esc(o.title)}</a></li>`).join('\n          ')}
        </ul>
      </li>
    </ul>
  </section>

  <section class="section wrap" id="next" aria-labelledby="next-h">
    <div class="sec-head"><h2 id="next-h">Next event</h2></div>
    <div class="next">
      <article class="next-card">
        <p class="date"><span class="num">16 Jan 2027</span><span class="sample" lang="zh-Hant">示意</span></p>
        <h3>Left-Right Forum No. 4<span class="sample" lang="zh-Hant">示意</span></h3>
        <p class="muted">Taipei</p>
        <p class="note">Sample. The date, topic and place of the next event are not public yet. This card uses sample data for the layout.</p>
      </article>
      <div class="recent">
        <h3>Recent events</h3>
        <ul>
          <li><span class="num">2026.05.02</span><span>National forum on fighting fraud on digital platforms</span></li>
          <li><span class="num">2026.04.18</span><span>Lecture by Robert Tsao: civilization or barbarism, Taiwan’s choice</span></li>
          <li><span class="num">2026.04.11</span><span>2026 Civil Defense Joint Exercise</span></li>
          <li><span class="num">2026.04.11</span><span>Forum “Shield of Democracy: whole-of-society resilience in the First Island Chain”</span></li>
          <li><span class="num">2026.02.05</span><span>Forum on civil resilience in sudden disasters</span></li>
          <li><span class="num">2026.01.17</span><span>Third Left-Right Forum</span></li>
        </ul>
      </div>
    </div>
    <div class="join" id="join">
      <h2>Join FRA Taiwan, or donate</h2>
      <div class="body">
        <p>To join a forum, a civil defense training or FRA itself, write to <a href="mailto:fratwn2018@gmail.com">fratwn2018@gmail.com</a>.</p>
        <div class="btn-row">
          <a class="btn solid" href="mailto:fratwn2018@gmail.com?subject=Joining%20FRA%20Taiwan">Email us to join</a>
          <a class="btn line" href="#join" aria-describedby="donate-note">How to donate<span class="sample" lang="zh-Hant">示意</span></a>
        </div>
        <p id="donate-note" style="font-size:14px;margin-top:14px">Donation details are not on the website yet. This button is a sample.</p>
      </div>
    </div>
  </section>
</main>
${footer(true)}`;
}

// ---------- Japanese home (one sample page) ----------
function ja() {
  const s = d.slogan.ja;
  const e = d.event.text.ja;
  // Real lines from the Japanese "本会について" page that mention Japan.
  const japan = d.about.pages.ja.body.split('\n')
    .map((l) => l.match(/^- \*\*([\d.]+)(?:~[\d.]+)?\*\* (.+)$/))
    .filter((m) => m && /日本|北海道|安倍|産経|J-CPA|関西/.test(m[2]))
    .map((m) => [m[1], m[2]])
    .sort((a, b) => b[0].localeCompare(a[0]));
  return `${head({ lang: 'ja', title: '福和会：保守的な価値は時代遅れではありません', desc: '福和会は台湾の団体です。台湾と世界の保守主義をつなぐ架け橋をめざしています。', jp: true })}
${header('home', 'ja')}
<main id="main">
  <section class="wrap hero animate" aria-labelledby="hero-h">
    <div class="hero-grid">
      ${heroBand('保守主義', 'ja')}
      <h1 id="hero-h">${s.headline.emphasis}</h1>
      <div class="hero-side">
        <p class="ja-note"><span class="sample" lang="zh-Hant">示意</span>このページは日本語版の見本です。下の紹介文は仮の文章です。スローガン、年表、活動報告は本会サイトの日本語版から引用しています。</p>
        <p class="lede">福和会は2018年12月に台湾で設立されました。台湾の公共の議論に保守的な価値観を広める市民団体です。日本や米国の保守派との交流を続けています。<span class="sample" lang="zh-Hant">示意</span></p>
        <div class="btn-row">
          <a class="btn solid" href="#japan">日本との交流</a>
          <a class="btn line" href="event.html#ja">最新の活動</a>
        </div>
      </div>
      <p class="slogan-rest">
        <span class="values">${s.headline.rest}</span>
        <span class="values">${s.values.join('・')}</span>
        <span class="bridge">${s.bridge[0]}</span>
        <span class="name">${s.name}</span>
      </p>
    </div>
  </section>

  <section class="section wrap" id="japan" aria-labelledby="japan-h">
    <div class="sec-head">
      <h2 id="japan-h">日本との交流</h2>
      <p class="intro">本会サイト日本語版「${esc(d.about.pages.ja.frontMatter.title)}」の年表から、日本に関わる項目を抜き出しました。</p>
    </div>
    <div class="next">
      <article class="next-card ja-ev">
        <figure style="margin:0 0 20px">${img('20250426_31', 640, '赤いベストを着た民間防衛の隊員が、訓練センターの広場に集まっている', 'loading="lazy"')}</figure>
        <p class="muted" style="font-size:14px;margin:0">最新の活動報告</p>
        <h3>${esc(e.frontMatter.title)}</h3>
        <p>${esc(e.frontMatter.summary.replace(/[^。]*$/, ''))}</p>
        <p style="margin:16px 0 0"><a href="event.html#ja">報告の全文を読む</a></p>
      </article>
      <div class="recent ja-recent">
        <h3>年表より</h3>
        <ul>
          ${japan.map(([dt, t]) => `<li><span class="num">${dt}</span><span>${esc(t)}</span></li>`).join('\n          ')}
        </ul>
      </div>
    </div>
    <div class="join" id="contact">
      <h2>お問い合わせ</h2>
      <div class="body">
        <p>取材、講演、交流のご相談は、メールでお寄せください。<span class="sample" lang="zh-Hant">示意</span></p>
        <div class="btn-row">
          <a class="btn solid" href="mailto:fratwn2018@gmail.com">fratwn2018@gmail.com</a>
        </div>
      </div>
    </div>
  </section>
</main>
${footer('ja')}`;
}

// ---------- Event ----------
function event() {
  const e = d.event;
  const zh = e.text['zh-tw'].body.split('\n').map((l) => l.trim()).filter(Boolean);
  const stop = zh.indexOf('民視新聞報導');
  const body = zh.slice(0, stop);
  let html = '';
  let inList = false;
  for (const l of body) {
    if (/^\d\.\s/.test(l)) { if (!inList) { html += '<ol class="tasks">'; inList = true; } html += `<li>${esc(l.replace(/^\d\.\s*/, ''))}</li>`; continue; }
    if (inList) { html += '</ol>'; inList = false; }
    if (l.startsWith('「決定台灣命運')) { html += `<blockquote>${esc(l)}</blockquote>`; continue; }
    if (l.endsWith('：')) { html += `<h2>${esc(l.replace(/：$/, ''))}</h2>`; continue; }
    html += `<p>${esc(l)}</p>`;
  }
  const other = (lang) => {
    const lines = e.text[lang].body.split('\n').map((l) => l.trim()).filter(Boolean);
    const paras = lines.filter((l) => !/^(Focus Taiwan|ICRT|Taipei Times|Taiwan News):/.test(l));
    const press = lines.filter((l) => /^(Focus Taiwan|ICRT|Taipei Times|Taiwan News):/.test(l));
    return `<h2 style="margin-top:0">${esc(e.text[lang].frontMatter.title)}</h2>${paras.map((p) => `<p>${esc(p)}</p>`).join('')}
          <h2>${lang === 'en' ? 'English coverage' : '英語の報道'}</h2><ul>${press.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`;
  };
  const all = [...d.events].sort((a, b) => a.date.localeCompare(b.date));
  const ticks = all.map((x) => x.dir === e.dir
    ? `<span class="me" title="${dot(x.date)} ${esc(x.title['zh-tw'])}"></span>`
    : `<span class="${x.section === 'international' ? 'intl' : ''}" title="${dot(x.date)} ${esc(x.title['zh-tw'])}"></span>`).join('');
  const at = all.findIndex((x) => x.dir === e.dir) + 1;
  const teams = ['台南市民團協會', '嘉義防災自訓團', '高雄防災救護自訓團', '台中自訓團暨台中市民團協會', '林口防災自訓團', '板橋自訓團', '汐止自訓團', '桃源防災自訓團', '新竹曙豐防災研習社', '台灣災難醫療隊發展協會'];
  const ALT = [
    '講者在台上致詞，投影寫著「內政部政務次長 馬士元博士 致詞」，台前掛著「2025民防聯合演訓」布條',
    '參訓者揹著背包，從遊覽車下車',
    '參訓者在停車場的黑色廂型車旁交談',
    '參訓者在車旁交換名片',
    '報到處：參訓者在長桌前簽到',
    '報到處：揹著裝備的參訓者在桌前領資料',
    '內政部消防署訓練中心的大門，參訓者在門內排隊',
    '穿紅色背心的隊員低頭看黃色的報到單',
    '戴頭盔、揹大背包的隊員在大廳排隊',
    '大廳裡擠滿揹著裝備的參訓者',
    '參訓者彎腰在報到桌上填資料',
    '投影寫著「內政部政務次長 馬士元博士 致詞」，講者拿麥克風站在台上',
    '投影寫著「福和會理事長 陳彥升博士 致詞」，講者站在布條後方',
    '講者在「2025民防聯合演訓」布條後方拿麥克風說話',
    '講者面對坐滿紅色座椅的禮堂說話',
    '投影寫著「聯訓召集人 劉玉皙教授 致詞」，講者站在台上',
    '兩人在「演訓流程說明」的投影前說明流程',
    '投影寫著「現場指揮官 致詞」，戴帽的講者站在台上',
    '投影寫著「台南民團協會理事長 謝長穎 致詞」，穿紅色背心的講者說話',
    '觀摩來賓坐在會議室的長桌旁',
    '會議室裡的觀摩來賓',
    '會議室裡，一位女士拿麥克風發言',
    '會議室裡的與會者看著前方的投影',
    '會議室裡，有人在座位之間走動交談',
    '會議室三面投影都是福和會2025民防聯訓的簡報',
    '空的水泥室內空間，牆邊排著折疊椅與裝備',
    '一輛白色救護車停在建築旁，車身有紅十字',
    '訓練場上兩棟灰色大樓，牆上標著 T-2 與 T-1',
    '隊員坐在戶外潮濕的地面上集合',
    '穿紅色背心、戴頭盔的隊員在大樓前集合',
    '隊員在騎樓下站著聽說明',
    '夜間演練：隊員在大樓旁的暗處待命',
    '夜間演練：背上寫著「裁判」的人員坐在地上',
    '隊員在草地上排隊集合，有人撐傘',
  ];
  if (ALT.length !== e.gallery.length) throw new Error('alt count');
  const LEAD = [1, 2, 8, 10, 15, 27, 30, 32, 34];
  const order = [...LEAD, ...e.gallery.map((_, i) => i + 1).filter((n) => !LEAD.includes(n))];
  const gallery = order.map((n, k) => {
    const name = e.gallery[n - 1].replace(/\.jpg$/i, '');
    const lead = k < LEAD.length;
    return `<li${lead ? '' : ' class="more"'}><button type="button" data-full="images/${name}-1600.webp" aria-label="放大照片：${esc(ALT[n - 1])}">${img(name, 640, ALT[n - 1], lead ? '' : 'loading="lazy"')}</button></li>`;
  }).join('\n      ');
  return `${head({ lang: 'zh-Hant', title: '福和會2025民防聯合演訓｜福和會', desc: e.text['zh-tw'].frontMatter.summary, jp: true })}
${header('event')}
<main id="main">
  <div class="wrap page-head">
    <p class="crumbs"><a href="index.html">首頁</a> / <a href="index.html#work">本會的工作</a> / 民防</p>
    <h1>${esc(e.text['zh-tw'].frontMatter.title)}</h1>
    <dl class="meta">
      <div><dt>日期</dt><dd class="num">2025.04.26–27</dd></div>
      <div><dt>地點</dt><dd>竹山 內政部消防署訓練中心</dd></div>
      <div><dt>規模</dt><dd>百人，10個團體</dd></div>
      <div><dt>照片</dt><dd class="num">34</dd></div>
    </dl>
    <div class="tl" id="timeline">
      <div class="tl-bars" role="img" aria-label="福和會從2018年12月到2026年5月的 56 場活動。這一場是第 ${at} 場。">${ticks}</div>
      <div class="tl-axis" aria-hidden="true"><span>2018.12</span><span>2026.05</span></div>
      <p class="tl-note">福和會從2018年12月到2026年5月的 56 場活動，一格一場。金色是這一場，深色是國際活動。</p>
    </div>
  </div>
  <div class="wrap">
    <figure class="hero-photo">${img('20250426_31', 1600, '民防隊員穿著紅色背心，在訓練中心的空地上集合', 'fetchpriority="high" sizes="(max-width: 1440px) 100vw, 1312px" srcset="images/20250426_31-640.webp 640w, images/20250426_31-1600.webp 1600w"')}<figcaption>暖區搜救演練前，各隊在空地集合。</figcaption></figure>
    <div class="article">
      <div class="text">
        <div class="tabs" role="tablist" aria-label="文章語言">
          <button role="tab" type="button" id="t-zh" aria-controls="p-zh" aria-selected="true" data-hash="zh">中文</button>
          <button role="tab" type="button" id="t-ja" aria-controls="p-ja" aria-selected="false" data-hash="ja" lang="ja">日本語</button>
          <button role="tab" type="button" id="t-en" aria-controls="p-en" aria-selected="false" data-hash="en" lang="en">English</button>
        </div>
        <div class="panel" id="p-zh" role="tabpanel" aria-labelledby="t-zh">${html}</div>
        <div class="panel" id="p-ja" role="tabpanel" aria-labelledby="t-ja" lang="ja">${other('ja')}</div>
        <div class="panel" id="p-en" role="tabpanel" aria-labelledby="t-en" lang="en">${other('en')}</div>
      </div>
      <aside aria-label="活動資料">
        <dl class="side-facts">
          <div><dt>主辦</dt><dd>福和會（首次主辦）</dd></div>
          <div><dt>協辦</dt><dd>麥迪克急救小組</dd></div>
          <div><dt>聯訓召集人</dt><dd>劉玉皙<br><span class="muted" style="font-weight:400;font-size:15px">福和會監事、總統府全社會防衛韌性委員會委員</span></dd></div>
          <div><dt>指揮官</dt><dd>吳正淙<br><span class="muted" style="font-weight:400;font-size:15px">福和會發起人之一</span></dd></div>
          <div><dt>參訓團體</dt><dd><ul>${teams.map((t) => `<li>${t}</li>`).join('')}</ul></dd></div>
        </dl>
      </aside>
    </div>
    <div class="gallery-head">
      <h2>照片 <span class="num">34</span> 張</h2>
      <p class="muted" style="margin:0">先看 9 張重點照片。點照片可以放大，用左右鍵切換。</p>
    </div>
    <ul class="gallery" id="gallery">
      ${gallery}
    </ul>
    <div class="btn-row" style="margin-top:24px"><button class="btn line more-btn" type="button" aria-controls="gallery" aria-expanded="false">看全部 <span class="num">34</span> 張</button></div>
    <section class="press" aria-labelledby="press-h">
      <h2 id="press-h">媒體報導 <span class="num">16</span> 則</h2>
      <ul>
        ${e.links.map((l) => `<li><a href="${esc(l.url)}">${esc(l.source)}</a><small>${host(l.url)}</small></li>`).join('\n        ')}
      </ul>
    </section>
  </div>
  <div style="height:128px"></div>
  <dialog class="lightbox" id="lightbox" aria-label="照片">
    <div class="lb-inner">
      <img src="images/20250426_01-1600.webp" alt="">
      <div class="lb-bar">
        <button type="button" data-prev>上一張</button>
        <span class="count num">1 / 34</span>
        <span class="btn-row"><button type="button" data-next>下一張</button><button type="button" data-close>關閉</button></span>
      </div>
    </div>
  </dialog>
</main>
${footer()}`;
}

// ---------- Day ----------
function day() {
  const items = d.day.items;
  const areas = [...new Set(items.map((x) => x.area))];
  let n = 0;
  const bars = items.map((x, i) => `<a class="${i && items[i - 1].area !== x.area ? 'first' : ''}" href="#item-${i + 1}" tabindex="-1" aria-hidden="true" title="${esc(x.region)}：${esc(x.text)}"></a>`).join('');
  const keys = areas.map((a) => {
    const c = items.filter((x) => x.area === a).length;
    return `<a href="#area-${areas.indexOf(a)}" style="flex:${c}">${a}<span>${c}</span></a>`;
  }).join('');
  const sections = areas.map((a, ai) => {
    const list = items.map((x, i) => [x, i]).filter(([x]) => x.area === a);
    return `<section class="area" id="area-${ai}" aria-labelledby="area-h-${ai}">
      <h2 id="area-h-${ai}">${a}<span class="num">${list.length} 則</span></h2>
      <ol>
        ${list.map(([x, i]) => { n++; return `<li id="item-${i + 1}"><span class="region">${esc(x.region)}</span><div class="item"><p>${esc(x.text)}</p><a href="${esc(x.href)}" lang="en">${host(x.href)}</a></div></li>`; }).join('\n        ')}
      </ol>
    </section>`;
  }).join('\n    ');
  return `${head({ lang: 'zh-Hant', title: '十分鐘知天下 2026.01.10｜福和會', desc: '2026年1月10日的國際新聞：印太、歐俄、美洲、亞非，共30則，附原始報導連結。' })}
${header('day')}
<main id="main">
  <div class="wrap page-head day-head">
    <p class="crumbs"><a href="index.html">首頁</a> / <a href="index.html#work">本會的工作</a> / 十分鐘知天下</p>
    <h1><span style="display:block;font-size:clamp(24px,2.4vw,32px);margin-bottom:18px">十分鐘知天下</span><span class="day-date" lang="en">2026.01.10</span></h1>
    <dl class="meta">
      <div><dt>星期</dt><dd>週六</dd></div>
      <div><dt>則數</dt><dd class="num">30</dd></div>
      <div><dt>地區</dt><dd>${areas.join('、')}</dd></div>
      <div><dt>整理</dt><dd>福和會工作人員</dd></div>
    </dl>
    <nav class="day-index" aria-label="依地區跳到">
      <div class="day-bars">${bars}</div>
      <div class="day-keys">${keys}</div>
    </nav>
  </div>
  <div class="wrap areas">
    ${sections}
    <nav class="pager" aria-label="前後一天">
      <a href="#main"><small>前一天<span class="sample">示意</span></small><b class="num">2026.01.09</b></a>
      <a href="#main"><small>後一天<span class="sample">示意</span></small><b class="num">2026.01.11</b></a>
    </nav>
    <div class="day-about"><p>十分鐘知天下由福和會工作人員每天整理，到現在共有 <span class="num">2,088</span> 天。每則只寫一兩句，點每則下方的網址，可以讀原始報導。前一天與後一天的連結是示意，正式網站會連到真的日期。</p></div>
  </div>
  <div style="height:96px"></div>
</main>
${footer()}`;
}

// ---------- Quiz ----------
function quizPage() {
  const total = quiz.core.length + quiz.applied.length;
  const intro = quiz.intro.join('');
  return `${head({ lang: 'zh-Hant', title: '你是左派還是右派？大測驗｜福和會', desc: '台灣長年來政治只分藍綠，不像歐美主要國家分左右。12個問題，看你在光譜的哪裡。' })}
${header('quiz')}
<main id="main">
  <div class="wrap page-head">
    <p class="crumbs"><a href="index.html">首頁</a> / 測驗</p>
    <h1>${esc(d.quiz.frontMatter.title)}</h1>
    <div class="quiz-intro" style="margin-top:40px">
      <p class="lead">${md(intro)}</p>
      <details>
        <summary>什麼是左膠？</summary>
        ${block(quiz.leftJiao)}
      </details>
    </div>
  </div>
  <section class="dark" aria-label="測驗" data-quiz>
    <div class="wrap">
      <div class="part-head">
        <h2>第一部：測驗開始</h2>
        <p>五個問題，每題一個情境、兩個答案。答案的順序是打亂的。選比較接近你想法的一個，選了之後會看到它屬於哪一派，以及完整說明。</p>
      </div>
      <ol class="q-list">
      ${quiz.core.map((q, i) => qItem(q, i + 1, total, true)).join('\n      ')}
      </ol>
      <div class="part-head">
        <h2>第二部：實例應用</h2>
        <p>${quiz.appliedIntro.map(md).join('')}</p>
      </div>
      <ol class="q-list">
      ${quiz.applied.map((q, i) => qItem(q, quiz.core.length + i + 1, total, true)).join('\n      ')}
      </ol>
      <div class="result" id="result">
        <div class="part-head" style="padding-bottom:0"><h2>你在光譜上的位置</h2><p>位置依你選的答案計算。全部選左派的答案，落在中間偏左；全部選右派的答案，落在金色的保守價值。沒有作答的題目不列入。</p></div>
        ${meter('還沒有作答。從第一題開始選。')}
        ${payoff('index.html#work')}
      </div>
    </div>
    <div class="dock" aria-label="作答進度">
      <div class="wrap">
        <b>你的光譜</b>
        <div class="cells" aria-hidden="true">${'<i></i>'.repeat(total)}</div>
        <span class="score"><span lang="zh-Hant">已答</span> <span data-score>0 / ${total}</span> <a href="#result" lang="zh-Hant">看結果</a></span>
      </div>
    </div>
  </section>
</main>
${footer()}`;
}

writeFileSync(`${OUT}index.html`, home());
writeFileSync(`${OUT}en.html`, en());
writeFileSync(`${OUT}ja.html`, ja());
writeFileSync(`${OUT}event.html`, event());
writeFileSync(`${OUT}day.html`, day());
writeFileSync(`${OUT}quiz.html`, quizPage());
console.log('written', quiz.core.length, quiz.applied.length);
