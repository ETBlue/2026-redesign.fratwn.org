// 全站共用互動
document.documentElement.classList.add('js');

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const D = window.FRA;

/* ---------- header：捲動後變實底，往下捲時收起 ---------- */
(() => {
  const head = $('.site-head');
  if (!head) return;
  let last = 0;
  const onScroll = () => {
    const y = window.scrollY;
    head.classList.toggle('is-solid', y > 40);
    head.classList.toggle('is-hidden', y > 400 && y > last && !head.classList.contains('is-open'));
    last = y;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const btn = $('.menu-btn');
  btn?.addEventListener('click', () => {
    const open = head.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', open);
    btn.querySelector('span').textContent = open ? '關閉' : '選單';
    document.body.style.overflow = open ? 'hidden' : '';
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && head.classList.contains('is-open')) btn.click();
  });
})();

/* ---------- toast ---------- */
const toast = (msg) => {
  let t = $('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.classList.add('is-on');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('is-on'), 2400);
};

/* ---------- 複製捐款帳號 ---------- */
$$('[data-copy]').forEach((b) => {
  b.addEventListener('click', async () => {
    const text = b.dataset.copy;
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = Object.assign(document.createElement('textarea'), { value: text });
      document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    const label = b.querySelector('span');
    const orig = label.textContent;
    b.dataset.done = ''; label.textContent = b.dataset.doneText || '已複製帳號';
    toast(b.dataset.doneText ? `${b.dataset.doneText}: ${text}` : `已複製 ${text}`);
    setTimeout(() => { delete b.dataset.done; label.textContent = orig; }, 2400);
  });
});

/* ---------- 年份分組 ---------- */
const byYear = (list) => list.reduce((m, e) => {
  const y = e.d.slice(0, 4);
  (m[y] ||= []).push(e);
  return m;
}, {});

const dateLabel = (e) => {
  const md = e.d.slice(5);
  return e.end ? `${md}–${e.end}` : md;
};

/* ---------- 首頁：航海日誌 ---------- */
(() => {
  const track = $('#log-track');
  if (!track) return;
  const groups = byYear([...D.events].reverse());
  track.innerHTML = Object.entries(groups).map(([y, list]) => `
    <section class="log-year" aria-label="${y} 年">
      <h3>${y}</h3>
      <ol>${list.map((e) => `<li class="t-${e.type}"><span class="num">${dateLabel(e)}</span>${e.t}</li>`).join('')}</ol>
    </section>`).join('');

  // 拖曳捲動
  let down = false, sx = 0, sl = 0, moved = false;
  track.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = track.scrollLeft; track.classList.add('is-drag'); });
  window.addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 3) moved = true; track.scrollLeft = sl - dx; });
  window.addEventListener('pointerup', () => { down = false; track.classList.remove('is-drag'); });
  track.addEventListener('click', (e) => { if (moved) e.preventDefault(); }, true);

  const go = (dir) => track.scrollBy({ left: dir * track.clientWidth * 0.8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $('#log-prev')?.addEventListener('click', () => go(-1));
  $('#log-next')?.addEventListener('click', () => go(1));
  // 預設停在最新的一年
  requestAnimationFrame(() => { track.scrollLeft = track.scrollWidth; });
})();

/* ---------- 首頁：工作線計數 ---------- */
$$('[data-count]').forEach((el) => {
  const n = D.events.filter((e) => e.type === el.dataset.count).length;
  el.textContent = `${n} 場紀錄`;
});

/* ---------- 活動頁：總表與篩選 ---------- */
(() => {
  const list = $('#archive');
  if (!list) return;
  const chips = $('#chips');
  const sel = $('#year');
  const status = $('#archive-status');
  const params = new URLSearchParams(location.search);
  let type = D.types[params.get('type')] ? params.get('type') : 'all';
  let year = 'all';

  const years = [...new Set(D.events.map((e) => e.d.slice(0, 4)))];
  sel.innerHTML = `<option value="all">全部年份</option>${years.map((y) => `<option value="${y}">${y}</option>`).join('')}`;

  const types = Object.entries(D.types);
  chips.innerHTML = [['all', '全部'], ...types].map(([k, v]) => {
    const n = k === 'all' ? D.events.length : D.events.filter((e) => e.type === k).length;
    return `<button type="button" class="chip" data-type="${k}" aria-pressed="${k === type}">${v}<span class="n">${n}</span></button>`;
  }).join('');

  const render = () => {
    const rows = D.events.filter((e) => (type === 'all' || e.type === type) && (year === 'all' || e.d.startsWith(year)));
    const groups = byYear(rows);
    list.innerHTML = rows.length ? Object.entries(groups).sort((a, b) => b[0] - a[0]).map(([y, es]) => `
      <li class="year-mark"><span>${y}</span></li>
      ${es.map((e) => `
        <li class="${e.img ? 'has-img' : ''}">
          <span class="num">${dateLabel(e)}</span>
          <span class="ttl">${e.url ? `<a class="inline-link" href="${e.url}">${e.t}</a>` : e.t}${e.note ? `<small>${e.note}</small>` : ''}</span>
          ${e.img ? `<span class="ph"><img src="${e.img}" alt="${e.t} 活動照片" loading="lazy" width="440" height="293"></span>` : `<span class="tag t-${e.type}"><i aria-hidden="true"></i>${D.types[e.type]}</span>`}
        </li>`).join('')}`).join('')
      : '<li class="empty">此條件下尚無活動紀錄，請調整年份或類型。</li>';
    status.textContent = `共 ${rows.length} 筆`;
    const url = new URL(location);
    type === 'all' ? url.searchParams.delete('type') : url.searchParams.set('type', type);
    history.replaceState(null, '', url);
  };

  chips.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    type = b.dataset.type;
    $$('.chip', chips).forEach((c) => c.setAttribute('aria-pressed', c === b));
    render();
  });
  sel.addEventListener('change', () => { year = sel.value; render(); });
  render();
})();

/* ---------- 關於頁：成員 ---------- */
(() => {
  const el = $('#board');
  if (!el) return;
  el.innerHTML = D.board.map((m, i) => `
    <article class="${i < 2 ? 'lead' : ''}">
      <span class="r">${m.r}</span>
      <h3>${m.n}</h3>
      <ul>${m.b.map((x) => `<li>${x}</li>`).join('')}</ul>
    </article>`).join('');
  const mem = $('#memorial');
  if (mem) mem.innerHTML = D.remembered.map((m) => `
    <article><span class="num">${m.y}</span><h3>${m.n}</h3><p>${m.r}。${m.b}</p></article>`).join('');
})();

/* ---------- 觀點頁 / 首頁：專欄 ---------- */
$$('[data-columns]').forEach((ul) => {
  const n = Number(ul.dataset.columns) || D.columns.length;
  ul.innerHTML = D.columns.slice(0, n).map((c) => `
    <li><a href="${c.url}" target="_blank" rel="noopener">
      <span>${c.t}<span class="src">刊於《自由時報》<span class="vh">（另開新視窗）</span></span></span>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 16 16 8M9 8h7v7"/></svg></a></li>`).join('');
});

/* ---------- 只有一種進場動畫：年份描邊字 ---------- */
(() => {
  const els = $$('.reveal');
  if (!els.length) return;
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -10% 0px' });
  els.forEach((el) => io.observe(el));
})();
