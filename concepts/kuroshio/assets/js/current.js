// 首頁主視覺：黑潮流線圖
// 菲律賓東方 → 台灣東岸 → 琉球 → 九州南方 → 日本本州外海
(() => {
  const canvas = document.getElementById('current');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 英文、日文頁用 data-names / data-pin 換地名
  const NAMES = JSON.parse(canvas.dataset.names || '{}');
  const PIN = canvas.dataset.pin || '福和會・台北';

  const C = {
    bg: 'rgba(11, 44, 61, 0.11)',
    bgSolid: '#0b2c3d',
    flow: [134, 207, 197],
    buoy: [242, 190, 46],
    land: 'rgba(237, 241, 240, 0.06)',
    landEdge: 'rgba(207, 224, 223, 0.55)',
    taiwan: '#edf1f0',
    grid: 'rgba(159, 180, 184, 0.13)',
    label: 'rgba(207, 224, 223, 0.75)',
  };

  // 經緯度（粗略海岸線，作為圖像而非地圖資料）
  const LAND = {
    taiwan: [[121.0, 25.05], [121.28, 25.18], [121.53, 25.3], [121.75, 25.15], [122.0, 25.0], [121.85, 24.6], [121.82, 24.35], [121.6, 24.0], [121.5, 23.6], [121.4, 23.25], [121.18, 22.78], [120.95, 22.35], [120.85, 21.92], [120.72, 21.95], [120.62, 22.3], [120.45, 22.5], [120.28, 22.62], [120.15, 23.0], [120.1, 23.4], [120.2, 23.8], [120.38, 24.15], [120.62, 24.45], [120.9, 24.8]],
    kyushu: [[129.8, 33.3], [130.4, 33.9], [131.0, 33.95], [131.6, 33.4], [131.7, 32.6], [131.4, 31.9], [131.1, 31.35], [130.7, 31.0], [130.2, 31.3], [130.25, 32.0], [130.15, 32.6], [129.8, 32.8]],
    shikoku: [[132.5, 33.0], [133.0, 32.75], [133.6, 33.4], [134.2, 33.3], [134.65, 33.9], [134.6, 34.2], [133.5, 34.35], [132.6, 33.95]],
    honshu: [[130.95, 34.0], [132.0, 34.6], [133.5, 35.5], [135.2, 35.65], [136.0, 36.0], [136.9, 37.1], [137.4, 37.4], [138.6, 37.9], [139.5, 38.6], [139.9, 40.0], [141.5, 40.0], [141.9, 39.0], [141.6, 38.3], [141.0, 38.2], [140.95, 37.2], [140.8, 36.4], [140.85, 35.72], [140.4, 35.2], [139.85, 34.95], [139.15, 34.7], [138.85, 34.6], [138.2, 34.62], [137.3, 34.6], [136.85, 34.3], [136.4, 33.95], [135.8, 33.45], [135.15, 33.85], [135.35, 34.55], [134.3, 34.7], [133.4, 34.45], [132.2, 34.0], [131.3, 33.95]],
    luzon: [[120.6, 18.5], [121.2, 18.6], [122.2, 18.45], [122.3, 17.1], [121.5, 15.9], [121.6, 14.6], [122.6, 14.2], [124.1, 13.0], [123.7, 12.7], [122.7, 13.2], [121.5, 13.7], [120.6, 14.3], [120.6, 14.8], [119.8, 16.3], [120.4, 16.6], [120.4, 17.6]],
  };
  const ISLES = [[123.0, 24.45, 1], [124.15, 24.4, 1.4], [125.3, 24.75, 1.2], [127.85, 26.45, 2.4], [128.3, 26.9, 1.4], [129.45, 28.3, 2], [130.55, 30.35, 1.6], [130.95, 30.55, 1.2], [121.95, 20.45, 1], [121.85, 19.6, 1], [118.4, 24.45, 1.2], [119.6, 23.55, 1.6]];
  const PLACES = [
    { n: '台北', p: [121.53, 25.05], hq: true },
    { n: '那霸', p: [127.68, 26.21] },
    { n: '東京', p: [139.7, 35.68] },
    { n: '馬尼拉', p: [120.98, 14.6] },
  ];
  // 黑潮主軸
  const PATH = [[124.8, 12.6], [123.6, 15.5], [122.9, 18.6], [122.45, 21.0], [122.3, 22.8], [122.75, 24.3], [123.7, 25.4], [125.4, 26.6], [127.2, 27.8], [129.0, 29.0], [130.3, 29.9], [131.6, 30.9], [133.2, 32.25], [135.4, 33.05], [137.6, 33.7], [139.6, 34.5], [141.0, 35.4], [142.8, 36.6], [145.5, 37.6]];

  const VIEW = { lon0: 117, lon1: 143.5, lat0: 12.5, lat1: 37.5 };
  const K = Math.cos((25 * Math.PI) / 180);

  let W, H, dpr, scale, ox, oy, samples, particles, running = false, raf;
  const mouse = { x: -9999, y: -9999 };

  const proj = ([lon, lat]) => [ox + (lon - VIEW.lon0) * K * scale, oy + (VIEW.lat1 - lat) * scale];

  const catmull = (pts, n) => {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      for (let j = 0; j < n; j++) {
        const t = j / n, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  };

  const layout = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const lonSpan = (VIEW.lon1 - VIEW.lon0) * K, latSpan = VIEW.lat1 - VIEW.lat0;
    const mobile = W < 760;
    if (mobile) {
      scale = Math.max(W * 1.25 / lonSpan, H * 0.62 / latSpan);
      // 讓台灣落在畫面中上方
      ox = W * 0.45 - (121 - VIEW.lon0) * K * scale;
      oy = H * 0.24 - (VIEW.lat1 - 24) * scale;
    } else {
      // 整條洋流都要看得到：以高度為準，地圖靠右
      scale = Math.min(W * 0.66 / lonSpan, H * 1.0 / latSpan);
      ox = W - lonSpan * scale - W * 0.01;
      oy = (H - latSpan * scale) / 2 + 10;
    }

    const pts = catmull(PATH.map(proj), 24);
    // 依弧長重新取樣
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = len[len.length - 1], N = 900;
    samples = [];
    let j = 0;
    for (let i = 0; i <= N; i++) {
      const d = (i / N) * total;
      while (j < len.length - 2 && len[j + 1] < d) j++;
      const f = (d - len[j]) / (len[j + 1] - len[j] || 1);
      const x = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f;
      const y = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f;
      const dx = pts[j + 1][0] - pts[j][0], dy = pts[j + 1][1] - pts[j][1];
      const m = Math.hypot(dx, dy) || 1;
      samples.push({ x, y, nx: -dy / m, ny: dx / m });
    }

    const count = Math.round(Math.min(1700, Math.max(500, (W * H) / 900)));
    const width = scale * 0.75;
    particles = Array.from({ length: count }, () => spawn(width, Math.random()));
  };

  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

  const spawn = (width, t = Math.random() * 0.04) => {
    const o = gauss() * width;
    const core = 1 - Math.min(1, Math.abs(o) / width);
    return {
      t, o, w: width,
      v: (0.00055 + core * 0.0011) * (0.8 + Math.random() * 0.4),
      px: null, py: null,
      hot: Math.random() < 0.05,
      a: 0.25 + core * 0.6,
    };
  };

  const at = (p) => {
    const f = p.t * (samples.length - 1);
    const i = Math.floor(f), s = samples[Math.min(i, samples.length - 1)];
    // 中段（台灣東岸）水道較窄
    const pinch = 0.65 + 0.35 * Math.abs(Math.sin(p.t * Math.PI * 1.15));
    const wobble = Math.sin(p.t * 40 + p.o * 0.05) * 2.2;
    return [s.x + s.nx * (p.o * pinch + wobble), s.y + s.ny * (p.o * pinch + wobble)];
  };

  const inside = ([x, y], poly) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };

  // 陸地、網格、地名畫在上層靜態畫布，不跟著拖尾變糊
  const drawOverlay = (g) => {
    g.clearRect(0, 0, W, H);
    g.strokeStyle = C.grid; g.lineWidth = 1; g.setLineDash([2, 6]);
    g.font = '500 10px Archivo, sans-serif'; g.fillStyle = 'rgba(159, 180, 184, 0.55)';
    for (let lon = 120; lon <= 145; lon += 5) {
      const [x] = proj([lon, 0]); if (x < 0 || x > W) continue;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); g.fillText(`${lon}°E`, x + 5, H - 14);
    }
    for (let lat = 15; lat <= 40; lat += 5) {
      const [, y] = proj([0, lat]); if (y < 0 || y > H) continue;
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.fillText(`${lat}°N`, W - 44, y - 6);
    }
    g.setLineDash([]);

    Object.entries(LAND).forEach(([k, poly]) => {
      g.beginPath();
      poly.forEach((pt, i) => { const [x, y] = proj(pt); i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.closePath();
      if (k === 'taiwan') { g.fillStyle = C.taiwan; g.fill(); return; }
      // 其他陸地用網點表現：海圖上的鄰居，不搶台灣的戲
      const lons = poly.map((q) => q[0]), lats = poly.map((q) => q[1]);
      const stepDeg = 0.24;
      g.fillStyle = C.landEdge;
      for (let lon = Math.min(...lons); lon <= Math.max(...lons); lon += stepDeg) {
        for (let lat = Math.min(...lats); lat <= Math.max(...lats); lat += stepDeg) {
          if (!inside([lon, lat], poly)) continue;
          const [x, y] = proj([lon, lat]);
          g.beginPath(); g.arc(x, y, 1.15, 0, Math.PI * 2); g.fill();
        }
      }
    });
    g.fillStyle = C.landEdge;
    ISLES.forEach(([lon, lat, r]) => { const [x, y] = proj([lon, lat]); g.beginPath(); g.arc(x, y, r * Math.max(1, scale / 30), 0, Math.PI * 2); g.fill(); });

    g.font = `500 ${W < 760 ? 11 : 12}px "Noto Sans TC", sans-serif`;
    PLACES.forEach(({ n, p, hq }) => {
      const [x, y] = proj(p);
      if (hq) {
        pin.style.transform = `translate(${x}px, ${y}px)`;
        return;
      }
      g.fillStyle = C.label;
      g.beginPath(); g.arc(x, y, 2, 0, Math.PI * 2); g.fill();
      g.fillText(NAMES[n] || n, x + 7, y + 4);
    });
  };

  const step = () => {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);

    ctx.lineCap = 'round';
    for (const p of particles) {
      p.t += p.v;
      if (p.t >= 1) { Object.assign(p, spawn(p.w)); }
      let [x, y] = at(p);
      const dx = x - mouse.x, dy = y - mouse.y, d2 = dx * dx + dy * dy;
      if (d2 < 16000) { // 游標像一塊礁石，水流從旁邊繞過
        const d = Math.sqrt(d2) || 1, push = (1 - d / 126) * 26;
        p.o += (dx * samples[0].nx + dy * samples[0].ny > 0 ? 1 : -1) * push * 0.08;
        x += (dx / d) * push; y += (dy / d) * push;
      }
      if (p.px !== null && Math.abs(x - p.px) < 40) {
        const c = p.hot ? C.buoy : C.flow;
        ctx.strokeStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${p.a})`;
        ctx.lineWidth = p.hot ? 1.6 : 1.1;
        ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(x, y); ctx.stroke();
      }
      p.px = x; p.py = y;
    }
  };

  const loop = () => { step(); raf = requestAnimationFrame(loop); };

  const staticFrame = () => {
    ctx.fillStyle = C.bgSolid; ctx.fillRect(0, 0, W, H);
    // 靜態版：畫出整條流線
    ctx.lineWidth = 1;
    for (let k = 0; k < 140; k++) {
      const o = gauss() * scale * 0.75;
      const core = 1 - Math.min(1, Math.abs(o) / (scale * 0.75));
      ctx.strokeStyle = `rgba(134, 207, 197, ${0.03 + core * 0.13})`;
      ctx.beginPath();
      for (let i = 0; i < samples.length; i += 3) {
        const [x, y] = at({ t: i / (samples.length - 1), o });
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  };

  const start = () => {
    if (running || reduce) return;
    running = true; raf = requestAnimationFrame(loop);
  };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  const init = () => {
    layout();
    ctx.fillStyle = C.bgSolid; ctx.fillRect(0, 0, W, H);
    if (reduce) { staticFrame(); return; }
    // 先讓水流跑一段，避免一開場畫面是空的
    for (let i = 0; i < 90; i++) step();
  };

  const overlay = document.createElement('canvas');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.className = 'hero-overlay';
  canvas.after(overlay);
  const pin = document.createElement('span');
  pin.className = 'hq-pin';
  pin.setAttribute('aria-hidden', 'true');
  pin.innerHTML = `<i></i><b>${PIN}</b>`;
  overlay.after(pin);
  const drawGridLayer = () => {
    overlay.width = W * dpr; overlay.height = H * dpr;
    const g = overlay.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawOverlay(g);
  };

  init(); drawGridLayer();
  if (!reduce) {
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()));
    io.observe(canvas);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  }

  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { const was = running; stop(); init(); drawGridLayer(); if (was) start(); }, 180);
  });
  // 游標經緯度讀數：像在看一張海圖
  const hero = canvas.parentElement;
  const coord = document.createElement('p');
  coord.className = 'hero-coord num';
  coord.setAttribute('aria-hidden', 'true');
  hero.append(coord);
  const fmt = (v, pos, neg) => `${Math.abs(v).toFixed(2)}°${v >= 0 ? pos : neg}`;
  const showCoord = (x, y) => {
    const lon = VIEW.lon0 + (x - ox) / (K * scale);
    const lat = VIEW.lat1 - (y - oy) / scale;
    coord.textContent = `${fmt(lat, 'N', 'S')}  ${fmt(lon, 'E', 'W')}`;
  };
  showCoord(...proj([121.53, 25.05]));
  hero.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    showCoord(mouse.x, mouse.y);
  });
  hero.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; showCoord(...proj([121.53, 25.05])); });
})();
