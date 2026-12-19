// STABLE scroll effects: the hero headline flies apart as you leave it, kinetic type bands that slide with the scroll,
// red candles crashing through the trenches, coins running along the payout path, payday bursts, stacked risk cards.
// Everything is tied to scroll position or runs only while on screen; reduced motion turns it all off.
(function () {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const onScreen = (el, m = 0) => { const r = el.getBoundingClientRect(); return r.bottom > -m && r.top < innerHeight + m; };
  const tasks = []; let queued = false;
  const run = () => {
    queued = false; const writes = [];
    for (const f of tasks) { try { const w = f(); if (typeof w === 'function') writes.push(w); } catch (e) { /* one effect failing never stops the others */ } }
    for (const w of writes) { try { w(); } catch (e) { /* same */ } }
  };
  const onScroll = (f) => { tasks.push(f); };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(run); } }, { passive: true });
  addEventListener('resize', () => requestAnimationFrame(run));

  // 1. scrolling flies the camera through the hero headline: every word rushes outward from the centre and grows
  function heroScatter() {
    const hero = $('.hero'), h1 = hero && $('h1', hero); if (!h1) return;
    let words = [], last = -1;
    const measure = () => {
      const saved = words.map((w) => w.style.transform); words.forEach((w) => { w.style.transform = ''; });
      const c = h1.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2;
      words.forEach((w, i) => { const r = w.getBoundingClientRect(); w._dx = r.left + r.width / 2 - cx; w._dy = r.top + r.height / 2 - cy; w.style.transform = saved[i]; });
    };
    let hh = 0;
    addEventListener('resize', () => { hh = 0; if (words.length) { measure(); last = -1; } });
    onScroll(() => {
      if (!words.length) { words = $$('.w', h1); if (!words.length) return; measure(); }
      if (!hh) hh = hero.offsetHeight;
      const p = clamp(scrollY / (hh * 0.85)); if (p === last) return; last = p;
      return () => {
      const k = p * p * (3 - 2 * p);
      // the small print under the headline gets out of the way first, so the giant words fly over a clear stage
      for (const el of h1.parentElement.children) if (el !== h1) el.style.filter = p ? `opacity(${Math.max(0, 1 - p * 2.8).toFixed(3)})` : '';
      words.forEach((w, i) => {
        if (!p) { w.style.transform = ''; return; }
        const spin = (i % 2 ? 1 : -1) * 9 * k;
        w.style.transform = `translate3d(${(w._dx * 2.4 * k).toFixed(1)}px,${(w._dy * 3.2 * k).toFixed(1)}px,0) rotate(${spin.toFixed(2)}deg) scale(${(1 + 1.9 * k).toFixed(3)})`;
      });
      };
    });
  }

  // 1b. the padlock's shackle drops shut as the lock section scrolls in
  function padlock() {
    const pad = $('#lock .padlock'), sec = $('#lock'); if (!pad || !sec) return;
    pad.classList.add('scrub');
    onScroll(() => {
      if (!onScreen(sec, 100)) return;
      const r = pad.getBoundingClientRect(); const p = clamp((innerHeight * 0.92 - r.top) / (innerHeight * 0.55));
      return () => { pad.style.setProperty('--lk', (p * p * (3 - 2 * p)).toFixed(3)); pad.classList.toggle('shut', p >= 1); };
    });
  }

  // 2. kinetic type: huge rows that slide against each other with the scroll
  function kinetic() {
    const rows = $$('.kin-row'); if (!rows.length) return;
    let ws = null; addEventListener('resize', () => { ws = null; });
    onScroll(() => {
      if (!ws) ws = rows.map((r) => r.offsetWidth);
      const out = [];
      rows.forEach((r, i) => {
        const b = r.parentElement.getBoundingClientRect(); if (!(b.bottom > -200 && b.top < innerHeight + 200)) return;
        const k = Number(r.dataset.k || 0.5), base = -(ws[i] - innerWidth) / 2;
        out.push([r, `translate3d(${(base + (b.top + b.height / 2 - innerHeight / 2) * k).toFixed(1)}px,0,0)`]);
      });
      return () => { for (const [r, v] of out) if (r._t !== v) { r._t = v; r.style.transform = v; } };
    });
  }

  // 3. red candles crashing down the trenches side, behind its numbers
  function candles() {
    const host = $('#trenches .chaos'); if (!host) return;
    const cv = document.createElement('canvas'); cv.className = 'crash'; cv.setAttribute('aria-hidden', 'true'); host.prepend(cv);
    const x = cv.getContext('2d'); const dpr = Math.min(1.5, devicePixelRatio || 1); let W = 0, H = 0; const P = [];
    const size = () => { W = innerWidth; H = host.clientHeight || innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); x.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size(); addEventListener('resize', size);
    const mk = (y) => { const w = 8 + Math.random() * 14; return { x: Math.random() * W * 0.62, y: y == null ? Math.random() * H : y, w, h: w * (2 + Math.random() * 5), wick: 0.4 + Math.random() * 0.8, vy: 0.8 + Math.random() * 2.6, rot: (Math.random() - 0.5) * 0.3, vr: (Math.random() - 0.5) * 0.012, a: 0.22 + Math.random() * 0.38, red: Math.random() < 0.86 }; };
    const N = () => Math.round(W * 0.62 * H / 9000);
    const LN = 64; let line = [];
    const walk = () => { let v = H * 0.22; line = Array.from({ length: LN }, () => (v += (Math.random() - 0.28) * H * 0.028)); };
    walk();
    let vis = false; new IntersectionObserver((es) => { vis = es[0].isIntersecting; }).observe(host);
    let t0 = performance.now(), lastF = 0;
    const frame = (t) => {
      requestAnimationFrame(frame);
      if (!vis || document.hidden || t - lastF < 30) return; lastF = t;
      if (P.length < N()) P.push(mk(-40));
      x.clearRect(0, 0, W, H);
      // a falling price line in the back, redrawn every few seconds
      const age = (t - t0) / 4200; if (age > 1) { t0 = t; walk(); }
      x.strokeStyle = 'rgba(255,107,94,.26)'; x.lineWidth = 2; x.beginPath();
      const upto = Math.floor(LN * Math.min(1, age * 1.3));
      for (let i = 0; i < upto; i++) { const px = (i / (LN - 1)) * W * 0.62, py = line[i] + age * H * 0.12; i ? x.lineTo(px, py) : x.moveTo(px, py); }
      x.stroke();
      for (const p of P) {
        p.y += p.vy; p.vy += 0.03; p.rot += p.vr;
        if (p.y - p.h > H) Object.assign(p, mk(-60));
        x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.globalAlpha = p.a;
        x.fillStyle = p.red ? '#ff5b4d' : '#5fe3a1'; x.strokeStyle = x.fillStyle; x.lineWidth = 1.5;
        x.beginPath(); x.moveTo(0, -p.h * (0.5 + p.wick)); x.lineTo(0, p.h * (0.5 + p.wick)); x.stroke();
        x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        x.restore();
      }
    };
    requestAnimationFrame(frame);
  }

  // 4. coins running along the payout path (only along the part that has been drawn)
  function rideCoins() {
    const svg = $('#rideSvg'), path = $('#rp'), sec = $('#ride'); if (!svg || !path || !sec) return;
    const L = path.getTotalLength(); const NS = 'http://www.w3.org/2000/svg';
    const C = ['#e2b454', '#cfd8dc', '#2fbf7f', '#96ebbe'];
    const coins = Array.from({ length: 12 }, (_, i) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', i % 3 ? 4.5 : 6.5); c.setAttribute('class', 'rcoin'); c.style.fill = C[i % 4]; svg.insertBefore(c, $('#rideDot')); return { c, off: i / 12, sp: 0.08 + (i % 4) * 0.014 }; });
    let vis = false; new IntersectionObserver((es) => { vis = es[0].isIntersecting; }).observe(sec);
    // the path never changes shape, so its points are sampled once and the coins read them from a table
    const NS_ = 720; let LUT = null;
    const at = (d) => { if (!LUT) { LUT = new Float32Array((NS_ + 1) * 2); for (let i = 0; i <= NS_; i++) { const p = path.getPointAtLength((L * i) / NS_); LUT[i * 2] = p.x; LUT[i * 2 + 1] = p.y; } }
      const u = Math.max(0, Math.min(NS_, (d / L) * NS_)), i = Math.min(NS_ - 1, Math.floor(u)), f = u - i;
      return { x: LUT[i * 2] + (LUT[i * 2 + 2] - LUT[i * 2]) * f, y: LUT[i * 2 + 1] + (LUT[i * 2 + 3] - LUT[i * 2 + 1]) * f }; };
    const frame = (t) => {
      requestAnimationFrame(frame);
      if (!vis || document.hidden || innerWidth <= 980) return;
      const q = Math.min(1, (Number(sec.style.getPropertyValue('--p')) || 0) * 1.08);
      for (const k of coins) {
        const f = (t / 1000 * k.sp + k.off) % 1, d = f * L * Math.max(0.03, q);
        const pt = at(d); k.c.setAttribute('cx', pt.x.toFixed(1)); k.c.setAttribute('cy', pt.y.toFixed(1));
        k.c.style.opacity = q < 0.03 ? 0 : (Math.sin(f * Math.PI) * 0.95).toFixed(2);
      }
    };
    requestAnimationFrame(frame);
  }

  // 5. every time the payday total changes, the four assets burst out of it
  function paydayBurst() {
    const tot = $('#payTotal'), box = tot && tot.closest('.paytotal'); if (!tot || !box) return;
    const IMG = ['gold', 'silver', 'oil', 'coin']; let last = 0;
    new MutationObserver((ms) => {
      if (!ms.some((m) => m.oldValue !== tot.getAttribute('aria-label'))) return;
      const now = performance.now(); if (now - last < 240 || !onScreen(box)) return; last = now;
      const bx = tot.offsetLeft + tot.offsetWidth / 2;
      for (let i = 0; i < 8; i++) {
        const im = document.createElement('img'); im.src = `assets/img/${IMG[i % 4]}.webp`; im.alt = ''; im.className = 'burst';
        im.style.setProperty('--bx', bx.toFixed(0) + 'px');
        im.style.setProperty('--dx', ((Math.random() - 0.5) * 240).toFixed(0) + 'px'); im.style.setProperty('--dy', (-50 - Math.random() * 130).toFixed(0) + 'px');
        im.style.setProperty('--r', ((Math.random() - 0.5) * 160).toFixed(0) + 'deg'); im.style.animationDelay = (i * 35) + 'ms';
        box.appendChild(im); setTimeout(() => im.remove(), 1500);
      }
    }).observe(tot, { attributes: true, attributeFilter: ['aria-label'], attributeOldValue: true });
  }

  // 6. risk cards stack on top of each other as you scroll; the covered ones shrink and dim
  function stackRisks() {
    const grid = $('#risks .risk-grid'); if (!grid) return;
    const cards = $$('.risk', grid); cards.forEach((c, i) => c.style.setProperty('--rk', i));
    grid.classList.add('stack');
    onScroll(() => {
      if (!onScreen(grid, 300)) return;
      const rs = cards.map((c) => c.getBoundingClientRect());
      return () => cards.forEach((c, i) => {
        let n = 0; for (let j = i + 1; j < cards.length; j++) if (rs[j].top < rs[i].top + rs[i].height * 0.5) n++;
        const sc = n ? (1 - n * 0.04).toFixed(3) : '', fl = n ? `brightness(${(1 - n * 0.13).toFixed(2)})` : '';
        if (c._sc !== sc) { c._sc = sc; c.style.scale = sc; } if (c._fl !== fl) { c._fl = fl; c.style.filter = fl; }
      });
    });
  }

  // 7. the papers are dealt onto the table as they scroll in
  function dealPapers() {
    const grid = $('#paperGrid'); if (!grid) return;
    grid.classList.add('deal');
    onScroll(() => {
      if (!onScreen(grid, 300)) return;
      const cs = [...grid.children], vs = cs.map((c) => { const p = clamp((innerHeight * 1.02 - c.getBoundingClientRect().top) / (innerHeight * 0.62)); return (1 - Math.pow(1 - p, 3)).toFixed(3); });
      return () => cs.forEach((c, i) => { if (c._pe !== vs[i]) { c._pe = vs[i]; c.style.setProperty('--pe', vs[i]); } });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (RM) return;
    stackRisks();
    setTimeout(() => { heroScatter(); padlock(); kinetic(); candles(); rideCoins(); paydayBurst(); dealPapers(); run(); }, 300);
  });
})();
