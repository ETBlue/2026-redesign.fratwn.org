// 觀點 The Opinion Page — small scripts shared by all pages.
// Every part checks that its elements exist, so one file serves every page.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // The nav shows the small mark once the masthead has scrolled away.
  const mast = $('.mast');
  const nav = $('.nav');
  if (mast && nav && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => nav.classList.toggle('stuck', !e.isIntersecting)).observe(mast);
  }

  // Phone menu: one button opens the list. On wide screens the button is hidden.
  const tog = $('.nav-toggle');
  if (tog) {
    const list = document.getElementById(tog.getAttribute('aria-controls'));
    tog.addEventListener('click', () => {
      const open = tog.getAttribute('aria-expanded') !== 'true';
      tog.setAttribute('aria-expanded', String(open));
      list.classList.toggle('open', open);
    });
    list.addEventListener('click', (e) => { if (e.target.closest('a')) { tog.setAttribute('aria-expanded', 'false'); list.classList.remove('open'); } });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && tog.getAttribute('aria-expanded') === 'true') { tog.click(); tog.focus(); } });
  }

  // Week record: the marks fill in once, when the record comes into view.
  const recs = $$('.record, .strip-l');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((list) => {
      for (const e of list) if (e.isIntersecting) { e.target.classList.add('go'); io.unobserve(e.target); }
    }, { threshold: 0.2 });
    recs.forEach((r) => io.observe(r));
  } else recs.forEach((r) => r.classList.add('go'));

  // Topic index: one panel at a time.
  const tabs = $$('.tp-btn');
  tabs.forEach((b) => b.addEventListener('click', () => {
    tabs.forEach((t) => {
      const on = t === b;
      t.setAttribute('aria-pressed', String(on));
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.toggleAttribute('data-hidden', !on);
    });
  }));

  // "Show the rest" buttons.
  $$('.more-btn').forEach((b) => b.addEventListener('click', () => {
    const panel = document.getElementById(b.dataset.moreFor);
    const first = $('li[data-more]', panel);
    $$('li[data-more]', panel).forEach((li) => li.classList.add('shown'));
    b.remove();
    const link = first && $('a, .nolink', first);
    if (link) { link.setAttribute('tabindex', link.tagName === 'A' ? '0' : '-1'); link.focus(); }
  }));

  // Writer archive: filter by language and by topic. A topic filter shows TW Mandarin pieces only.
  const fbtns = $$('.f-btn');
  const tbtns = $$('.t-btn');
  const state = { lang: 'all', topic: 'all', q: '' };
  const q = $('#q');
  const applyFilter = () => {
    let total = 0;
    $$('.ar-year').forEach((sec) => {
      let n = 0;
      $$('.ar-list li', sec).forEach((li) => {
        const okLang = state.lang === 'all' || li.dataset.lang === state.lang;
        const okTopic = state.topic === 'all' || li.dataset.topic === state.topic;
        const okQ = !state.q || li.textContent.toLowerCase().includes(state.q);
        li.hidden = !(okLang && okTopic && okQ);
        if (!li.hidden) n++;
      });
      total += n;
      sec.classList.toggle('empty', n === 0);
      const c = $('.ar-n', sec); if (c) c.textContent = `${n} 篇`;
    });
    const out = $('.ar-count'); if (out) out.textContent = `顯示 ${total} 篇`;
  };
  if (q) q.addEventListener('input', () => { state.q = q.value.trim().toLowerCase(); applyFilter(); });
  fbtns.forEach((b) => b.addEventListener('click', () => {
    state.lang = b.dataset.filter;
    fbtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (state.lang === 'en' && state.topic !== 'all') { state.topic = 'all'; tbtns.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.topic === 'all'))); }
    applyFilter();
  }));
  tbtns.forEach((b) => b.addEventListener('click', () => {
    state.topic = b.dataset.topic;
    tbtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (state.topic !== 'all' && state.lang === 'en') { state.lang = 'all'; fbtns.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.filter === 'all'))); }
    applyFilter();
  }));

  // Photo viewer on the event page.
  const lb = $('.lb');
  const photos = $$('.ph');
  if (lb && photos.length && typeof lb.showModal === 'function') {
    const im = $('.lb-img', lb); const cap = $('.lb-cap', lb); const n = $('.lb-n', lb);
    let k = 0; let opener = null;
    const show = (i) => {
      k = (i + photos.length) % photos.length;
      const p = photos[k]; const alt = $('img', p).alt;
      im.src = p.dataset.full; im.width = +p.dataset.w; im.height = +p.dataset.h; im.alt = alt;
      cap.textContent = alt; n.textContent = `${k + 1} / ${photos.length}`;
    };
    photos.forEach((p, i) => p.addEventListener('click', () => { opener = p; show(i); lb.showModal(); $('.lb-close', lb).focus(); }));
    $('.lb-prev', lb).addEventListener('click', () => show(k - 1));
    $('.lb-next', lb).addEventListener('click', () => show(k + 1));
    $('.lb-close', lb).addEventListener('click', () => lb.close());
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(k - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); show(k + 1); }
    });
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
    lb.addEventListener('close', () => { if (opener) opener.focus(); });
  }
})();
