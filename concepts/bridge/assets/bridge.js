// 橋 The Bridge — shared script. Two jobs:
// 1. On the home pages, pointing at (or focusing) a row of the exchange list lights its arch
//    in the chart, and the reverse.
// 2. On the event page, the photo viewer: arrows to move, Esc to close.
(() => {
  // ---- 0. Photos load the normal way. Each frame shows the photo's main
  // colour until the photo arrives, so a frame is never an empty box.

  // Japan page: on wide screens, open each exchange's full text. On phones
  // it stays folded, so the page is not too long.
  if (matchMedia('(min-width: 761px)').matches) {
    document.querySelectorAll('details.chap-more').forEach((d) => { d.open = true; });
  }

  // ---- 1. Timeline: link rows and arches. Pointing at a row or an arch
  // lights both and shows the name under the chart. The chart is one Tab
  // stop: arrow keys move between arches, Enter jumps to the row.
  const chart = document.querySelector('.arch-chart');
  if (chart) {
    const rows = [...document.querySelectorAll('.ex[data-ex]')];
    const arches = [...chart.querySelectorAll('.arch')];
    const cap = document.querySelector('.chart-cap');
    const on = (id) => {
      chart.classList.toggle('has-on', Boolean(id));
      arches.forEach((g) => g.classList.toggle('is-on', g.dataset.ex === id));
      rows.forEach((r) => r.classList.toggle('is-on', r.dataset.ex === id));
      if (cap) {
        const g = arches.find((x) => x.dataset.ex === id);
        cap.textContent = g ? g.getAttribute('aria-label') : cap.dataset.hint;
        cap.classList.toggle('is-on', Boolean(g));
      }
    };
    const go = (id) => {
      const row = document.getElementById(`ex-${id}`);
      if (!row) return;
      const more = row.closest('details');
      if (more) more.open = true;
      row.tabIndex = -1;
      row.focus({ preventScroll: true });
      row.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    rows.forEach((r) => {
      r.addEventListener('mouseenter', () => on(r.dataset.ex));
      r.addEventListener('mouseleave', () => on(null));
    });
    arches.forEach((g, n) => {
      g.addEventListener('mouseenter', () => on(g.dataset.ex));
      g.addEventListener('mouseleave', () => on(null));
      g.addEventListener('focus', () => { on(g.dataset.ex); g.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
      g.addEventListener('blur', () => on(null));
      g.addEventListener('click', () => go(g.dataset.ex));
      g.addEventListener('keydown', (e) => {
        let m = null;
        if (e.key === 'ArrowRight') m = n + 1;
        if (e.key === 'ArrowLeft') m = n - 1;
        if (e.key === 'Home') m = 0;
        if (e.key === 'End') m = arches.length - 1;
        if (m !== null && arches[m]) {
          e.preventDefault();
          g.tabIndex = -1; arches[m].tabIndex = 0; arches[m].focus();
        }
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(g.dataset.ex); }
      });
    });
  }

  // ---- 2. Photo viewer.
  const viewer = document.querySelector('.viewer');
  const items = [...document.querySelectorAll('.g-item')];
  if (!viewer || !items.length || typeof viewer.showModal !== 'function') return;
  const img = viewer.querySelector('img');
  const count = viewer.querySelector('.v-count');
  let i = 0;
  let opener = null;
  const show = (n) => {
    i = (n + items.length) % items.length;
    const a = items[i];
    img.src = a.dataset.full;
    img.width = Number(a.dataset.w);
    img.height = Number(a.dataset.h);
    img.alt = a.querySelector('img').alt;
    count.textContent = `${i + 1} / ${items.length}　${img.alt}`;
  };
  items.forEach((a, n) => a.addEventListener('click', (e) => {
    e.preventDefault();
    opener = a;
    show(n);
    viewer.showModal();
  }));
  viewer.querySelector('.v-prev').addEventListener('click', () => show(i - 1));
  viewer.querySelector('.v-next').addEventListener('click', () => show(i + 1));
  viewer.querySelector('.v-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(i - 1);
    if (e.key === 'ArrowRight') show(i + 1);
  });
  viewer.addEventListener('click', (e) => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener('close', () => { if (opener) opener.focus(); });
})();
