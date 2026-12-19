// STABLE motion layer: split-word headlines, scrambled labels, a cursor, magnetic buttons, tilt cards, gold dust,
// scroll-velocity skew, bands that open as they arrive, number count-ins, falling particles per pool, herds crossing.
(function () {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(pointer: fine)').matches;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const M = {};

  // ---------- 1. headlines rise in word by word
  function split(el) {
    if (el.dataset.split) return; el.dataset.split = '1';
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w';
            const wi = document.createElement('span'); wi.className = 'wi'; wi.style.setProperty('--i', i++); wi.textContent = part;
            w.appendChild(wi); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el); el.classList.add('split');
  }
  // ---------- 2. mono labels scramble into place
  const GLY = '01#%$/\\<>=+*ABCDEFGHJKLMNPQRSTUVWXYZ';
  function scramble(el) {
    if (el.dataset.scr) return; el.dataset.scr = '1';
    const final = el.textContent; let f = 0; const n = final.length;
    const tick = () => {
      f++; let out = '';
      for (let k = 0; k < n; k++) out += (k < f / 1.6 || final[k] === ' ') ? final[k] : GLY[(Math.random() * GLY.length) | 0];
      el.textContent = out; if (f / 1.6 < n) requestAnimationFrame(tick); else el.textContent = final;
    };
    requestAnimationFrame(tick);
  }
  // ---------- 3. numbers count in the first time they are seen (only plain-text numbers)
  const NUM = /^([$€£]?)([−\-+]?)([0-9][0-9,]*\.?[0-9]*)((?:[KMB%]|\s)[^0-9]*|)$/;   // only plain numbers with an optional currency and unit
  function countIn(el) {
    if (el.dataset.cin || el.children.length) return; const m = NUM.exec(el.textContent.trim()); if (!m) return;
    el.dataset.cin = '1';
    const [, pre, sign, num, post] = m; const to = parseFloat(num.replace(/,/g, '')); if (!isFinite(to) || to === 0) return;
    const dec = (num.split('.')[1] || '').length; const comma = num.includes(',');
    const fmt = (v) => { let s = v.toFixed(dec); if (comma) { const [a, b] = s.split('.'); s = a.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (b ? '.' + b : ''); } return pre + sign + s + post; };
    const t0 = performance.now(), ms = 1100;
    const step = (t) => { const k = clamp((t - t0) / ms); const e = 1 - Math.pow(1 - k, 4); if (el.dataset.cin !== '1') return; el.textContent = fmt(to * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; const el = e.target; io.unobserve(el);
    if (el.classList.contains('split')) el.classList.add('in');
    if (el.matches('.kick')) scramble(el);
    if (el.matches('[data-cnt]')) countIn(el);
    if (el.matches('.stag')) el.classList.add('in');
  }), { rootMargin: '0px 0px -8% 0px' });
  M.scan = (root = document) => {
    if (RM) return;
    $$('h2:not(.race h2), .tag.big, .fin-sub, .stall .info h3, .risk h3, .paper-top h3, .lempty b', root).forEach((el) => { if (!el.dataset.split) { split(el); io.observe(el); } });
    $$('.kick', root).forEach((el) => { if (!el.dataset.obs) { el.dataset.obs = 1; io.observe(el); } });
    $$('.prows dd, .wstat b, .crow .v b', root).forEach((el) => { if (!el.dataset.obs && !el.children.length && /\d/.test(el.textContent)) { el.dataset.obs = 1; el.setAttribute('data-cnt', ''); io.observe(el); } });
    $$('.rtable, .risk-grid, .qs, .paper-grid, .calmrows, .tiles, .lockrows, .intro-pts, .lfilter, .gloss, .cvrows, .seg', root).forEach((el) => { if (!el.classList.contains('stag')) { el.classList.add('stag'); [...el.children].forEach((c, i) => c.style.setProperty('--si', i)); io.observe(el); } });
  };
  // repaint-safe: when app.js rewrites a block, re-scan it
  const mo = new MutationObserver((ms) => { for (const m of ms) if (m.target && m.target.nodeType === 1) M.scan(m.target); });

  // ---------- 4. cursor + magnetic buttons + tilt
  let mx = innerWidth / 2, my = innerHeight / 2, cx = mx, cy = my, rx = mx, ry = my;
  function cursor() {
    if (!FINE || RM) return;
    const dot = document.createElement('div'), ring = document.createElement('div'); dot.className = 'cur'; ring.className = 'cur-ring';
    document.body.append(dot, ring); document.documentElement.classList.add('has-cur');
    addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
    addEventListener('mousedown', () => ring.classList.add('down')); addEventListener('mouseup', () => ring.classList.remove('down'));
    document.addEventListener('mouseover', (e) => { const t = e.target.closest('a,button,summary,input,label,.tile,.paper,.risk'); ring.classList.toggle('hot', !!t); ring.classList.toggle('text', !!(t && t.matches('input'))); });
    M.cur = () => { cx += (mx - cx) * 0.55; cy += (my - cy) * 0.55; rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16; dot.style.transform = `translate3d(${cx}px,${cy}px,0)`; ring.style.transform = `translate3d(${rx}px,${ry}px,0)`; };
  }
  function magnetic() {
    if (!FINE || RM) return;
    document.addEventListener('mousemove', (e) => {
      const b = e.target.closest('.btn'); $$('.btn.mag').forEach((x) => { if (x !== b) { x.classList.remove('mag'); x.style.transform = ''; } });
      if (!b) return; const r = b.getBoundingClientRect(); const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      b.classList.add('mag'); b.style.transform = `translate(${dx * 0.22}px,${dy * 0.32}px)`; b.style.setProperty('--sx', ((e.clientX - r.left) / r.width * 100) + '%');
    }, { passive: true });
  }
  function tilt() {
    if (!FINE || RM) return;
    document.addEventListener('mousemove', (e) => {
      const c = e.target.closest('.paper,.risk,.crow,.prow,.calc-out,.wcard,.lockrow,.verify,.arb-out,.routes,.fee-anat,.cvrow,.slist li');
      $$('.tilt').forEach((x) => { if (x !== c) { x.classList.remove('tilt'); x.style.transform = ''; } });
      if (!c) return; const r = c.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      const k = c.matches('.paper,.calc-out,.wcard,.arb-out,.routes,.fee-anat') ? 3 : 6;
      c.classList.add('tilt'); c.style.transform = `perspective(900px) rotateX(${(-py * k).toFixed(2)}deg) rotateY(${(px * k).toFixed(2)}deg) translateZ(0)`;
      c.style.setProperty('--mx', ((px + 0.5) * 100).toFixed(1) + '%'); c.style.setProperty('--my', ((py + 0.5) * 100).toFixed(1) + '%');
    }, { passive: true });
  }

  // ---------- 5. gold dust over the whole page + per-pool rain inside the stalls
  function dust() {
    if (RM) return;
    const cv = document.createElement('canvas'); cv.className = 'dust'; document.body.appendChild(cv);
    const x = cv.getContext('2d'); const dpr = 1; let W, H, P = []; // specks of 0.4-2px: a 1x canvas is plenty and moves far fewer pixels per frame
    const COLS = ['226,180,84', '150,235,190', '246,238,220'];
    const mk = (y) => ({ x: Math.random() * W, y: y == null ? Math.random() * H : y, r: 0.4 + Math.random() * 1.6, vy: -(0.08 + Math.random() * 0.35), vx: (Math.random() - 0.5) * 0.15, a: 0.15 + Math.random() * 0.5, c: COLS[(Math.random() * 3) | 0], ph: Math.random() * 6.28 });
    const size = () => { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); P = Array.from({ length: Math.round(W * H / 16000) }, () => mk()); };
    size(); addEventListener('resize', size);
    const T = []; // a short trail of dust behind the cursor
    if (FINE) addEventListener('mousemove', (e) => { const n = Math.min(3, 1 + Math.abs(e.movementX || 0) / 14 | 0); for (let i = 0; i < n && T.length < 140; i++) T.push({ x: e.clientX + (Math.random() - 0.5) * 8, y: e.clientY + (Math.random() - 0.5) * 8, vx: (Math.random() - 0.5) * 0.7, vy: -0.15 - Math.random() * 0.6, r: 0.6 + Math.random() * 1.5, a: 0.85, c: COLS[(Math.random() * 3) | 0] }); }, { passive: true });
    let skip = false;
    M.dust = (t, vel) => {
      // while the page rests the dust drifts at 30fps (each step moves twice as far); scrolling and the cursor trail get every frame
      skip = !skip; const calm = Math.abs(vel) < 0.5 && !T.length; if (calm && skip) return; const k = calm ? 2 : 1;
      x.clearRect(0, 0, W, H);
      for (let i = T.length - 1; i >= 0; i--) { const p = T[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.004; p.a -= 0.014; if (p.a <= 0) { T.splice(i, 1); continue; } x.fillStyle = `rgba(${p.c},${p.a.toFixed(3)})`; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.fill(); }
      for (const p of P) {
        p.y += (p.vy - vel * 0.35) * k; p.x += (p.vx + Math.sin(t / 1400 + p.ph) * 0.12) * k;
        if (p.y < -10) Object.assign(p, mk(H + 10)); if (p.y > H + 10) Object.assign(p, mk(-10));
        const tw = 0.6 + 0.4 * Math.sin(t / 700 + p.ph * 3);
        x.fillStyle = `rgba(${p.c},${(p.a * tw).toFixed(3)})`;
        const len = Math.min(26, Math.abs(vel) * 0.9);
        if (len > 2) x.fillRect(p.x, p.y, p.r, len); else { x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.fill(); }
      }
    };
  }
  function rain() {
    const pin = document.querySelector('#pools .pin'); if (!pin || RM) return;
    const cv = document.createElement('canvas'); cv.className = 'rain'; pin.appendChild(cv);
    const x = cv.getContext('2d'); const dpr = Math.min(1.5, devicePixelRatio || 1); let W, H, P = [];
    const size = () => { W = pin.clientWidth; H = pin.clientHeight; cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size(); addEventListener('resize', size);
    let near = false, drawn = false; new IntersectionObserver((es) => { near = es[0].isIntersecting; }).observe(pin);
    M.rain = (t) => {
      if (!near) { if (drawn) { x.clearRect(0, 0, W, H); P = []; drawn = false; } return; }
      const on = document.querySelector('#track .stall.asset.on'); x.clearRect(0, 0, W, H); drawn = true;
      if (on && P.length < 70 && Math.random() < 0.5) {
        const k = on.dataset.key; const tint = on._tint || (on._tint = getComputedStyle(on).getPropertyValue('--tint').trim() || '#e2b454');
        P.push({ k, tint, x: W * (0.05 + Math.random() * 0.5), y: -20, vy: 0.6 + Math.random() * 1.6, s: 3 + Math.random() * 6, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.08, a: 0.35 + Math.random() * 0.45 });
      }
      P = P.filter((p) => p.y < H + 30);
      for (const p of P) {
        p.y += p.vy; p.rot += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.globalAlpha = p.a; x.fillStyle = p.tint;
        if (p.k === 'oil') { x.beginPath(); x.moveTo(0, -p.s); x.quadraticCurveTo(p.s * 0.9, p.s * 0.4, 0, p.s); x.quadraticCurveTo(-p.s * 0.9, p.s * 0.4, 0, -p.s); x.fill(); }
        else if (p.k === 'usd') { x.beginPath(); x.ellipse(0, 0, p.s, p.s * Math.abs(Math.cos(p.rot * 2)) + 0.6, 0, 0, 6.283); x.fill(); }
        else { x.fillRect(-p.s, -p.s * 0.45, p.s * 2, p.s * 0.9); }
        x.restore();
      }
    };
  }

  // ---------- 6. scroll velocity, bands opening, hero mouse parallax, stall object turn
  let lastY = scrollY, vel = 0, velS = '', velEls = [], marq = null, bandY = NaN, imgY = NaN, hbS = '', poolsNear = false;
  function frame(t) {
    requestAnimationFrame(frame);
    const y = scrollY; vel += ((y - lastY) - vel) * 0.18; lastY = y;
    // scroll velocity: only the skewed elements read it (registered non-inherited), and the marquee speeds up through its playbackRate
    const q = clamp(vel / 40, -1, 1), qs = q.toFixed(3);
    if (qs !== velS) { velS = qs; for (const el of velEls) el.style.setProperty('--vel', qs); if (marq) { const r = 26 / (26 - q * 10); if (marq.updatePlaybackRate) marq.updatePlaybackRate(r); else marq.playbackRate = r; } }
    if (M.cur) M.cur();
    if (document.hidden) return;
    if (M.dust) M.dust(t, vel);
    if (M.rain) M.rain(t);
    if (!RM) {
      const H = innerHeight;
      if (y !== bandY) { // bands open as they arrive: read them all, then write
        bandY = y; const tops = bands.map((b) => b.getBoundingClientRect()), out = [];
        tops.forEach((r, i) => { if (r.top > H || r.bottom < 0) return; const v = clamp((H - r.top) / (H * 0.55)).toFixed(3); if (v !== bands[i]._cp) out.push([i, v]); });
        for (const [i, v] of out) { const b = bands[i]; b._cp = v; b.style.setProperty('--cp', v); for (const w of b._wraps) w.style.setProperty('--cp', v); }
      }
      const hb = y < H && document.querySelector('#heroBg img');
      if (hb) { const v = `${((mx / innerWidth) - 0.5) * -22}px ${((my / H) - 0.5) * -14}px`; if (v !== hbS) { hbS = v; hb.style.translate = v; } }
      if (poolsNear && y !== imgY) { // the stall objects turn as they cross the screen
        imgY = y; const ims = $$('#track .stall.asset .obj img'), cs = ims.map((im) => { const r = im.getBoundingClientRect(); return (r.left + r.width / 2) / innerWidth - 0.5; });
        ims.forEach((im, i) => { const v = `y ${(cs[i] * -50).toFixed(1)}deg`; if (im._rot !== v) { im._rot = v; im.style.rotate = v; } });
      }
    }
  }
  let bands = [];

  // ---------- 7. herds crossing more sections
  function herds() {
    const add = (sel, n, op) => { const host = document.querySelector(sel); if (!host) return; const h = document.createElement('div'); h.className = 'herd herd-bg'; h.setAttribute('aria-hidden', 'true'); h.style.setProperty('--op', op); for (let i = 0; i < n; i++) { const s = document.createElement('i'); s.className = 'sprite s' + (i + 1); h.appendChild(s); } host.appendChild(h); };
    add('#payday', 3, 0.22); add('#ledger', 2, 0.16); add('#risks', 3, 0.18);
    add('#arb', 2, 0.14); add('#live', 2, 0.13); add('#status', 2, 0.12); add('#lock', 3, 0.15); add('#words', 2, 0.12); add('#faq', 3, 0.16); add('#papers', 2, 0.12);
  }

  M.start = () => {
    bands = $$('.band'); bands.forEach((b) => { b._wraps = $$('.wrap', b); });
    velEls = $$('.band h2, .marq, .ticker, .kin');
    const mq = document.querySelector('.marq-in'); marq = mq && mq.getAnimations ? mq.getAnimations()[0] || null : null;
    const pools = document.getElementById('pools'); if (pools) new IntersectionObserver((es) => { poolsNear = es[0].isIntersecting; imgY = NaN; }, { rootMargin: '200px 0px' }).observe(pools);
    const again = () => { bandY = NaN; imgY = NaN; }; addEventListener('resize', again); if (window.ResizeObserver) new ResizeObserver(again).observe(document.body);
    herds(); M.scan(); cursor(); magnetic(); tilt(); dust(); rain();
    mo.observe(document.querySelector('main'), { childList: true, subtree: true });
    requestAnimationFrame(frame);
    if (window.FX && FX.start) { /* sprites added later need sizing */ setTimeout(() => window.dispatchEvent(new Event('resize')), 50); }
  };
  window.MOTION = M;
  document.addEventListener('DOMContentLoaded', () => setTimeout(M.start, 0));
})();
