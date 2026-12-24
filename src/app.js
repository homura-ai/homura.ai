import { HEART, VIOLET } from './heart.js';

const $ = (id) => document.getElementById(id);
const body = document.body, iris = $('iris'), toast = $('toast');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TITLES = { home: 'Homura', enter: 'Homura 炎' };
let scene, loading, busy = false;

const load = () => (loading ??= import('./fire.js').then((m) => m.createScene({ calm })).then((s) => (scene = s)));

/* ---------- Heart iris: the heart swells until its black centre is the next page ---------- */
const RINGS = ['#c9a2ff', VIOLET.base, VIOLET.shade, '#2c0d5e', '#000'];
function runIris(dir) {
  if (calm.matches) {
    iris.innerHTML = '<rect width="100%" height="100%"/>';
    iris.style.display = 'block';
    return iris.animate({ opacity: dir > 0 ? [0, 1] : [1, 0] }, { duration: 300, fill: 'forwards' }).finished
      .then((a) => { if (dir < 0) { iris.style.display = 'none'; a.cancel(); } else a.cancel(); });
  }
  const box = $('gate').getBoundingClientRect();
  const cx = box.width ? box.x + box.width / 2 : innerWidth / 2;
  const cy = box.width ? box.y + box.height / 2 : innerHeight / 2;
  const from = (box.width || 200) / 100;
  const full = Math.hypot(innerWidth, innerHeight) / 52;
  iris.innerHTML = RINGS.map((c) => `<path d="${HEART}" fill="${c}"/>`).join('');
  iris.style.display = 'block';
  const paths = [...iris.children], dur = 1050, gap = 0.1;
  return new Promise((done) => {
    let t0;
    const step = (now) => {
      t0 ??= now;
      const raw = Math.min(1, (now - t0) / dur), p = dir > 0 ? raw : 1 - raw;
      paths.forEach((el, i) => {
        const q = Math.max(0, Math.min(1, (p - i * gap) / (1 - gap * (RINGS.length - 1))));
        const s = (i ? 0 : from * Math.min(1, p * 12)) + (full - (i ? 0 : from)) * q ** 2.6;
        el.setAttribute('transform', `translate(${cx} ${cy}) scale(${s}) translate(-50 -45)`);
      });
      if (raw < 1) return requestAnimationFrame(step);
      if (dir < 0) iris.style.display = 'none';
      done();
    };
    step(performance.now());
    requestAnimationFrame(step);
  });
}

async function go(view, push = true) {
  if (busy || body.dataset.view === view) return;
  busy = true;
  hush();
  if (push) try { history.pushState(null, '', view === 'enter' ? '/enter' : '/'); } catch {}
  if (view === 'enter') {
    await Promise.all([load(), runIris(1)]);
    body.dataset.view = 'enter';
    scene.start();
    iris.style.display = 'none';
  } else {
    await scene?.stop();
    body.dataset.view = 'home';
    await runIris(-1);
  }
  document.title = TITLES[view];
  busy = false;
  const want = location.pathname.startsWith('/enter') ? 'enter' : 'home';
  if (want !== view) go(want, false);
  arm();
}

const plain = (e) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button);
$('gate').addEventListener('click', (e) => { if (plain(e)) { e.preventDefault(); go('enter'); } });
$('back').addEventListener('click', (e) => { if (plain(e)) { e.preventDefault(); go('home'); } });
addEventListener('popstate', () => go(location.pathname.startsWith('/enter') ? 'enter' : 'home', false));

/* ---------- Toast after 15 seconds without a click ---------- */
let idle;
function hush() { clearTimeout(idle); toast.classList.remove('on'); }
function arm() {
  clearTimeout(idle);
  idle = setTimeout(() => {
    if (busy) return;
    const verb = matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click';
    toast.textContent = scene?.running && scene.heartLit ? `The fire is hungry. ${verb} it.` : `The heart is waiting. ${verb} it.`;
    toast.classList.add('on');
  }, 15000);
}
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { hush(); arm(); });

if (body.dataset.view === 'enter') load().then((s) => s.start());
else (window.requestIdleCallback ?? setTimeout)(() => import('./fire.js'));
arm();
