import { fill } from './heart.js?v=1ce55cef61';
import { forge } from './forge.js?v=1ce55cef61';
import { brush, drag, draw, grab, inherit, loose, release, settle } from './motion.js?v=1ce55cef61';

const $ = (id) => document.getElementById(id);
const body = document.body, toast = $('toast');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const pages = JSON.parse($('pages').textContent);
let scene, loading, busy = false;

// The hearts keep the visitor's color on every page.
try {
  const { heart, gradual } = JSON.parse(localStorage.getItem('homura-fire'));
  if (heart.length <= 7 && heart.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))) document.documentElement.style.setProperty('--heart', fill(heart, gradual !== false));
} catch {}

// If the fire can't be loaded, the links between the pages go back to being plain links, which load everything afresh.
let stuck = false;
const load = () => (loading ??= import('./fire.js?v=1ce55cef61').then((m) => m.createScene({ calm })).then((s) => (scene = s)).catch((e) => { stuck = true; throw e; }));

// The page's title and description, for the address bar, bookmarks and sharing.
function describe(view) {
  const { path, title, description } = pages[view], url = 'https://homura.ai' + path;
  document.title = title;
  document.querySelector('link[rel=canonical]').href = url;
  for (const [name, text] of [['name=description', description], ['property="og:title"', title], ['property="og:description"', description], ['property="og:url"', url]]) document.querySelector(`meta[${name}]`).content = text;
}

// Both pages' hearts beat on one clock, so nothing jumps when one takes over from the other.
const sync = () => { for (const el of [$('gate').firstElementChild, $('light').firstElementChild]) for (const a of el.getAnimations()) a.startTime = 0; };

