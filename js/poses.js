// Section pose cut-outs: animate in on scroll, then drift gently with scroll
(() => {
  const els = [...document.querySelectorAll('.sec-pose')];
  if (!els.length) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) e.target.classList.add('show');
  }), { threshold: 0.25 });
  els.forEach(el => io.observe(el));
  if (reduce) return;
  let ticking = false;
  const update = () => {
    const vh = innerHeight;
    els.forEach(el => {
      if (!el.classList.contains('show')) return;
      const r = el.getBoundingClientRect();
      const p = (r.top + r.height / 2 - vh / 2) / vh;
      el.style.setProperty('--py', (p * -40).toFixed(1) + 'px');
    });
    ticking = false;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
})();
