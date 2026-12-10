// UI interactions: nav, reveal, counters, tilt, typing
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(hover: none)').matches;

// nav + progress
const nav = $('.nav'), bar = $('.progress');
addEventListener('scroll', () => {
  nav.classList.toggle('scrolled', scrollY > 30);
  const h = document.documentElement.scrollHeight - innerHeight;
  bar.style.width = (h > 0 ? (scrollY / h) * 100 : 0) + '%';
}, { passive: true });
$('.burger').addEventListener('click', () => $('.links').classList.toggle('open'));
$$('.links a').forEach(a => a.addEventListener('click', () => $('.links').classList.remove('open')));

// typing roles
const roles = ['Head of Creative', 'Digital Marketing Leader', 'E-Commerce Operations Head', 'Website Developer', 'Brand & Packaging Strategist'];
const tEl = $('#typed');
let ri = 0, ci = 0, del = false;
tEl && (function type() {
  const w = roles[ri];
  tEl.textContent = w.slice(0, ci);
  if (!del && ci < w.length) ci++;
  else if (del && ci > 0) ci--;
  else if (!del) { del = true; return setTimeout(type, 1600); }
  else { del = false; ri = (ri + 1) % roles.length; }
  setTimeout(type, del ? 35 : 75);
})();

// counters
function count(el) {
  const end = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length;
  const pre = el.dataset.pre || '', suf = el.dataset.suf || '';
  const t0 = performance.now(), dur = 1800;
  (function step(t) {
    const p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
    el.textContent = pre + (end * e).toFixed(dec) + suf;
    if (p < 1) requestAnimationFrame(step);
  })(t0);
}

// reveal observer
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  const el = e.target;
  el.classList.add('in');
  $$('[data-count]', el).forEach(count);
  if (el.matches('[data-count]')) count(el);
  $$('.fill', el).forEach(f => f.style.width = f.dataset.w + '%');
  io.unobserve(el);
}), { threshold: .18 });
$$('.reveal').forEach(el => { const d = (el.dataset.d || 0) + 'ms'; el.style.transitionDelay = d; el.style.setProperty('--d', d); io.observe(el); });

// 3D tilt
if (!touch && !reduce) {
  $$('.tilt').forEach(el => {
    const max = el.classList.contains('portrait') ? 14 : 9;
    el.addEventListener('mousemove', e => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.transform = `rotateY(${(x - .5) * max * 2}deg) rotateX(${(.5 - y) * max * 2}deg) translateZ(0)`;
      el.style.setProperty('--gx', x * 100 + '%'); el.style.setProperty('--gy', y * 100 + '%');
    });
    el.addEventListener('mouseleave', () => el.style.transform = '');
  });
}
// tap to flip on touch
$$('.flip').forEach(f => f.addEventListener('click', () => f.classList.toggle('on')));
$('#yr').textContent = new Date().getFullYear();