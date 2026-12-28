import { BACK, tips } from './guide.js?v=667f2bb26d';
import { fill } from './heart.js?v=667f2bb26d';
import { castLight } from './light.js?v=667f2bb26d';
import { brush, drag, draw, grab, inherit, loose, listeners, release, settle, done } from './motion.js?v=667f2bb26d';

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
const load = () => (loading ??= import('./fire.js?v=667f2bb26d').then((m) => m.createScene({ calm })).then((s) => (scene = s)).catch((e) => { stuck = true; throw e; }));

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
function shine() {
  const color = getComputedStyle(document.documentElement).getPropertyValue('--heart');
  if (color !== lit) castLight(light, lit = color);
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

const plain = (e) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button);
$('gate').addEventListener('click', (e) => { if (e.detail && !calm.matches && home.dragged) return e.preventDefault(); if (plain(e) && !stuck) { e.preventDefault(); go('enter'); } });
$('back').addEventListener('click', (e) => { if (plain(e) && !stuck) { e.preventDefault(); go('home'); } });
addEventListener('popstate', () => stuck ? location.reload() : go(location.pathname.startsWith('/enter') ? 'enter' : 'home', false));

/* ---------- Toast after 15 seconds without a click, or 10 on the home page ---------- */
const COLD = 'The fire won’t light. Check your connection and try again.';
let idle;
const say = (text) => { toast.textContent = text; toast.classList.add('on'); };
let trickShown = 0; // when one of them last came by itself
function hush() { clearTimeout(idle); toast.classList.remove('on'); }
const verb = () => (matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click');
// tips() in guide.js has one hint for everything there is to do. Those in HOME go for the first page's heart too, and those
// in CALM for visitors who asked for less motion. learn() in motion.js is told when each has been done.
const TRICKS = () => tips(verb() === 'Tap');
const HOME = ['spin', 'drag'], CALM = ['fire'];
function hints() {
  const home = body.dataset.view === 'home';
  if (!home && (!scene || scene.cold)) return [];
  if (!home && scene.stopped) return [`Time stands still. ${verb()} the middle heart.`, ...(done.has('back') ? [] : [BACK])];
  const first = home ? `The heart is waiting. ${verb()} it.` : scene.heartLit ? `The fire is hungry. ${verb()} it.` : `The heart is still cold. ${verb()} it.`;
  return [first, ...tricks()];
}
// Hints about what hasn't been tried yet.
const tricks = () => scene?.stopped ? [] : Object.entries(TRICKS()).filter(([t]) => !done.has(t) && (body.dataset.view === 'enter' || HOME.includes(t)) && (!calm.matches || CALM.includes(t))).map(([, hint]) => hint).filter(Boolean);
// The home page's first comes sooner. Each hint gets fifteen seconds, then fades into the next. hush() stops the timer, and with it the whole round.
const wait = (ms) => new Promise((done) => (idle = setTimeout(done, ms)));
async function arm() {
  clearTimeout(idle);
  for (let n = 0; ; n++) {
    await wait(n || body.dataset.view !== 'home' ? 15000 : 10000);
    const all = hints(), text = all[n % all.length];
    if (busy || !text) return;
    if (toast.classList.contains('on') && toast.textContent !== text) { toast.classList.remove('on'); await wait(850); }
    const still = hints(); say(still[n % still.length] ?? text); // what was tried during the fade needs no hint
  }
}
const isTrick = () => Object.values(TRICKS()).includes(toast.textContent);
listeners.push(() => { if (toast.classList.contains('on') && isTrick() && !tricks().includes(toast.textContent)) { hush(); arm(); } });
// These also come every 25 seconds, in turn, even to someone who never stops clicking, and clicks leave them up long
// enough to read.
let turn = 0;
setInterval(() => {
  const left = tricks();
  if (!left.length || busy || document.hidden || toast.classList.contains('on') || !hints().length) return;
  say(left[turn++ % left.length]); trickShown = performance.now();
}, 25000);
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { if (!isTrick() || performance.now() - trickShown > 5000) hush(); arm(); });

if (body.dataset.view === 'enter') load().then((s) => s.start()).catch((e) => { console.error(e); say(COLD); });
else (window.requestIdleCallback ?? setTimeout)(() => load().then((s) => { if (!busy && body.dataset.view === 'home') { s.rest(); shine(); } }).catch(() => {}));
arm();
sync();
