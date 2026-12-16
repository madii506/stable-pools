// STABLE flair: a scroll rail along the top, giant section numerals with parallax, moving track rails in the dark bands,
// kicker lines that draw in, the glossary flipping itself, the launch board's entrance, the finish herd.
// CSS does the drawing; this file only adds the pieces and sets a few classes. Off-screen work is skipped.
(function () {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // a thin rail across the top that fills as you scroll; also publishes scrollY as --sy for the track rails
  function rail() {
    const r = document.createElement('div'); r.className = 'prog'; r.setAttribute('aria-hidden', 'true'); document.body.appendChild(r);
    let queued = false;
    const paint = () => { queued = false; const h = document.documentElement.scrollHeight - innerHeight; r.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h).toFixed(4) : 0})`; document.documentElement.style.setProperty('--sy', String(Math.round(scrollY))); };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(paint); } }, { passive: true }); addEventListener('resize', paint); paint();
  }

  // giant numerals behind each band, numbered by the section's place on the page, drifting slower than the page
  function numerals() {
    const all = $$('main > section').filter((s) => s.id !== 'top' && s.id !== 'end');
    const bands = [];
    all.forEach((s, i) => { if (!s.classList.contains('band')) return; const n = document.createElement('b'); n.className = 'bnum'; n.setAttribute('aria-hidden', 'true'); n.textContent = String(i + 1).padStart(2, '0'); s.prepend(n); bands.push(s); });
    if (RM) return;
    let queued = false;
    const paint = () => { queued = false; for (const b of bands) { const r = b.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) continue; b.firstElementChild.style.transform = `translate3d(0,${(r.top * -0.22).toFixed(1)}px,0)`; } };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(paint); } }, { passive: true }); paint();
  }

  // dashed track rails at the top and bottom of every dark band; they slide with the scroll (CSS reads --sy)
  function rails() { $$('.band.dark').forEach((b) => { const i = document.createElement('i'); i.className = 'rails'; i.setAttribute('aria-hidden', 'true'); b.appendChild(i); }); }

  // a short line draws in front of each mono kicker when it arrives
  function kicks() {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('k-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    $$('.kick').forEach((k) => io.observe(k));
  }

  // the glossary turns one card at a time while it is on screen; it stops while you hover or click
  function glossCycle() {
    const g = $('#gloss'); if (!g || RM) return;
    let i = 0, timer = null, hold = false;
    g.addEventListener('mouseenter', () => (hold = true)); g.addEventListener('mouseleave', () => (hold = false));
    g.addEventListener('click', () => { hold = true; clearTimeout(g._t); g._t = setTimeout(() => (hold = false), 8000); });
    const step = () => { if (hold) return; const cards = $$('.gl', g); if (!cards.length) return; cards.forEach((c) => c.classList.remove('auto')); cards[i % cards.length].classList.add('auto'); i++; };
    new IntersectionObserver((es) => { clearInterval(timer); if (es[0].isIntersecting) { step(); timer = setInterval(step, 2600); } else $$('.gl', g).forEach((c) => c.classList.remove('auto')); }, { threshold: 0.25 }).observe(g);
  }

  // the launch board plays its entrance once, when it first comes into view; later repaints stay still
  function board() {
    const l = $('#slist'); if (!l) return;
    if (RM) return;
    new IntersectionObserver((es, o) => { if (!es[0].isIntersecting) return; o.disconnect(); l.classList.add('first'); setTimeout(() => l.classList.remove('first'), 4200); }, { rootMargin: '0px 0px -15% 0px' }).observe(l);
  }

  document.addEventListener('DOMContentLoaded', () => { rail(); numerals(); rails(); kicks(); glossCycle(); board(); });
})();
