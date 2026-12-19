// STABLE motion: hero streaks, pinned scroll scenes (duel, stalls, ride), reveals, the racer, counters.
(function () {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FX = { RM, scenes: [] };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  FX.clamp = clamp;

  // ---- reveals
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
  FX.reveal = (root = document) => root.querySelectorAll('[data-rv]:not(.vis), .finish:not(.vis)').forEach((el) => io.observe(el));

  // ---- hero speed streaks (canvas, ~30fps, paused when hidden or off screen)
  function streaks() {
    const cv = document.getElementById('streaks'); if (!cv || RM) return;
    const cx = cv.getContext('2d'); let W = 0, H = 0, dpr = Math.min(1.5, devicePixelRatio || 1), lines = [], on = true, last = 0;
    const make = (fresh) => ({ x: fresh ? Math.random() * W : W + Math.random() * W * 0.5, y: Math.pow(Math.random(), 0.9) * H, len: 40 + Math.random() * 320, v: 3 + Math.random() * 14, a: 0.03 + Math.random() * 0.16, w: Math.random() < 0.85 ? 1 : 2, c: Math.random() < 0.7 ? '150,235,190' : '246,238,220' });
    function size() { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); lines = Array.from({ length: Math.round(W / 9) }, () => make(true)); }
    size(); addEventListener('resize', size);
    new IntersectionObserver((es) => { on = es[0].isIntersecting; }).observe(cv);
    function frame(t) {
      requestAnimationFrame(frame);
      if (!on || document.hidden || t - last < 33) return; last = t;
      cx.clearRect(0, 0, W, H);
      for (const l of lines) {
        l.x -= l.v; if (l.x + l.len < 0) Object.assign(l, make(false));
        const g = cx.createLinearGradient(l.x, 0, l.x + l.len, 0);
        g.addColorStop(0, `rgba(${l.c},${l.a})`); g.addColorStop(1, `rgba(${l.c},0)`);
        cx.fillStyle = g; cx.fillRect(l.x, l.y, l.len, l.w);
      }
    }
    requestAnimationFrame(frame);
  }

  // ---- scroll scenes
  // Every frame reads all the geometry it needs first (one layout at most), then writes. Sizes that only change on resize
  // or when content loads are measured then, not per frame. Values that did not change are not written again.
  const desktop = () => innerWidth > 980;
  const $id = (id) => document.getElementById(id);
  const NAV = ['pools', 'ride', 'payday', 'wallet', 'ledger', 'papers', 'faq'];
  const S = {}; // cached sizes
  function sizes() {
    const hero = document.querySelector('.hero'), track = $id('track');
    S.heroH = hero ? hero.offsetHeight : 0; S.trackW = track ? track.scrollWidth : 0; S.max = document.documentElement.scrollHeight - innerHeight;
    for (const id of ['trenches', 'pools', 'ride']) { const el = $id(id); S[id] = el ? el.offsetHeight : 0; }
  }
  const prog = (top, h) => { const span = h - innerHeight; return span > 0 ? clamp(-top / span) : clamp(1 - top / innerHeight); };
  const W = new WeakMap(); // last written value per element and key
  const put = (el, k, v) => { if (!el) return; let m = W.get(el); if (!m) W.set(el, (m = {})); if (m[k] === v) return; m[k] = v; if (k[0] === '-') el.style.setProperty(k, v); else el.style[k] = v; };

  function measure() {
    const g = { y: scrollY, H: innerHeight, desk: desktop() };
    const track = $id('track'); if (track) S.trackW = track.scrollWidth; // stalls can be added later, so this one is read every frame
    for (const id of ['trenches', 'pools', 'ride', 'end', ...NAV]) { const el = $id(id); g[id] = el ? el.getBoundingClientRect().top : null; }
    if (g.desk && g.ride != null) { // the payout path: the point is read now, with the rest of the geometry
      const on = $id('rpOn'); if (on) { if (!rideLen) { rideLen = on.getTotalLength(); on.style.strokeDasharray = rideLen; }
        const p = prog(g.ride, S.ride), q = clamp(p * 1.08); g.rp = p; g.rq = q; const near = g.ride < g.H && g.ride + S.ride > 0;
        g.pt = near || !W.has(on) ? on.getPointAtLength(rideLen * q) : null; }
    }
    return g;
  }
  function hero(g) {
    const bg = $id('heroBg'), hero = document.querySelector('.hero'); if (!hero) return;
    const y = g.y, h = S.heroH; if (y > h * 1.2) return;
    if (bg) put(bg, 'transform', `translate3d(0,${y * 0.28}px,0) scale(${1 + y / h * 0.22})`);
    const hi = hero.querySelector('.hero-in'); put(hi, '--hy', (y * 0.18) + 'px'); put(hi, '--ho', String(clamp(1 - y / (h * 0.9))));
  }
  function duel(g) {
    const s = $id('trenches'); if (!s || !g.desk || g.trenches == null) return;
    const p = prog(g.trenches, S.trenches); put(s, '--p', p.toFixed(3));
    const split = 50 - clamp((p - 0.08) / 0.84) * 24; put(s.querySelector('.duel-in'), '--split', split.toFixed(2) + '%');
    put(s.querySelector('.calm'), '--p', clamp(p * 1.4).toFixed(3));
    const a = (1 + p * 5).toFixed(2) + 'px'; s.querySelectorAll('.tile').forEach((t) => put(t, '--a', a));
  }
  function stalls(g) {
    const s = $id('pools'), track = $id('track'); if (!s || !track) return;
    const items = [...track.children];
    if (!g.desk) { items.forEach((it) => it.classList.add('on')); return; }
    const p = prog(g.pools, S.pools); const max = S.trackW - innerWidth;
    put(track, '--tx', (-p * max).toFixed(1) + 'px');
    const idx = Math.round(p * (items.length - 1));
    items.forEach((it, i) => it.classList.toggle('on', i === idx));
    document.querySelectorAll('#stallDots i').forEach((d, i) => d.classList.toggle('on', i === idx));
  }
  let rideLen = 0;
  function ride(g) {
    const s = $id('ride'); if (!s || !g.desk || g.rp == null) return;
    const p = g.rp, q = g.rq; put(s, '--p', p.toFixed(3));
    const on = $id('rpOn'), dot = $id('rideDot');
    if (on) { put(on, 'strokeDashoffset', String(rideLen * (1 - q))); if (g.pt && dot) { dot.setAttribute('cx', g.pt.x); dot.setAttribute('cy', g.pt.y); } }
    const steps = [...document.querySelectorAll('#steps li')]; const k = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999));
    steps.forEach((li, i) => { li.classList.toggle('on', i === k); li.classList.toggle('done', i < k); });
    document.querySelectorAll('.node').forEach((n) => n.classList.toggle('on', Number(n.dataset.n) <= Math.min(4, Math.floor(q * 4.999))));
    put(s, '--w', clamp((p - 0.78) / 0.15).toFixed(3));
  }
  function finish(g) {
    const s = $id('end'); if (!s || g.end == null) return;
    put(s, '--p', clamp(1 - g.end / g.H).toFixed(3));
  }
  function racer(g) {
    const r = document.querySelector('#racer .sprite'); if (!r) return;
    const p = S.max > 0 ? g.y / S.max : 0;
    put(r, '--x', ((innerWidth - 50) * p).toFixed(1) + 'px');
    put($id('racer'), 'opacity', g.y > g.H * 0.6 ? '1' : '0');
  }
  let navCur = undefined;
  function nav(g) {
    $id('nav').classList.toggle('solid', g.y > 40);
    let cur = null; for (const id of NAV) if (g[id] != null && g[id] < g.H * 0.45) cur = id;
    if (cur !== navCur) { navCur = cur; document.querySelectorAll('.links a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + cur)); }
  }
  let ticking = false;
  function onScroll() { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; if (S.max == null) sizes(); const g = measure(); hero(g); duel(g); stalls(g); ride(g); finish(g); racer(g); nav(g); }); }
  FX.tick = onScroll;

  // ---- count-up numbers: el.dataset.to (number), el.dataset.fmt (function name on FX.fmt)
  // odometer: digits roll like a counter (elements marked data-odo); everything else tweens its text
  const DIG = '0123456789';
  FX.odo = (el, text) => {
    let box = el.firstElementChild; const shape = text.replace(/[0-9]/g, '0');
    if (!box || !box.classList.contains('odo') || box.dataset.shape !== shape) {
      el.innerHTML = `<span class="odo" data-shape="${shape.replace(/"/g, '')}" aria-hidden="true">` + [...text].map((ch) => (/[0-9]/.test(ch)
        ? `<span class="od"><span class="od-g">0</span><span class="od-s">${[...DIG].map((d) => `<i>${d}</i>`).join('')}</span></span>`
        : `<span class="od-c">${ch === ' ' ? '&nbsp;' : ch.replace(/[<>&"]/g, '')}</span>`)).join('') + '</span>';
      box = el.firstElementChild; void box.offsetWidth; // start every column at 0 so the first value rolls in
    }
    el.setAttribute('aria-label', text);
    const cols = box.querySelectorAll('.od-s'); let k = 0;
    for (const ch of text) if (/[0-9]/.test(ch)) { const st = cols[k].style; st.transitionDelay = (k * 38) + 'ms'; st.transform = `translateY(${-Number(ch) * 10}%)`; k++; }
  };
  FX.count = (el, to, fmt, ms = 900) => {
    if (el.hasAttribute('data-odo') && !RM && isFinite(to)) { el.dataset.v = to; FX.odo(el, fmt(to)); return; }
    const from = Number(el.dataset.v || 0); el.dataset.v = to;
    if (RM || !isFinite(from) || !isFinite(to)) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    const step = (t) => { const k = clamp((t - t0) / ms); const e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };

  FX.start = () => {
    streaks(); FX.reveal();
    addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', () => { rideLen = 0; sizes(); onScroll(); });
    // content that loads later (prices, stalls, the board) changes heights: measure again when the page size changes
    if (window.ResizeObserver) { let q = false; new ResizeObserver(() => { if (q) return; q = true; requestAnimationFrame(() => { q = false; sizes(); onScroll(); }); }).observe(document.body); }
    sizes(); onScroll();
    // sprite frame width follows the element's size
    const fit = () => document.querySelectorAll('.sprite').forEach((s) => { const h = s.clientHeight || 26; const fw = h * 6580 / 277 / 14; s.style.setProperty('--fw', fw.toFixed(2) + 'px'); s.style.width = fw.toFixed(2) + 'px'; });
    fit(); addEventListener('resize', fit);
  };
  window.FX = FX;
})();