async function go(view, push = true) {
  if (busy || body.dataset.view === view) return;
  busy = true;
  hush();
  if (push) try { history.pushState(null, '', pages[view].path); } catch {}
  const rooms = [$('home'), $('enter')];
  try {
    await load();
    if (view === 'home') shine();
    // Both pages are on screen while one burns into the other. The heart in the middle belongs to both.
    body.dataset.moving = view;
    for (const el of rooms) el.inert = true;
    sync();
    const box = $('gate').getBoundingClientRect();
    if (view === 'enter') { scene.start(box, home, parseFloat(getComputedStyle($('gate')).filter.slice(11)) || 1); await scene.pass(1, box); }
    else { follow(box.x + box.width / 2, box.y + box.height / 2); await scene.pass(-1, box); inherit(home, scene.great);
      if (scene.great.held) for (const k of ['held', 'dragged', 'from', 'grip', 'drag']) home[k] = scene.great[k]; // still in the hand
      wake(); scene.rest(); }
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

/* ---------- The light the home page's heart casts, in the visitor's colors ---------- */
const light = $('light').firstElementChild; let lit;
async function shine() {
  const color = getComputedStyle(document.documentElement).getPropertyValue('--heart');
  if (color === lit) return;
  const { px } = await forge('light', lit = color), size = Math.sqrt(px.length / 4); if (color !== lit) return;
  light.width = light.height = size; light.getContext('2d').putImageData(new ImageData(px, size), 0, 0); light.classList.add('on');
}
const place = () => { const gate = $('gate'); if (gate.offsetWidth) for (const [k, x] of [['--x', gate.offsetLeft + gate.offsetWidth / 2], ['--y', gate.offsetTop + gate.offsetHeight / 2]]) light.style.setProperty(k, x + 'px'); };
for (const el of $('home').children) if (el !== light.parentElement) new ResizeObserver(place).observe(el);
addEventListener('resize', place);
if (body.dataset.view === 'home') shine();

/* ---------- The home page's heart moves like the ones by the fire ---------- */
const home = loose(), art = $('gate').firstElementChild, pose = (transform) => $('home').style.setProperty('--pose', transform); // for the heart, its light and where it can be touched
let frame = 0, then = 0;
const show = (x = home.ox, y = home.oy) => pose(`translate(${x}px, ${y}px) rotate(${home.turn}rad) scale(${1 + home.swell})`);
// On the way back its light already shines around the heart that the fire's canvas still draws, and moves with it.
function follow(x, y) { if (body.dataset.moving === 'home') { const [atX, atY] = scene.spot; inherit(home, scene.great); show(atX - x, atY - y); requestAnimationFrame(() => follow(x, y)); } }
function sway(now) {
  settle(home, Math.min(1 / 30, (now - then) / 1000), Math.max(0.004, (now - then) / 1000)); then = now;
  show();
  const still = !home.pushes.length && ['ox', 'oy', 'vx', 'vy', 'turn', 'turnV', 'swell', 'swellV'].every((k) => Math.abs(home[k]) < 0.0005);
  frame = still ? 0 : requestAnimationFrame(sway);
}
const wake = () => { if (!frame && !calm.matches) { then = performance.now(); frame = requestAnimationFrame(sway); } };
// Here its turning slows down sooner than by the fire.
home.brake = 0.65;
// When the site opens here, the heart drops in from above the screen, spinning. It is fast from the start, and turns at a
// speed that leaves it no strength to hang near the top or swing far back once it no longer goes round.
if (body.dataset.view === 'home' && !calm.matches) {
  const gate = $('gate'); home.oy = -(gate.offsetTop + gate.offsetHeight * 1.6); home.turnV = Math.random() < 0.5 ? 25.2 : -25.2; home.vy = -2.6 * home.oy;
  show(); wake();
}
let stroked = 0;
addEventListener('pointermove', (e) => {
  if (body.dataset.view !== 'home' || body.dataset.moving) return;
  const since = Math.min(0.05, Math.max(0.004, (e.timeStamp - stroked) / 1000)), b = $('gate').getBoundingClientRect(); stroked = e.timeStamp;
  if (calm.matches) return;
  if (home.held && home.from.id === e.pointerId) { drag(home, e); wake(); }
  if (!home.drag && brush(home, e.movementX || 0, e.movementY || 0, e.clientX - b.x - b.width / 2 - home.ox, e.clientY - b.y - b.height / 2 - home.oy, b.width, since, 0.6)) wake();
});
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(t, (e) => { if (home.from?.id === e.pointerId) release(home); });
addEventListener('blur', () => release(home));
document.addEventListener('visibilitychange', () => release(home));
$('gate').addEventListener('contextmenu', (e) => { if (e.pointerType !== 'mouse') e.preventDefault(); }); // a long press holds the heart
$('gate').addEventListener('pointerdown', (e) => { if (calm.matches || home.held) return; $('gate').setPointerCapture(e.pointerId); const b = $('gate').getBoundingClientRect(); grab(home, e, { x: home.ox, y: home.oy }, e.clientX - b.x - b.width / 2 - home.ox, e.clientY - b.y - b.height / 2 - home.oy, b.width); draw(home, b.x + b.width / 2 - e.clientX, b.y + b.height / 2 - e.clientY, b.width); wake(); });

calm.addEventListener('change', () => { Object.assign(home, loose()); pose('none'); });

// The browser's own dragging of links and selected text would show a see-through copy of the page, and end the page's own.
addEventListener('dragstart', (e) => e.preventDefault());

const plain = (e) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button);
$('gate').addEventListener('click', (e) => { if (e.detail && !calm.matches && home.dragged) return e.preventDefault(); if (plain(e) && !stuck) { e.preventDefault(); go('enter'); } });
$('back').addEventListener('click', (e) => { if (plain(e) && !stuck) { e.preventDefault(); go('home'); } });
addEventListener('popstate', () => stuck ? location.reload() : go(location.pathname.startsWith('/enter') ? 'enter' : 'home', false));

/* ---------- The hint ---------- */
// There is one: it points to the guide, 15 seconds after the fire was entered, until the guide has been opened.
const COLD = 'The fire won’t light. Check your connection and try again.';
let idle, shown = 0, guided = false;
const say = (text) => { toast.textContent = text; toast.classList.add('on'); shown = performance.now(); };
function hush() { clearTimeout(idle); toast.classList.remove('on'); }
function arm() {
  clearTimeout(idle);
  if (body.dataset.view === 'enter' && !guided) idle = setTimeout(() => { if (scene && !scene.cold) say('There is much to do here. You may consult the guide, or discover things on your own.'); }, 15000);
}
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => {
  if (!busy && toast.classList.contains('on') && performance.now() - shown > 5000) hush(); // long enough to read
});
$('ask').addEventListener('click', () => { guided = true; hush(); });

if (body.dataset.view === 'enter') load().then((s) => s.start()).catch((e) => { console.error(e); say(COLD); });
// The fire is prepared once the heart has fallen most of the way, or as soon as it is clicked.
else (home.vy ? (f) => setTimeout(f, 900) : window.requestIdleCallback ?? setTimeout)(() => load().then((s) => { if (!busy && body.dataset.view === 'home') { s.rest(); shine(); } }).catch(() => {}));
arm();
sync();
