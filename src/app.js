const $ = (id) => document.getElementById(id);
const body = document.body, iris = $('iris'), toast = $('toast');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TITLES = { home: 'Homura', enter: 'Homura 炎' };
let scene, loading, busy = false;

const load = () => (loading ??= import('./fire.js').then((m) => m.createScene({ calm })).then((s) => (scene = s)));

// Where the burning heart opens: over the home page's heart.
const burnFrom = async (dir) => {
  const box = $('gate').getBoundingClientRect();
  return (await import('./burn.js')).burn(dir, box, calm.matches);
};

async function go(view, push = true) {
  if (busy || body.dataset.view === view) return;
  busy = true;
  hush();
  if (push) try { history.pushState(null, '', view === 'enter' ? '/enter' : '/'); } catch {}
  if (view === 'enter') {
    await Promise.all([load(), burnFrom(1)]);
    body.dataset.view = 'enter';
    scene.start();
    iris.style.display = 'none';
  } else {
    await scene?.stop();
    body.dataset.view = 'home';
    await burnFrom(-1);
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
    toast.textContent = !scene?.running ? `The heart is waiting. ${verb} it.`
      : scene.heartLit ? `The fire is hungry. ${verb} it.` : `The heart is still cold. ${verb} the fire.`;
    toast.classList.add('on');
  }, 15000);
}
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { hush(); arm(); });

if (body.dataset.view === 'enter') load().then((s) => s.start());
else (window.requestIdleCallback ?? setTimeout)(() => { import('./fire.js'); import('./burn.js').then((m) => m.prepare()); });
arm();
