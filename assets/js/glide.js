// STABLE glide: inertia smooth scrolling (Lenis, MIT) and a herd that gallops across the screen
// whenever a menu link or section dot sends you somewhere. Reduced motion keeps the browser's own scrolling.
(function () {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lenis = null;
  if (!RM && window.Lenis) {
    document.documentElement.style.scrollBehavior = 'auto';
    lenis = new window.Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 1, touchMultiplier: 1.3 });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    window.GLIDE = lenis;
  }
  // the herd
  const wipe = document.createElement('div'); wipe.className = 'gwipe'; wipe.setAttribute('aria-hidden', 'true');
  const H = [[-190, 120, 0.04], [-110, 170, 0.0], [-30, 210, 0.1], [40, 150, 0.06], [110, 190, 0.14], [170, 110, 0.02], [-60, 90, 0.2]];
  wipe.innerHTML = H.map(([y, w, d]) => `<i style="--y:${y}px;--w:${w}px;--d:${d}s"></i>`).join('');
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(wipe));
  const gallop = () => { if (RM) return; wipe.classList.remove('go'); void wipe.offsetWidth; wipe.classList.add('go'); clearTimeout(gallop.t); gallop.t = setTimeout(() => wipe.classList.remove('go'), 1700); };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute('href').slice(1); const el = id ? document.getElementById(id) : null; if (!el && id !== 'top') return;
    e.preventDefault();
    const target = id === 'top' || !el ? 0 : el;
    const dist = Math.abs((id === 'top' ? 0 : el.getBoundingClientRect().top + scrollY) - scrollY);
    if (dist > innerHeight * 1.5) gallop();
    if (lenis) lenis.scrollTo(target, { duration: Math.min(2.4, 0.9 + dist / 6000), easing: (x) => (x < 0.5 ? 8 * x ** 4 : 1 - Math.pow(-2 * x + 2, 4) / 2) });
    else if (target === 0) scrollTo({ top: 0 }); else el.scrollIntoView();
    if (history.replaceState) history.replaceState(null, '', '#' + id);
  });
})();
