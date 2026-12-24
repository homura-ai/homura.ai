import { brush, inherit, knock, loose, settle, turns } from './motion.js';

const $ = (id) => document.getElementById(id);
const body = document.body, toast = $('toast');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const pages = JSON.parse($('pages').textContent);
let scene, loading, tries = 0, busy = false;

// The hearts keep the visitor's color on every page.
try {
  const { heart } = JSON.parse(localStorage.getItem('homura-fire'));
  if (/^rgb\(\d+ \d+ \d+\)$/.test(heart)) document.documentElement.style.setProperty('--heart', heart);
} catch {}

// A failed load is forgotten, so the next click tries again; the number keeps browsers from repeating the failure.
const load = () => (loading ??= import(`./fire.js${tries ? `?${tries}` : ''}`).then((m) => m.createScene({ calm })).then((s) => (scene = s)).catch((e) => { loading = null; tries++; throw e; }));

// The page's title and description, for the address bar, bookmarks and sharing.
function describe(view) {
  const { path, title, description } = pages[view], url = 'https://homura.ai' + path;
  document.title = title;
  document.querySelector('link[rel=canonical]').href = url;
  for (const [name, text] of [['name=description', description], ['property="og:title"', title], ['property="og:description"', description], ['property="og:url"', url]]) document.querySelector(`meta[${name}]`).content = text;
}

// Both pages' hearts beat on one clock, so nothing jumps when one takes over from the other.
const sync = () => { for (const a of $('gate').firstElementChild.getAnimations()) a.startTime = 0; };

async function go(view, push = true) {
  if (busy || body.dataset.view === view) return;
  busy = true;
  hush();
  if (push) try { history.pushState(null, '', pages[view].path); } catch {}
  const rooms = [$('home'), $('enter')];
  try {
    await load();
    // Both pages are on screen while one burns into the other. The heart in the middle belongs to both.
    body.dataset.moving = view;
    for (const el of rooms) el.inert = true;
    sync();
    const box = $('gate').getBoundingClientRect();
    if (view === 'enter') { scene.start(box, home, parseFloat(getComputedStyle($('gate')).filter.slice(11)) || 1); await scene.pass(1, box); }
    else { await scene.pass(-1, box); inherit(home, scene.great); wake(); scene.rest(); }
    body.dataset.view = view;
    delete body.dataset.fresh;
    describe(view);
  } catch (e) {
    console.error(e);
    if (view === 'home') return location.reload(); // the address is already the home page's
    try { history.replaceState(null, '', pages.home.path); } catch {}
    say(COLD);
  } finally {
    delete body.dataset.moving;
    for (const el of rooms) el.inert = false;
    busy = false;
  }
  // Keyboard and screen reader users carry on from the heart both pages share.
  if (body.dataset.view === view) (view === 'home' ? $('gate') : scene.great.el).focus({ preventScroll: true });
  const want = location.pathname.startsWith('/enter') ? 'enter' : 'home';
  if (want !== body.dataset.view) return go(want, false);
  if (body.dataset.view === view) arm();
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
let stroked = 0;
$('home').addEventListener('pointermove', (e) => {
  const since = Math.min(0.05, Math.max(0.004, (e.timeStamp - stroked) / 1000)), b = $('gate').getBoundingClientRect(); stroked = e.timeStamp;
  if (calm.matches) return;
  brush(home, e.movementX || 0, e.movementY || 0, e.clientX - b.x - b.width / 2 - home.ox, e.clientY - b.y - b.height / 2 - home.oy, b.width, since);
  if (home.pushes.length) wake();
});
$('gate').addEventListener('pointerdown', (e) => { if (calm.matches) return; const b = $('gate').getBoundingClientRect(); knock(home, b.x + b.width / 2 - e.clientX, b.y + b.height / 2 - e.clientY, b.width); wake(); });

calm.addEventListener('change', () => { Object.assign(home, loose()); art.style.transform = ''; });

const plain = (e) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button);
$('gate').addEventListener('click', (e) => { if (plain(e)) { e.preventDefault(); go('enter'); } });
$('back').addEventListener('click', (e) => { if (plain(e)) { e.preventDefault(); go('home'); } });
addEventListener('popstate', () => go(location.pathname.startsWith('/enter') ? 'enter' : 'home', false));

/* ---------- Toast after 15 seconds without a click ---------- */
const COLD = 'The fire won’t light. Check your connection and try again.';
let idle;
const say = (text) => { toast.textContent = text; toast.classList.add('on'); };
function hush() { clearTimeout(idle); toast.classList.remove('on'); }
const SPIN = 'The heart can spin. Flick its edge.';
function hints() {
  const verb = matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click', home = body.dataset.view === 'home';
  if (!home && (!scene || scene.cold)) return [];
  const first = home ? `The heart is waiting. ${verb} it.` : scene.heartLit ? `The fire is hungry. ${verb} it.` : `The heart is still cold. ${verb} it.`;
  return turns.full || calm.matches ? [first] : [first, SPIN];
}
// Each hint gets fifteen seconds, then fades into the next. hush() stops the timer, and with it the whole round.
const wait = (ms) => new Promise((done) => (idle = setTimeout(done, ms)));
async function arm() {
  clearTimeout(idle);
  for (let n = 0; ; n++) {
    await wait(15000);
    const all = hints(), text = all[n % all.length];
    if (busy || !text) return;
    if (toast.classList.contains('on') && toast.textContent !== text) { toast.classList.remove('on'); await wait(850); }
    say(text);
  }
}
turns.heard = () => { if (toast.classList.contains('on') && toast.textContent === SPIN) { hush(); arm(); } };
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { hush(); arm(); });

if (body.dataset.view === 'enter') load().then((s) => s.start()).catch((e) => { console.error(e); say(COLD); });
else (window.requestIdleCallback ?? setTimeout)(() => load().then((s) => { if (!busy && body.dataset.view === 'home') s.rest(); }).catch(() => {})); // a click tries again, and says so if it fails
arm();
sync();
