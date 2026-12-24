const $ = (id) => document.getElementById(id);
const body = document.body, toast = $('toast');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TITLES = { home: 'Homura', enter: 'Homura 炎' };
let scene, loading, busy = false;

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
  if (view === 'enter') { scene.start(box); await scene.pass(1, box); }
  else { await scene.pass(-1, box); scene.stop(); }
  body.dataset.view = view;
  delete body.dataset.moving;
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
    toast.textContent = !scene?.running ? `The heart is waiting. ${verb} it.`
      : scene.heartLit ? `The fire is hungry. ${verb} it.` : `The heart is still cold. ${verb} the fire.`;
    toast.classList.add('on');
  }, 15000);
}
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { hush(); arm(); });

if (body.dataset.view === 'enter') load().then((s) => s.start());
else (window.requestIdleCallback ?? setTimeout)(() => load());
arm();
sync();
