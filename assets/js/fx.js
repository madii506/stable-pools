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
  function progress(el) { const r = el.getBoundingClientRect(); const span = el.offsetHeight - innerHeight; return span > 0 ? clamp(-r.top / span) : clamp(1 - r.top / innerHeight); }
  const desktop = () => innerWidth > 980;

  function hero(p0) {
    const bg = document.getElementById('heroBg'), hero = document.querySelector('.hero'); if (!hero) return;
    const y = scrollY, h = hero.offsetHeight; if (y > h * 1.2) return;
    if (bg) bg.style.transform = `translate3d(0,${y * 0.28}px,0) scale(${1 + y / h * 0.08})`;
    hero.querySelector('.hero-in').style.setProperty('--hy', (y * 0.18) + 'px');
    hero.querySelector('.hero-in').style.setProperty('--ho', String(clamp(1 - y / (h * 0.75))));
  }
  function duel() {
    const s = document.getElementById('trenches'); if (!s || !desktop()) return;
    const p = progress(s); s.style.setProperty('--p', p.toFixed(3));
    const split = 50 - clamp((p - 0.15) / 0.55) * 24; s.querySelector('.duel-in').style.setProperty('--split', split + '%');
    s.querySelector('.calm').style.setProperty('--p', clamp(p * 1.4).toFixed(3));
    s.querySelectorAll('.tile').forEach((t) => t.style.setProperty('--a', (1 + p * 5).toFixed(2) + 'px'));
    s.querySelector('.verdict').style.setProperty('--v', clamp((p - 0.72) / 0.18).toFixed(3));
    s.querySelector('.duel-in').style.opacity = String(1 - clamp((p - 0.72) / 0.2) * 0.8);
  }
  function stalls() {
    const s = document.getElementById('pools'), track = document.getElementById('track'); if (!s || !track) return;
    const items = [...track.children];
    if (!desktop()) { items.forEach((it) => it.classList.add('on')); return; }
    const p = progress(s); const max = track.scrollWidth - innerWidth;
    track.style.setProperty('--tx', (-p * max).toFixed(1) + 'px');
    const idx = Math.round(p * (items.length - 1));
    items.forEach((it, i) => it.classList.toggle('on', i === idx));
    document.querySelectorAll('#stallDots i').forEach((d, i) => d.classList.toggle('on', i === idx));
  }
  let rideLen = 0;
  function ride() {
    const s = document.getElementById('ride'); if (!s || !desktop()) return;
    const p = progress(s); s.style.setProperty('--p', p.toFixed(3));
    const on = document.getElementById('rpOn'), dot = document.getElementById('rideDot');
    if (on && !rideLen) { rideLen = on.getTotalLength(); on.style.strokeDasharray = rideLen; }
    const q = clamp(p * 1.08);
    if (on) { on.style.strokeDashoffset = String(rideLen * (1 - q)); const pt = on.getPointAtLength(rideLen * q); dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y); }
    const steps = [...document.querySelectorAll('#steps li')]; const k = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999));
    steps.forEach((li, i) => { li.classList.toggle('on', i === k); li.classList.toggle('done', i < k); });
    document.querySelectorAll('.node').forEach((n) => n.classList.toggle('on', Number(n.dataset.n) <= Math.min(4, Math.floor(q * 4.999))));
    s.style.setProperty('--w', clamp((p - 0.78) / 0.15).toFixed(3));
  }
  function finish() {
    const s = document.getElementById('end'); if (!s) return;
    const r = s.getBoundingClientRect(); s.style.setProperty('--p', clamp(1 - r.top / innerHeight).toFixed(3));
  }
  function racer() {
    const r = document.querySelector('#racer .sprite'); if (!r) return;
    const max = document.documentElement.scrollHeight - innerHeight; const p = max > 0 ? scrollY / max : 0;
    r.style.setProperty('--x', ((innerWidth - 50) * p).toFixed(1) + 'px');
    document.getElementById('racer').style.opacity = scrollY > innerHeight * 0.6 ? '1' : '0';
  }
  function nav() {
    document.getElementById('nav').classList.toggle('solid', scrollY > 40);
    const ids = ['pools', 'ride', 'payday', 'wallet', 'ledger', 'papers', 'faq']; let cur = null;
    for (const id of ids) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < innerHeight * 0.45) cur = id; }
    document.querySelectorAll('.links a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + cur));
  }
  let ticking = false;
  function onScroll() { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; hero(); duel(); stalls(); ride(); finish(); racer(); nav(); }); }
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
    addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', () => { rideLen = 0; onScroll(); });
    onScroll();
    // sprite frame width follows the element's size
    const fit = () => document.querySelectorAll('.sprite').forEach((s) => { const h = s.clientHeight || 26; const fw = h * 6580 / 277 / 14; s.style.setProperty('--fw', fw.toFixed(2) + 'px'); s.style.width = fw.toFixed(2) + 'px'; });
    fit(); addEventListener('resize', fit);
  };
  window.FX = FX;
})();
