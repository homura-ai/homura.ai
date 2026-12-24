import { brush, inherit, knock, loose, settle } from './motion.js';

const $ = (id) => document.getElementById(id);
const body = document.body, toast = $('toast');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TITLES = { home: 'Homura', enter: 'Homura 炎' };
let scene, loading, busy = false;

// The hearts keep the visitor's color on every page.
try {
  const { heart } = JSON.parse(localStorage.getItem('homura-fire'));
  if (/^rgb\(\d+ \d+ \d+\)$/.test(heart)) document.documentElement.style.setProperty('--heart', heart);
} catch {}

const load = () => (loading ??= import('./fire.js').then((m) => m.createScene({ calm })).then((s) => (scene = s)));

// Both pages' hearts beat on one clock, so nothing jumps when one takes over from the other.
const sync = () => { for (const a of $('gate').firstElementChild.getAnimations()) a.startTime = 0; };

async function go(view, push = true) {
  if (busy || body.dataset.view === view) return;
  busy = true;
  hush();
  if (push) try { history.pushState(null, '', view === 'enter' ? '/enter' : '/'); } catch {}
  await load();
  // Both pages are on screen while one burns into the other. The heart in the middle belongs to both.
  body.dataset.moving = view;
  sync();
  const box = $('gate').getBoundingClientRect();
  if (view === 'enter') { scene.start(box, home, parseFloat(getComputedStyle($('gate')).filter.slice(11)) || 1); await scene.pass(1, box); }
  else { await scene.pass(-1, box); inherit(home, scene.great); wake(); scene.rest(); }
  body.dataset.view = view;
  delete body.dataset.moving;
  delete body.dataset.fresh;
  document.title = TITLES[view];
  busy = false;
  const want = location.pathname.startsWith('/enter') ? 'enter' : 'home';
  if (want !== view) go(want, false);
  arm();
}

/* ---------- The home page's heart moves like the ones by the fire ---------- */
const home = loose(), art = $('gate').firstElementChild;
let frame = 0, then = 0;
function sway(now) {
  settle(home, Math.min(1 / 30, (now - then) / 1000)); then = now;
  art.style.transform = `translate(${home.ox}px, ${home.oy}px) rotate(${home.turn}rad) scale(${1 + home.swell})`;
  const still = !home.pushes.length && ['ox', 'oy', 'vx', 'vy', 'turn', 'turnV', 'swell', 'swellV'].every((k) => Math.abs(home[k]) < 0.0005);
  frame = still ? 0 : requestAnimationFrame(sway);
}
const wake = () => { if (!frame && !calm.matches) { then = performance.now(); frame = requestAnimationFrame(sway); } };
$('gate').addEventListener('pointermove', (e) => { brush(home, e.movementX || 0, e.movementY || 0); wake(); });
$('gate').addEventListener('pointerdown', (e) => { const b = $('gate').getBoundingClientRect(); knock(home, b.x + b.width / 2 - e.clientX, b.y + b.height / 2 - e.clientY, b.width); wake(); });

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
    toast.textContent = body.dataset.view === 'home' ? `The heart is waiting. ${verb} it.`
      : scene.heartLit ? `The fire is hungry. ${verb} it.` : `The heart is still cold. ${verb} the fire.`;
    toast.classList.add('on');
  }, 15000);
}
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { hush(); arm(); });

if (body.dataset.view === 'enter') load().then((s) => s.start());
else (window.requestIdleCallback ?? setTimeout)(() => load().then((s) => { if (!busy && body.dataset.view === 'home') s.rest(); }));
arm();
sync();
