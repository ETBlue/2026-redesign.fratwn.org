// 光譜 The Spectrum — shared script: menu, quiz, language tabs, photo viewer.
(() => {
  const root = document.documentElement;
  root.classList.remove('no-js');
  root.classList.add('js');
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // Menu on narrow screens.
  const menuBtn = $('.menu-btn');
  const nav = $('#nav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
  }

  // Quiz: each answer is a left (L) or a right (R) answer. Their order on screen is mixed.
  for (const quiz of $$('[data-quiz]')) {
    const qs = $$('.q', quiz);
    const total = qs.length;
    const meter = $('[data-meter]', quiz);
    const cells = $$('.cells i', quiz);
    const score = $('[data-score]', quiz);

    const update = () => {
      const picked = qs.map((q) => $('.ans[aria-pressed="true"]', q)?.dataset.side || null);
      const answered = picked.filter(Boolean).length;
      const right = picked.filter((s) => s === 'R').length;
      cells.forEach((c, i) => { c.className = picked[i] || ''; });
      if (score) score.textContent = `${answered} / ${total}`;
      if (!meter) return;
      const bars = $$('.meter-band i', meter);
      const marker = $('.meter-marker', meter);
      const text = $('.meter-text', meter);
      if (!answered) return;
      // Conservative values sit on the gold piece (bar 8), not at the far end.
      // All left answers land on bar 4, all right answers on bar 8, a mix near the middle.
      const share = right / answered;
      const slot = Math.round(3 + share * 4);
      bars.forEach((b, i) => b.classList.toggle('on', i === slot));
      marker.style.left = `calc((100% - 40px) / 11 * ${slot} + ${slot * 4}px)`;
      marker.classList.add('show');
      quiz.classList.toggle('is-gold', slot === 7);
      const left = answered - right;
      let where;
      if (slot === 7) where = '你的位置在金色這一塊：保守價值。';
      else if (slot >= 5) where = '你的位置在光譜中間，接近保守價值。';
      else where = '你的位置在光譜中間偏左。';
      const done = answered === total;
      text.innerHTML = `${where}<span class="muted">已答 ${answered} 題，共 ${total} 題：右派的答案 ${right} 題，左派的答案 ${left} 題。${done ? '' : '繼續作答，位置會跟著改變。'}</span>`;
    };

    for (const q of qs) {
      for (const btn of $$('.ans', q)) {
        btn.addEventListener('click', () => {
          for (const b of $$('.ans', q)) b.setAttribute('aria-pressed', String(b === btn));
          q.classList.add('done');
          update();
        });
      }
    }
    update();
  }

  // Language tabs on the event page.
  for (const tabs of $$('[role="tablist"]')) {
    const buttons = $$('[role="tab"]', tabs);
    const select = (btn) => {
      for (const b of buttons) {
        const on = b === btn;
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
        document.getElementById(b.getAttribute('aria-controls')).hidden = !on;
      }
    };
    buttons.forEach((b, i) => {
      b.addEventListener('click', () => select(b));
      b.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const next = buttons[(i + (e.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length];
        next.focus();
        select(next);
      });
    });
    const fromHash = buttons.find((b) => location.hash === `#${b.dataset.hash}`);
    select(fromHash || buttons[0]);
  }

  // Work band: mark it when it scrolls into view, so the pieces can drop in.
  const wb = $('.workband');
  if (wb) {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (es.some((x) => x.isIntersecting)) { wb.classList.add('in'); io.disconnect(); }
      }, { threshold: 0.35 });
      io.observe(wb);
    } else wb.classList.add('in');
  }

  // Event gallery: show the lead photos first, the rest on request.
  const moreBtn = $('.more-btn');
  const gal = $('#gallery');
  if (moreBtn && gal) {
    moreBtn.addEventListener('click', () => {
      gal.classList.add('all');
      moreBtn.setAttribute('aria-expanded', 'true');
      moreBtn.hidden = true;
      $('.more button', gal)?.focus();
    });
  }

  // Photo viewer for the event gallery.
  const lb = $('#lightbox');
  if (lb) {
    const items = $$('.gallery button');
    const img = $('img', lb);
    const count = $('.count', lb);
    let at = 0;
    const show = (i) => {
      at = (i + items.length) % items.length;
      const b = items[at];
      img.src = b.dataset.full;
      img.alt = b.querySelector('img').alt;
      count.textContent = `${at + 1} / ${items.length}`;
    };
    items.forEach((b, i) => b.addEventListener('click', () => { show(i); lb.showModal(); }));
    $('[data-prev]', lb).addEventListener('click', () => show(at - 1));
    $('[data-next]', lb).addEventListener('click', () => show(at + 1));
    $('[data-close]', lb).addEventListener('click', () => lb.close());
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') show(at - 1);
      if (e.key === 'ArrowRight') show(at + 1);
    });
    lb.addEventListener('close', () => items[at]?.focus());
  }
})();
