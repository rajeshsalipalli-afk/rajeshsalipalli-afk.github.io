/* Scroll + mouse depth effects (2026-12-31) */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const q = (s) => Array.from(document.querySelectorAll(s));
  const hero = document.querySelector('.hero-scene');
  const me = document.querySelector('.hero-me');
  const bg = document.querySelector('.hero-scene .scene-bg');
  const stars2 = document.querySelector('.hero-scene .stars2');
  const tags = q('.hero-scene .gtag');
  const depth = q('.role-img img, .proj-img img, .svc-art img, .sec-pose img, .pose img, .ico3d img, .chart, .why-card, .steps li');
  depth.forEach((el, i) => { el.dataset.pf = el.matches('.chart, .why-card, .steps li') ? 0.04 : 0.08 + (i % 3) * 0.03; el.style.willChange = 'transform'; });
  let mx = 0, my = 0, sy = scrollY, ticking = false;
  const run = () => {
    ticking = false;
    const vh = innerHeight;
    if (hero) {
      const k = Math.min(sy, vh * 1.2);
      if (bg) bg.style.transform = `translate3d(${mx * -10}px, ${k * 0.35 + my * -8}px, 0) scale(1.06)`;
      if (stars2) stars2.style.transform = `translate3d(${mx * -22}px, ${k * 0.5 + my * -16}px, 0)`;
      if (me) me.style.translate = `${mx * 14}px ${k * 0.12 + my * 8}px`;
      tags.forEach((t, i) => { t.style.translate = `${mx * (18 + i * 4)}px ${-k * (0.06 + i * 0.02) + my * (10 + i * 2)}px`; });
    }
    depth.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      const c = (r.top + r.height / 2 - vh / 2) / vh; // -1 .. 1 around the middle
      el.style.translate = `0 ${(-c * 60 * el.dataset.pf * 10).toFixed(1)}px`;
    });
  };
  const ask = () => { if (!ticking) { ticking = true; requestAnimationFrame(run); } };
  addEventListener('scroll', () => { sy = scrollY; ask(); }, { passive: true });
  addEventListener('resize', ask, { passive: true });
  if (hero && matchMedia('(pointer: fine)').matches) {
    hero.addEventListener('mousemove', (e) => { const r = hero.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - 0.5; my = (e.clientY - r.top) / r.height - 0.5; ask(); });
    hero.addEventListener('mouseleave', () => { mx = my = 0; ask(); });
  }
  // scroll-down mouse indicator in the hero
  if (hero && !hero.querySelector('.scroll-mouse')) {
    const a = document.createElement('a'); a.className = 'scroll-mouse'; a.href = '#impact'; a.setAttribute('aria-label', 'Scroll down');
    a.innerHTML = '<span></span>'; hero.appendChild(a);
    addEventListener('scroll', () => a.classList.toggle('gone', scrollY > 80), { passive: true });
  }
  run();
})();
