// The fire: a fluid simulation. Heat rises, curls and cools, passing through the hearts, which it can light.
import * as S from './shaders.js?v=769ad75cc0';
import { begin, program, target as surface } from './gl.js?v=769ad75cc0';
import { forge } from './forge.js?v=769ad75cc0';
import { clockFace } from './clock.js?v=769ad75cc0';
import { guide } from './guide.js?v=769ad75cc0';
import { fill } from './heart.js?v=769ad75cc0';
import { heartPixels, heartTextures } from './heartform.js?v=769ad75cc0';
import { createPast } from './past.js?v=769ad75cc0';
import { body, brush, clamp, drag, draw, fall, grab, inherit, loose, release, repel, scatter, settle, shove, step } from './motion.js?v=769ad75cc0';

// Each palette has two flames, from the cool edge to the hot core: the first and second fire use one each, and
// the hearts burn with both. In Lesbian they are the two halves of the seven-stripe flag.
const PALETTES = {
  Lesbian: { one: ['#d52d00', '#ef7627', '#ff9a56', '#ffffff'], two: ['#a30262', '#b55690', '#d162a4', '#ffffff'] },
  Trans: { one: ['#2596d1', '#5bcefa', '#a8e6fd', '#ffffff'], two: ['#e0708f', '#f5a9b8', '#fbd3dc', '#ffffff'],
    flag: ['#5bcefa', '#f5a9b8', '#ffffff', '#f5a9b8', '#5bcefa'] },
  Bi: { one: ['#d60270', '#f0348f', '#ff8cc0', '#ffffff'], two: ['#0038a8', '#2f63e6', '#86a8ff', '#f0f4ff'],
    flag: ['#d60270', '#d60270', '#9b4f96', '#0038a8', '#0038a8'] },
  Pan: { one: ['#ff218c', '#ff5fae', '#ffd800', '#fffbe0'], two: ['#1a86e0', '#21b1ff', '#8fdcff', '#ffffff'],
    flag: ['#ff218c', '#ffd800', '#21b1ff'] },
  Nonbinary: { one: ['#e0b800', '#fcf434', '#fff9a0', '#ffffff'], two: ['#6a2fb0', '#9c59d1', '#cfa6f0', '#ffffff'],
    flag: ['#fcf434', '#ffffff', '#9c59d1', '#2c2c2c'] },
  Genderfluid: { one: ['#ff3f7f', '#ff76a4', '#ffc2d6', '#ffffff'], two: ['#2f3cbe', '#c011d7', '#e27bf0', '#ffffff'],
    flag: ['#ff76a4', '#ffffff', '#c011d7', '#2c2c2c', '#2f3cbe'] },
  Ace: { one: ['#800080', '#b03cc0', '#e0a0ec', '#ffffff'], two: ['#5a5a66', '#a3a3a3', '#d8d8de', '#ffffff'],
    flag: ['#2c2c2c', '#a3a3a3', '#ffffff', '#800080'] },
  Aro: { one: ['#1f8a2e', '#3da542', '#a7d379', '#ffffff'], two: ['#5a5a66', '#a9a9a9', '#d8d8de', '#ffffff'],
    flag: ['#3da542', '#a7d379', '#ffffff', '#a9a9a9', '#2c2c2c'] },
  Rainbow: { one: ['#e40303', '#ff8c00', '#ffed00', '#fffde0'], two: ['#004dff', '#008026', '#6fe08a', '#f0fff4'],
    flag: ['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'] },
  Ember: { one: ['#c41200', '#ff4d00', '#ffa51f', '#fff3d0'], two: ['#8f0a00', '#e02a00', '#ff7a1c', '#ffe3a8'],
    flag: ['#8f0a00', '#e02a00', '#ff7a1c', '#ffc34d', '#fff3d0'] },
  Foxfire: { one: ['#0050c8', '#1493ff', '#6fd6ff', '#f2fdff'], two: ['#007f8c', '#00c2c7', '#86f5e6', '#f2fffc'],
    flag: ['#0050c8', '#1493ff', '#6fd6ff', '#86f5e6', '#00c2c7'] },
  Witchfire: { one: ['#0f8f2a', '#3fe04a', '#b4ff7a', '#fbffe8'], two: ['#5a12b0', '#9b35f0', '#d398ff', '#ffffff'],
    flag: ['#0f8f2a', '#3fe04a', '#b4ff7a', '#d398ff', '#9b35f0'] },
  Moonlight: { one: ['#5a6fb0', '#9fb4e8', '#dbe6ff', '#ffffff'], two: ['#7a68a8', '#b8a6dc', '#e8deff', '#ffffff'],
    flag: ['#5a6fb0', '#9fb4e8', '#ffffff', '#b8a6dc', '#7a68a8'] },
  Sakura: { one: ['#e0427a', '#ff86ab', '#ffc4d6', '#ffffff'], two: ['#b03a62', '#f2a0b4', '#ffdce4', '#ffffff'],
    flag: ['#b03a62', '#ff86ab', '#ffc4d6', '#ffdce4', '#ffffff'] },
  Violet: { plain: true, one: ['#7a18d8', '#b64dff', '#e88cff', '#ffe8ff'], two: ['#9420d4', '#d060ff', '#f79cff', '#ffe8ff'],
    flag: ['#7a18d8', '#b64dff', '#e88cff', '#f79cff', '#ffe8ff'] },
};
const FIRES = { one: 'First', two: 'Second', hearts: 'Hearts' };
const SMALL = 30, WIND = 0.03, BLAST = 0.65, PERIOD = 60 / 72, START = 0.1, TOP = 0.86, TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
// The page transition's clock. It leaves (or reaches) the heart with zero speed, acceleration and every higher
// derivative; its other end is off screen.
export const glide = (k) => (k <= 0 ? 0 : Math.exp(0.85 * (1 - 1 / k)));
// A quick rise and a longer fall inside 0..1, for things set off by a click.
const tap = (x) => (x <= 0 || x >= 1 ? 0 : Math.exp(0.996 - 0.05 / x - 0.6 / (1 - x)));
const rand = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const rgb = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

// Draws the resting heart as two colorless layers, its light and its glyph, for the home page to tint with CSS.
// tools/bake-heart.mjs saves them.
export async function bakeHeart(size) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const gl = c.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false }), t = heartTextures(gl, heartPixels()), px = new Uint8Array(size * size * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, size, size); gl.bindVertexArray(gl.createVertexArray());
  program(gl, begin(gl, S.QUAD_VS, S.HEART_FS)).set({ ...t, res: [size, size], box: [size / 2, size / 2, size, size], turn: 0, n: 1, m: 1, turned: 0, many: 0, glyph: 1, lit: 0, beat: 0, solid: 0, clear: 0, rest: [0, 0, 0] });
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px);
  // On a black heart, what is left of the brightness is the glyph.
  const layer = (alpha) => {
    const out = document.createElement('canvas'); out.width = out.height = size;
    const g = out.getContext('2d'), img = g.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) img.data.set([255, 255, 255, alpha(((size - 1 - y) * size + x) * 4)], (y * size + x) * 4);
    g.putImageData(img, 0, 0);
    return out.toDataURL('image/webp', 0.92);
  };
  return { light: layer((i) => px[i + 3]), glyph: layer((i) => (px[i + 3] > 8 ? (px[i] / px[i + 3]) * 255 : 0)) };
}

export async function createScene({ calm }) {
  const $ = (id) => document.getElementById(id);
  const canvas = $('scene'), room = $('enter'), feed = $('feed'), pen = $('hearts');

  /* ---------- Saved colors ---------- */
  // pick: which palette each fire uses. custom: the visitor's own four colors for each.
  const look = { gradual: true, pick: { one: 'Lesbian', two: 'Lesbian', hearts: 'Violet' }, custom: { one: [...PALETTES.Lesbian.one], two: [...PALETTES.Lesbian.two], hearts: [...PALETTES.Violet.one] } };
  try {
    const old = JSON.parse(localStorage.getItem('homura-fire'));
    const ok = (p) => Array.isArray(p) && p.length === 4 && p.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c));
    look.gradual = old?.gradual !== false;
    for (const k in FIRES) {
      if (ok(old?.custom?.[k])) look.custom[k] = old.custom[k];
      if (Object.hasOwn(PALETTES, old?.pick?.[k]) || old?.pick?.[k] === 'Custom') look.pick[k] = old.pick[k];
    }
  } catch {}
  // The two flames a palette gives to one of the fires. First and second take one side; hearts take both.
  const flames = (k, name) => (name === 'Custom' ? [look.custom[k], look.custom[k]] : k === 'hearts' ? [PALETTES[name].one, PALETTES[name].two] : [PALETTES[name][k], PALETTES[name][k]]);
  const join = (one, two) => [...one, ...two.slice(0, 3).reverse()];
  // What is on screen follows the chosen colors over a moment, so no choice ever snaps.
  const colors = {};
  let goalColors, fromColors, turned = 1;
  // Stripes that change smoothly; a new choice waits for the last to finish. One set for the cursor, one for the hearts,
  // which wear a single color if their palette is plain.
  const stripes = () => ({ from: null, to: null, next: null, turned: 1 }), flag = stripes(), worn = stripes();
  const tint = () => {
    const [one] = flames('one', look.pick.one), [two] = flames('two', look.pick.two), hearts = flames('hearts', look.pick.hearts);
    // A heart at rest: its fire's outer color, a little paler. The home page reads it from storage as look.heart.
    const rest = hearts[0][1].match(/[0-9a-f]{2}/gi).map((h) => mix(parseInt(h, 16) / 255, 1, 0.18));
    const own = look.pick.hearts === 'Custom' ? look.custom.hearts : PALETTES[look.pick.hearts].flag ?? join(...hearts), plain = PALETTES[look.pick.hearts]?.plain;
    worn.next = plain ? [hearts[0][1]] : own; look.heart = worn.next;
    document.documentElement.style.setProperty('--heart', fill(look.heart, look.gradual));
    goalColors = { one: one.flatMap(rgb), two: two.flatMap(rgb), vio: hearts[0].flatMap(rgb), vio2: hearts[1].flatMap(rgb), rest, ink: [one, two, hearts[0]].flatMap((c) => rgb(c[2])), gradual: [+look.gradual] };
    flag.next = (look.pick.one === look.pick.two && PALETTES[look.pick.one]?.flag) || join(one, two);
    if (!fromColors) { for (const s of [flag, worn]) { s.from = s.to = s.next; s.next = null; } Object.assign(colors, goalColors); }
    fromColors = { ...colors }; turned = 0;
  };
  const turn = (dt) => {
    for (const s of [flag, worn]) {
      s.turned = Math.min(1, s.turned + dt / 0.6);
      if (s.turned === 1) { s.from = s.to; if (s.next) { if (s.next.join() !== s.to.join()) { s.to = s.next; s.turned = 0; } s.next = null; } }
    }
    if (turned === 1) return;
    turned = Math.min(1, turned + dt / 0.6); const k = step(turned);
    for (const c in goalColors) colors[c] = goalColors[c].map((x, i) => mix(fromColors[c][i], x, k));
  };
  const save = () => { tint(); try { localStorage.setItem('homura-fire', JSON.stringify(look)); } catch {} };
  tint();

  /* ---------- GL ---------- */
  let gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' });
  if (gl && !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) gl = null;
  const alive = () => !!gl && !gl.isContextLost();
  // Without WebGL the page keeps its hearts, says why there is no fire, and drops the controls that need one.
  const chill = (why) => {
    room.classList.toggle('nogl', !!why); $('cold').textContent = why ?? '';
    pen.inert = feed.hidden = $('dye').hidden = $('ask').hidden = !!why;
    if (why) { document.body.classList.remove('flame'); room.classList.remove('burning'); shut(); }
  };
  const NEVER = 'This browser can’t draw the fire: it needs WebGL 2.', LOST = 'The fire went out. If it doesn’t return, reload the page.';
  let pack, fence, past;
  let P, T, art, dial, flat, dots, dotBuf;
  const EMBERS = 420, dotData = new Float32Array(EMBERS * 5);
  let shapes; // the heart's pictures
  const start = () => {
    gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float');
    const pass = (fs, vs = S.SCREEN_VS) => () => begin(gl, vs, fs);
    return { bed: pass(S.BED), emit: pass(S.EMIT, S.QUAD_VS), advect: pass(S.ADVECT), sharpen: pass(S.SHARPEN), force: pass(S.FORCE), diverge: pass(S.DIVERGE), jacobi: pass(S.JACOBI), project: pass(S.PROJECT), glow: pass(S.GLOW), hand: pass(S.HAND), shrink: pass(S.SHRINK), grow: pass(S.GROW), probe: pass(S.PROBE), pack: pass(S.PACK), blend: pass(S.BLEND), unpack: pass(S.UNPACK), final: pass(S.FINAL), heart: pass(S.HEART_FS, S.QUAD_VS), burn: pass(S.BURN), clock: pass(S.CLOCK, S.QUAD_VS), ember: pass(S.EMBER_FS, S.EMBER_VS) };
  };
  const build = () => Object.fromEntries(Object.entries(start()).map(([k, make]) => [k, program(gl, make())]));
  // The first time there is something moving on the page, so it is all prepared in the background or in small pieces.
  async function gently() {
    const pause = (ms) => new Promise((done) => setTimeout(done, ms)), making = forge('heart'), made = {};
    const ext = gl.getExtension('KHR_parallel_shader_compile'), todo = start();
    for (const k in todo) {
      const begun = todo[k](); await pause(16);
      while (ext && !gl.isContextLost() && !gl.getProgramParameter(begun.p, ext.COMPLETION_STATUS_KHR)) await pause(8);
      made[k] = program(gl, begun); await pause(16);
    }
    shapes = await making; setup(made);
  }
  function setup(made = build()) {
    P = made; art = heartTextures(gl, shapes ??= heartPixels()); dial = clockFace(gl); flat = gl.createVertexArray(); dots = gl.createVertexArray(); T = null; fence = null; past = createPast(gl, P, (...a) => { gl.bindVertexArray(flat); gl.disable(gl.BLEND); run(...a); }, matchMedia('(pointer: coarse)').matches ? 10 : 16);
    pack = gl.createBuffer();
    gl.bindVertexArray(dots); dotBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf);
    gl.bufferData(gl.ARRAY_BUFFER, dotData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
  }
  function surfaces() {
    const old = T;
    // Phones get the same detail per inch: size by the short side, capped by the long one.
    const fit = (n) => { const k = Math.min(n / H, (n * 1.9) / W); return [Math.max(8, Math.round(W * k)), Math.max(8, Math.round(H * k))]; };
    const [vw, vh] = fit(Math.round(256 * Math.sqrt(quality))), [hw, hh] = fit(Math.round(800 * quality)), two = (w, h) => [surface(gl, w, h), surface(gl, w, h)];
    const half = (k) => [Math.max(4, hw >> k), Math.max(4, hh >> k)];
    T = { vel: two(vw, vh), p: two(vw, vh), div: surface(gl, vw, vh), heat: two(hw, hh), fwd: surface(gl, hw, hh), back: surface(gl, hw, hh), emit: two(...half(1)), glow: surface(gl, hw, hh), probe: surface(gl, S.PROBES, 1, gl.RGBA8), blur: [1, 2, 3, 4, 5, 6].map((k) => surface(gl, ...half(k))) };
    if (!old) return;
    // The fire carries on in its new size.
    for (const k of ['vel', 'heat', 'emit']) {
      const [from] = old[k], [to] = T[k];
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.fbo);
      gl.blitFramebuffer(0, 0, from.w, from.h, 0, 0, to.w, to.h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    }
    for (const x of Object.values(old).flat()) x.free();
  }

  /* ---------- World ---------- */
  let W = 1, H = 1, dpr = 1, quality = 1, time = 0, last = 0, raf = 0, running = false;
  let level = 0, levelV = 0, target = 0, asked = 0, goal = 0, rises = [], wind = 0, windV = 0;
  let freed = false, hearts = [], embers = [], blasts = [], blast = [0, 0, 0, 0.1], wells = [];
  // The size of the flames' patterns follows the fire's height slowly, and how far they have scrolled is added up frame by
  // frame. Working it out from the clock instead would make them jump whenever the fire leaps.
  let mood = START, scroll = 0, tear = 0;
  const mouse = { x: -999, y: -999, px: -999, py: -999, vx: 0, vy: 0, on: false, seen: 0, glow: 0 };
  const pageTime = () => performance.now() / 1000;
  let weak = false; // the browser draws the home page too slowly for a burning cursor there
  let place = 'home', still = 0; // which page the canvas is drawing for, and how long the home page has had no cursor
  let passing = null; // the change between pages: { dir, t, box, done }
  // Where a heart is drawn. Between pages the great heart glides from the home page's heart to its place here.
  const glideOf = (h) => { const k = passing && h.main ? 1 - passing.t : 0; return k ? [(passing.box.x - h.x) * k, (passing.box.y - h.y) * k] : [0, 0]; };
  function spotOf(h) {
    const bob = calm.matches || h.main ? 0 : Math.sin(time * 0.9 + h.seed * TAU) * h.size * 0.035 * (1 - step(h.steady));
    const [x, y] = glideOf(h);
    return [h.x + h.ox + x, h.y + h.oy + bob + y];
  }

  function resize() {
    W = room.clientWidth || innerWidth; H = room.clientHeight || innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2) * Math.max(quality, 0.6);
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    if (gl && (!T || resize.size !== [W, H, quality].join())) surfaces();
    resize.size = [W, H, quality].join();
  }

  // One big heart is tied to the middle. The rest float free and push each other apart (see repel); they start anywhere
  // at all and find their own places. Every size here goes by the room there is, so only the screen's shape matters.
  function layout() {
    const old = new Map(hearts.map((h) => [h.key, h])), big = 0.3 * Math.min(W, H);
    const gap = Math.sqrt((0.9 * W * H) / (SMALL * Math.sin(TAU / 6))), pip = gap * 0.46;
    const focused = hearts.find((h) => h.el === document.activeElement)?.key;
    pen.textContent = ''; hearts = [];
    for (let key = 0; key <= SMALL; key++) {
      const main = !key, x = W / 2, y = H / 2, el = document.createElement('button'), size = main ? big : pip;
      const h = { key, main, x, y, d: 0, size, el, seed: rand(key * 17 + 3), born: time, lit: false, fire: 0, ...loose(), extra: 0, kick: 0, tapped: -9, burn: 0, warm: 0, rate: 1, lost: 0, fuel: 0, fade: 0.6, touched: 0, led: 0, star: 0, steady: 0, loose: 1, lapse: 1, gustX: 0, gustY: 0, airX: 0, airY: 0, offX: 0, offY: 0, resting: 0 };
      const was = old.get(key);
      h.free = !main; h.atX = x; h.atY = y; h.dx = h.dy = 0; // free, its x and y move; its button was made at atX, atY
      if (was) {
        // After a resize a heart carries on from where it was: a free one from the same place on the new screen.
        for (const k of ['shared', 'born', 'lit', 'fire', 'extra', 'tapped', 'burn', 'warm', 'rate', 'lost', 'fuel', 'fade', 'touched', 'led', 'star', 'resting']) h[k] = was[k];
        inherit(h, was); h.swell = (1 + was.swell) * was.size / size - 1;
        if (main) { h.ox += was.x - x; h.oy += was.y - y; } else { h.x = (was.x / field.W) * W; h.y = (was.y / field.H) * H; h.offX = (was.offX / field.W) * W; h.offY = (was.offY / field.H) * H; }
      }
      el.type = 'button'; el.className = main ? 'heart great' : 'heart';
      el.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
      // Held still it takes off, moved it is dragged. Letting go after either isn't a click.
      el.addEventListener('pointerdown', (e) => { if (h.held) return; el.setPointerCapture(e.pointerId); grab(h, e, h.free ? h : { x: h.ox, y: h.oy }, e.clientX - h.x - h.ox, e.clientY - h.y - h.oy, h.size); takeOff(h, e.pointerId); });
      el.addEventListener('click', (e) => { if (calm.matches || !e.detail || !(h.dragged || h.used)) touch(h, e); });
      // A key held down does what a held pointer does, so it only counts as a click when it is let go without having done so.
      const isKey = (e) => e.key === 'Enter' || e.key === ' ';
      el.addEventListener('keydown', (e) => { if (!isKey(e)) return; e.preventDefault(); if (!e.repeat) { h.used = false; h.pressed = e.key; takeOff(h, e.key); } });
      el.addEventListener('keyup', (e) => { if (!isKey(e)) return; e.preventDefault(); const press = h.pressed === e.key && !h.used; h.pressed = null; letGo(e.key); if (press) touch(h, { detail: 0 }); });
      el.addEventListener('blur', () => { if (h.pressed) { letGo(h.pressed); h.pressed = null; } }); // the key will be let go elsewhere
      pen.append(el); hearts.push(h); label(h);
    }
    const fresh = !old.size;
    field = { W, H, gap, reach: Math.max(gap * 1.6, big * 0.5 + gap * 0.7), core: (big + pip) * 0.46, box: [0, W > 600 ? 0 : Math.min(112, H * 0.2), W, H], words: [...room.querySelectorAll('#ways a, nav button')].map((el) => { const r = el.getBoundingClientRect(); return body(r.x + r.width / 2, r.y + r.height / 2, r.width / 2 - 12, r.height / 2 - 10, pip * 0.5 + 62); }), pip };
    if (fresh) scatter(calm.matches, ...free());
    for (const h of hearts) h.d = Math.hypot(h.x - W / 2, h.y - H / 2);
    kin = [...hearts];
    // Tab order runs from the great heart outwards.
    hearts.sort((a, b) => a.d - b.d).forEach((h) => pen.append(h.el));
    if (focused !== undefined) (hearts.find((h) => h.key === focused) ?? hearts[0]).el.focus({ preventScroll: true });
  }

  let field = {}, kin = []; // the hearts in an order that never changes, for the recording
  // The hint at the top pushes hearts away while it shows.
  const toast = $('toast'), hint = { shown: 0, body: null };
  function heed(real) {
    const on = toast.classList.contains('on');
    if (on && hint.text !== toast.textContent) { hint.text = toast.textContent; hint.body = body(W / 2, toast.offsetTop + toast.offsetHeight / 2 - 24, toast.offsetWidth / 2 - 20, toast.offsetHeight / 2 + 4, field.pip * 0.5 + 78); } // set a little high, so hearts go below it
    hint.shown = clamp(hint.shown + (on ? real : -real) / 0.8);
    if (hint.body) hint.body.strength = step(hint.shown);
  }
  // Everything repel() and scatter() need to know.
  const free = () => [hearts.filter((h) => h.free), hearts.find((h) => h.main), field.reach, field.core, field.gap, field.pip, field.box, hint.shown ? [...field.words, hint.body] : field.words];

  function ignite(h) {
    h.lit = true; h.tapped = time; h.warm = 0; h.fade = 0.6; h.fuel = mix(10, 20, Math.random());
    label(h);
    burst(h.x, h.y, h.size, 2, h.main ? 40 : 9);
  }
  const label = (h) => h.el.setAttribute('aria-label', `${h.main ? 'The great heart' : 'A heart'}${h.lit ? ', burning' : ''}`);
  function touch(h, e) {
    if (h.main && frozen.on) { frozen.on = false; return; }
    h.tapped = time;
    if (!calm.matches) draw(h, e.detail ? h.x - e.clientX : 0, e.detail ? h.y - e.clientY : 0, h.size);
    attract(h);
    erupt(h.x + h.ox, h.y + h.oy, 2, h.main ? 1 : 0.55);
  }
  // Wherever the click, on a heart, the fire or the dark between, the hearts fall towards it.
  const attract = (to) => { if (!calm.matches) wells.push({ to, t: 0, now: 0 }); };
  // Stopped time. Held, the great heart sends out the ring, and time stands still for everything the ring has passed; a click
  // on it calls the ring back. `rate` is how fast time runs for a heart, `pace` for the fire.
  const frozen = { on: false, back: false, flow: 0, fresh: 0, speed: 0, k: 0, size: 0, pace: 1 };
  function freeze(real) {
    const great = hearts[0]; frozen.k = clamp(frozen.k + (frozen.on ? real : -real) / 1.7);
    const t = glide(frozen.k), from = great.size * 1.1; frozen.t = t; frozen.size = frozen.k ? from * ((Math.hypot(W, H) * 3.2) / from) ** t : 0; frozen.pace = 1 - step((t - 0.2) / 0.55);
    for (const h of hearts) { h.rate = h.main || !frozen.k ? 1 : 1 - step((frozen.size * 0.42 - Math.hypot(h.x - great.x - great.ox, h.y - great.y - great.oy)) / (h.size * 1.2) + 0.5); h.lost += real * (1 - h.rate); }
  }
  // Held again while time stands still, the great heart turns it back.
  const KEPT = ['x', 'y', 'vx', 'vy', 'turn', 'turnV', 'swell', 'swellV', 'warm', 'burn', 'fuel', 'fade', 'tapped', 'resting', 'airX', 'airY'], SPARK = ['x', 'y', 'vx', 'vy', 'age', 'dur', 'size', 'seed', 'kind'];
  const table = (list, keys) => { const out = new Float32Array(list.length * keys.length); list.forEach((x, i) => keys.forEach((k, j) => (out[i * keys.length + j] = x[k]))); return out; };
  const shares = (list, keys) => { const t = table(list, keys); for (let i = 0; i < t.length; i += keys.length) { t[i] /= W; t[i + 1] /= H; } return t; }; // x and y come first in both
  const copy = (list) => list.map((x) => ({ ...x }));
  const moment = () => ({ world: [level, levelV, goal, target, asked, mood, scroll, tear, wind, windV, hole.x / W, hole.y / H, hole.k, hole.now], out: hole.out, hearts: shares(kin, KEPT), lit: kin.map((h) => h.lit), embers: shares(embers, SPARK), rises: copy(rises), blasts: copy(blasts), wells: copy(wells.filter((w) => !w.chase)), blast: Object.assign([...blast], { power: blast.power, at: blast.at }) });
  function rewind(real) {
    if (!frozen.back && !frozen.flow) return;
    if (past.start > time) { frozen.back = false; frozen.flow = 0; return; }
    const n = KEPT.length, begin = !frozen.flow;
    frozen.flow = clamp(frozen.flow + (frozen.back ? real : -real) / 0.5); if (!frozen.flow) return;
    if (begin) {
      // Hearts moved by hand meanwhile glide back to where they were, and what was set going meanwhile never happens.
      const [a] = past.at(time); kin.forEach((h, i) => { h.pushes = []; h.offX = h.x - a.hearts[i * n] * W; h.offY = h.y - a.hearts[i * n + 1] * H; });
      gl.bindVertexArray(flat); gl.disable(gl.BLEND); run(P.blend, T.back, { a: T.heat[0], b: T.heat[0], k: 0 }); frozen.fresh = 0; frozen.speed = 1.4;
    }
    // It goes back faster and faster, as the recording gets rougher.
    frozen.speed *= Math.exp(clamp(Math.log(past.pace(time) / frozen.speed), -2 * real, 1.2 * real));
    const by = Math.min(time - past.start, frozen.speed * real * step(frozen.flow)), fade = Math.exp(-real * 6); time -= by; frozen.fresh = Math.min(1, frozen.fresh + real / 0.4);
    const [a, b, k, apart] = past.at(time);
    [level, levelV, goal, target, asked, mood, scroll, tear, wind, windV, hole.x, hole.y, hole.k, hole.now] = a.world.map((x, i) => mix(x, b.world[i], k));
    ({ rises, blasts, wells, blast } = { rises: copy(a.rises), blasts: copy(a.blasts), wells: copy(a.wells), blast: Object.assign([...a.blast], { power: a.blast.power, at: a.blast.at }) });
    hole.out = a.out;
    // Places are recorded as shares of the window, which may have another size by now.
    hole.x *= W; hole.y *= H; wells = wells.map((w) => (w.to.el ? { ...w, to: kin[w.to.key] } : w));
    kin.forEach((h, i) => {
      if (h.main) return;
      KEPT.forEach((key, j) => { const x = a.hearts[i * n + j]; let y = b.hearts[i * n + j]; if (key === 'turn') y -= TAU * Math.round((y - x) / TAU); h[key] = mix(x, y, k); });
      h.offX *= fade; h.offY *= fade; h.x = h.x * W + h.offX; h.y = h.y * H + h.offY; h.lost += Math.min(by, 1.4 * real);
      if (h.lit !== a.lit[i]) { h.lit = a.lit[i]; label(h); }
    });
    embers = Array.from({ length: apart > 0.5 ? 0 : a.embers.length / SPARK.length }, (_, i) => Object.fromEntries(SPARK.map((key, j) => [key, a.embers[i * SPARK.length + j]])));
    for (const p of embers) { p.x *= W; p.y *= H; }
    feel.stale = true; // what the GPU was asked before this moment no longer holds
    past.show(time, T, T.back, step(frozen.fresh), W / H, holeAt(), apart ? [((b.world[10] - a.world[10]) * W) / H / apart, (a.world[11] - b.world[11]) / apart] : [0, 0]);
  }
  // The black hole. It opens where empty space is held, follows the pointer, and bursts when let go. Seen from here nothing
  // ever quite falls in: time runs slower and slower for a heart near its edge (`lapse`), so it sinks towards the edge without
  // reaching it, while its light reddens and goes out. Whatever is that close moves along with the hole.
  const hole = { on: false, wait: 0, k: 0, now: 0, x: 0, y: 0, vx: 0, vy: 0, toX: 0, toY: 0, out: null }; // out: where and when it last let go (as shares of the window), and how far open it was
  const openHole = (e) => { hole.burst = false; if (!calm.matches && !frozen.on && !hole.on) Object.assign(hole, { on: true, id: e.pointerId, wait: 0.3, toX: e.clientX, toY: e.clientY }, hole.k ? {} : { x: e.clientX, y: e.clientY }); };
  function shutHole() {
    const was = hole.on && hole.now > 0.02; hole.on = false; if (!was) return false;
    hole.out = { x: hole.x / W, y: hole.y / H, at: time, now: hole.now };
    // Everything it had drawn in is flung out again.
    for (const h of hearts) if (h.free) { const x = h.x - hole.x, y = h.y - hole.y, d = Math.hypot(x, y) || 1, f = (hole.now * 2.6 * field.reach) / (0.35 + d / field.reach) / d; shove(h, x * f, y * f, (Math.random() - 0.5) * 9 * hole.now); }
    erupt(hole.x, hole.y, 2, 0.3 + 0.5 * hole.now); blasts.push({ x: hole.x, y: hole.y, kind: 0, size: 0.8 * hole.now * unit(), t: -0.08 }, { x: hole.x, y: hole.y, kind: 1, size: 0.6 * hole.now * unit(), t: -0.16 });
    return true;
  }
  function gape(dt) {
    for (const h of hearts) h.loose = h.lapse = 1; hole.vx = hole.vy = 0;
    if (hole.on && hole.wait > 0) { hole.wait -= dt; return; }
    hole.k = clamp(hole.k + (hole.on ? dt / 1.1 : -dt / 0.35)); hole.now = step(hole.k); if (!hole.k) return;
    const follow = hole.on ? 1 - Math.exp(-dt * 9) : 0, dx = (hole.toX - hole.x) * follow, dy = (hole.toY - hole.y) * follow; hole.x += dx; hole.y += dy; if (dt) { hole.vx = dx / dt; hole.vy = dy / dt; }
    const reach = Math.hypot(W, H) * 0.3, size = holeSize() * hole.now + 1e-3;
    for (const h of hearts) {
      if (h.free) { const d = Math.hypot(hole.x - dx - h.x, hole.y - dy - h.y); h.lapse = Math.max(0, 1 - size / d); h.x += dx * (1 - h.lapse); h.y += dy * (1 - h.lapse); h.lost += dt * (1 - h.lapse); }
      const x = hole.x - h.x - h.ox, y = hole.y - h.y - h.oy, d = Math.hypot(x, y) || 1, near = hole.now * (h.free ? 1 : 0.12), grip = Math.exp(-((d / (3.5 * size)) ** 2));
      h.loose = 1 - hole.now * grip;
      const pull = near * (2.6 * reach * (d / reach) / (0.12 + (d / reach) ** 2) ** 0.75 + 7 * reach * grip), round = near * 3 * reach * Math.exp(-0.5 * (d / reach) ** 2) * (1 - grip); // too close to circle, it plunges
      h.ax += (x / d) * pull - (y / d) * round; h.ay += (y / d) * pull + (x / d) * round;
    }
  }
  const unit = () => Math.sqrt(W * H) / 1140, holeSize = () => 74 * unit();
  // Flight: a heart that is held leads laps around the middle and the rest chase it. The great heart, tied to
  // the middle, stops time instead.
  let flight = null;
  // A pointer or key is let go, or everything is (no id): whatever it was holding ends.
  function letGo(id) {
    const its = (x) => id === undefined || x === id;
    for (const h of hearts) if (h.held && its(h.from.id)) release(h);
    if (flight && its(flight.id)) land();
    if (frozen.back && its(frozen.by)) frozen.back = false;
    if (hole.on && its(hole.id)) hole.burst = shutHole();
  }
  const takeOff = (heart, id) => { if (!calm.matches && !flight) flight = { heart, id, wait: 0.35, t: 0 }; };
  function land() {
    if (flight?.lead) { flight.lead.drag = null; flight.well.on = false; }
    flight = null;
  }
  function soar(dt) {
    for (const w of wells) if (w.chase) { const c = w.chase; c.t = clamp(c.t + (c.on ? dt : -dt) / 0.8); c.now = step(c.t); }
    if (!flight || (flight.wait -= dt) > 0) return;
    flight.heart.used = true;
    if (flight.heart.main) { if (frozen.on) { frozen.back = true; frozen.by = flight.id; } else frozen.on = true; flight = null; return; }
    if (frozen.on) return;
    const middle = { x: W / 2, y: H * 0.46 }, wide = W * 0.35, high = H * 0.3;
    if (!flight.lead) {
      const h = flight.heart;
      h.grip = null; Object.assign(flight, { lead: h, from: { x: h.x, y: h.y }, turn: Math.atan2((h.y - middle.y) / high, (h.x - middle.x) / wide), way: Math.random() < 0.5 ? 1 : -1, well: { on: true, t: 0, now: 0 } });
      wells.push({ to: h, t: 0, now: 0, chase: flight.well });
    }
    flight.t += dt; flight.turn += dt * 1.25 * flight.way * step(flight.t / 1.2);
    // Laps that swing wide and narrow, never quite the same twice.
    const far = 0.88 + 0.16 * Math.sin(flight.t * 1.7), k = step(flight.t / 1.6);
    flight.lead.drag = { x: mix(flight.from.x, middle.x + Math.cos(flight.turn) * wide * far, k), y: mix(flight.from.y, middle.y + Math.sin(flight.turn) * high * far, k) };
  }
  // A click on the fire or on a heart: a ball of flame bursts from it.
  // kind is whose flame it is: 0 and 1 are the two fires, 2 the hearts.
  function erupt(x, y, kind, part = 1) {
    const size = part * unit();
    boom(x, y, 46 * part, 0.55 * part);
    blasts.push({ x, y, kind, size, t: 0 });
    burst(x, y, 150 * size, kind, Math.round(80 * part));
  }
  // Only a click on the fire feeds it: the whole of it leaps up, then settles higher than before.
  function stoke(x, y) {
    attract({ x, y, ox: 0, oy: 0 });
    erupt(x, y, Math.random() < 0.5 ? 0 : 1);
    target = Math.min(TOP, target + 0.075);
    rises.push({ by: 0.17, t: 0 }, { by: -0.17, t: -0.45 });
  }
  const boom = (x, y, power, radius) => { blast = [x / H, 1 - y / H, 0, radius]; blast.power = power; blast.at = time; };
  function burst(x, y, size, kind, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = mix(60, 340, Math.random() ** 2); ember(x + Math.cos(a) * size * 0.4, y + Math.sin(a) * size * 0.35, kind, Math.cos(a) * v, Math.sin(a) * v - 90); }
  }
  function ember(x, y, kind, vx = 0, vy = -100) {
    if (embers.length < EMBERS) embers.push({ x, y, kind, vx, vy, age: 0, dur: mix(0.8, 2.8, Math.random()), size: mix(1.3, 3.6, Math.random() ** 2), seed: Math.random() * 99 });
  }
  // One smooth swell of light per beat, 72 a minute. It never changes a heart's size.
  const pulseAt = (t) => (calm.matches ? 0.3 : 0.5 - 0.5 * Math.cos((t / PERIOD) * TAU));

  // dt is the simulation's time, held to small steps; real is the time that passed for the visitor.
  function update(tick, real = tick) {
    if (hearts.length) { freeze(real); if (alive()) rewind(real); }
    const dt = tick * frozen.pace; time += dt; turn(real);
    // The fire grows towards a goal that itself moves smoothly.
    // Left alone it slowly sinks back to where it began.
    const sink = Math.max(0, target - START) * (1 - Math.exp(-dt / 14)); target -= sink; asked -= sink; goal -= sink;
    if (target !== asked) { rises.push({ by: target - asked, t: 0 }); asked = target; }
    for (const g of rises) { goal += g.by * (step((g.t + dt) / 0.4) - step(g.t / 0.4)); g.t += dt; }
    rises = rises.filter((g) => g.t < 0.4);
    levelV += ((goal - level) * 30 - levelV * 9) * dt; level = Math.max(0, level + levelV * dt);
    const ease = 1 - Math.exp(-tick * 20);
    mouse.vx = mix(mouse.vx, (mouse.x - mouse.px) / tick, ease); mouse.vy = mix(mouse.vy, (mouse.y - mouse.py) / tick, ease);
    mouse.px = mouse.x; mouse.py = mouse.y;
    windV += ((clamp(mouse.vx / 900, -2.2, 2.2) - wind) * 26 - windV * 6) * dt; wind += windV * dt;
    mouse.seen = clamp(mouse.seen + (mouse.on ? real : -real) / 0.35); mouse.glow = step(mouse.seen);
    mood += (Math.max(target, START) - mood) * (1 - Math.exp(-dt * 0.8));
    scroll += dt * mix(0.55, 0.95, mood) * mix(1.7, 1, mood); tear += dt * mix(0.35, 0.8, mood) * mix(15, 6.5, mood);
    blast[2] = blast.power ? 0.55 * blast.power * tap((time - blast.at) / 0.35) : 0;
    for (const b of blasts) b.t += dt; blasts = blasts.filter((b) => b.t < BLAST);
    document.body.classList.toggle('flame', alive() && mouse.glow > 0.5);
    if (place === 'home') return;
    const great = hearts[0];
    if (!passing && great && Math.hypot(great.x - mouse.x, great.y - mouse.y) > great.size * 0.6) freed = true;
    heed(real); repel(...free());
    soar(tick); gape(dt);
    for (const w of wells) { w.t += dt; w.now = w.chase ? w.chase.now : tap(w.t / 0.7); }
    wells = wells.filter((w) => (w.chase ? w.chase.now > 0 || w.chase.on : w.t < 0.7)); fall(hearts, wells, Math.hypot(W, H) * 0.42);
    // The air the fire sets moving carries the hearts along. A click's own blast is left out, or it would undo its pull.
    const calmAir = calm.matches || performance.now() - feel.last > 500 ? 0 : 1 - Math.min(1, wells.reduce((s, w) => s + w.now, 0)), follow = 1 - Math.exp(-dt * 7);
    for (const h of hearts) {
      h.airX += (h.gustX * calmAir - h.airX) * follow; h.airY += (h.gustY * calmAir - h.airY) * follow;
      h.ax += h.airX * WIND; h.ay += h.airY * WIND;
    }
    // Beside a cursor that moves slowly a small heart holds still, so that the cursor can land on it.
    const calmly = mouse.on && !frozen.k && !hole.now && !flight?.lead ? 1 - step((Math.hypot(mouse.vx, mouse.vy) - 250) / 900) : 0;
    if (calmly) for (const h of hearts) if (h.free) {
      const still = calmly * step((1.1 - Math.hypot(h.x - mouse.x, h.y - mouse.y) / h.size) / 0.6);
      h.ax = mix(h.ax, -h.vx * 28, still); h.ay = mix(h.ay, -h.vy * 28, still);
    }
    for (const h of hearts) {
      const age = time - h.born;
      h.pop = h.main && (h.shared || frozen.k) ? 1 : step((age - 0.35 - h.d / 1100) / 0.8);
      // The small ones burn out by themselves, and need a moment before they can catch again.
      const byHand = mouse.on && hole.now < 0.5 && Math.hypot(h.x + h.ox - mouse.x, h.y + h.oy - mouse.y) < h.size * (h.main ? 0.4 : 0.5);
      if (h.free) {
        h.fuel = byHand && h.lit ? Math.max(h.fuel, 3) : h.fuel - tick * h.rate * h.lapse;
        if (h.lit && h.fuel < 0) { h.lit = false; h.fade = 2.5; label(h); }
      }
      // A heart catches when real flames, or the cursor's own, stay on it; it cools if they leave.
      // It takes a quarter second; feel() adds the flames' share. One put out can catch again once the fire is low and it has cooled.
      if (!h.lit) {
        if (byHand) h.warm += 4 * real * h.rate;
        else if (h.touched <= HOT || performance.now() - feel.last > 500) h.warm = Math.max(0, h.warm - 2 * real);
        // Entering leaves the cursor on the great heart; that alone shouldn't light it.
        if (h.resting || (h.free && h.burn > 0) || passing?.dir < 0 || (h.main && !freed && level <= 0.3)) h.warm = 0;
        if (h.warm > 1) ignite(h);
      }
      h.burn = clamp(h.burn + (h.lit ? tick : -tick) * h.rate * h.lapse / (h.lit ? 0.6 : h.fade)); 
      // The heart that leads the flight stands out: larger, white-hot, burning and shedding sparks, on top of the
      // rest, which dim.
      h.led = clamp(h.led + (flight?.lead === h ? real : -real) / 0.6); h.star = step(h.led); h.fire = 1 - (1 - step(h.burn)) * (1 - h.star);
      if (h.star && Math.random() < dt * 45 * h.star) ember(h.x + (Math.random() - 0.5) * h.size * 0.7, h.y + (Math.random() - 0.5) * h.size * 0.7, 2, h.vx * 0.15 + (Math.random() - 0.5) * 90, h.vy * 0.15 + (Math.random() - 0.5) * 90);
      // Held while the pages change, it stays at the pointer although its own place glides.
      if (h.main && h.grip) { const [x, y] = glideOf(h); h.grip.at ??= [h.grip.dx + x, h.grip.dy + y]; h.grip.dx = h.grip.at[0] - x; h.grip.dy = h.grip.at[1] - y; }
      settle(h, tick * (h.drag ? 1 : h.rate * h.lapse), Math.max(0.004, real)); h.steady = clamp(h.steady + (h.drag ? real : -real) / 0.3); // time stopped or not, a heart can be moved by hand
      // Its button goes where it goes.
      if (Math.hypot(h.x + h.ox - h.atX - h.dx, h.y + h.oy - h.atY - h.dy) > 0.4) { h.dx = h.x + h.ox - h.atX; h.dy = h.y + h.oy - h.atY; h.el.style.translate = `${h.dx.toFixed(1)}px ${h.dy.toFixed(1)}px`; }
      if (h.main) { const pose = `translate(-50%, -50%) rotate(${h.turn.toFixed(3)}rad) scale(${(1 + h.swell).toFixed(3)})`; if (pose !== h.pose) h.el.style.transform = h.pose = pose; } // its outline turns too
      h.kick = 1.5 * tap((time - h.tapped) / 0.8);
      h.beat = pulseAt(pageTime() - h.lost - h.d / 2600) + h.extra * (1 - step(age / 0.6)) + 1.3 * h.star;
      h.pulse = Math.max(0, h.pop) * (1 + h.swell) * (1 + 0.6 * h.star);
      if (h.lit && Math.random() < dt * (h.main ? 6 : 0.6)) ember(h.x + (Math.random() - 0.5) * h.size * 0.5, h.y - h.size * 0.5, 2, (Math.random() - 0.5) * 50);
    }
    if (level > 0.03 && Math.random() < dt * (10 + level * 60)) ember(Math.random() * W, H * (1 - level * Math.random() * 0.8), Math.random() < 0.5 ? 0 : 1, (Math.random() - 0.5) * 60, -mix(60, 200, Math.random()) - level * 160);
    for (const p of embers) {
      p.age += dt; const swirl = Math.sin(p.y * 0.021 + p.seed) + Math.sin(p.y * 0.009 - time * 1.7 + p.seed * 2);
      p.vx += (swirl * 130 + wind * 90 - p.vx * 1.3) * dt; p.vy += (-150 - p.vy) * 0.8 * dt;
      let lapse = 1; // near the hole a spark slows down like everything else
      if (hole.now) {
        const x = hole.x - p.x, y = hole.y - p.y, size = holeSize() * hole.now + 1e-3, d = Math.hypot(x, y) + 1, pull = (hole.now * 2400 * unit() * size) / (d + size);
        p.vx += ((x - y * 0.7) / d) * pull * dt; p.vy += ((y + x * 0.7) / d) * pull * dt; lapse = Math.max(0, 1 - size / d);
      }
      p.x += mix(hole.vx, p.vx, lapse) * dt; p.y += mix(hole.vy, p.vy, lapse) * dt;
    }
    embers = embers.filter((p) => p.age < p.dur);
    const zone = Math.round(clamp(level * 0.95, 0.12, 0.9) * 100);
    if (zone !== update.zone) feed.style.height = (update.zone = zone) + '%';
  }

  /* ---------- Simulating and drawing ---------- */
  const into = (t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null); gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height); };
  const run = (prog, t, values) => { into(t); prog.set(values); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const quad = (prog, values) => { prog.set(values); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  const cursorSize = () => clamp(Math.min(W, H) * 0.068, 46, 62) * mouse.glow;

  // Too small to see, it counts as closed: the shaders divide by its size.
  const holeAt = () => hole.now < 0.002 ? [0, 0, 0, 0] : [hole.x / H, 1 - hole.y / H, (holeSize() * hole.now) / H, hole.now];
  function simulate(dt, time) {
    const res = [W, H], aspect = W / H, L = clamp(level), hand = cursorSize(), bent = holeAt(), haul = [hole.vx / H, -hole.vy / H];
    const { out } = hole, swell = out ? [out.x * aspect, 1 - out.y, 6 * out.now * tap((time - out.at) / 0.7), (2.5 * holeSize()) / H] : [0, 0, 0, 1];
    gl.bindVertexArray(flat); gl.disable(gl.BLEND);
    // Where the heat comes from.
    T.emit.reverse(); run(P.bed, T.emit[0], { mood, time, aspect, gradual: colors.gradual[0], level: L, power: clamp(level / 0.06) });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    // Lit hearts burn across their whole width, and nothing holds the flames in.
    for (const h of hearts) if (h.fire > 0.01) {
      const s = h.size * h.pulse * S.HEART_ROOM, [x, y] = spotOf(h);
      quad(P.emit, { aura: art.aura, whole: 1, time, seed: h.seed, fine: h.main ? 6 : 4, res, box: [x, y, s, s], turn: h.turn, heat: [0, 0, h.fire * h.lapse * ((h.main ? 0.95 : 1.9) + h.kick * 0.5), 0] });
    }
    if (hand > 3) quad(P.emit, { aura: art.aura, whole: 0, time, fine: 3.1, seed: 0.37, res, box: [mouse.x, mouse.y - hand * 0.5, hand * 1.05, hand * 0.7], turn: 0, heat: [0, 0, 0, 2.2 * (1 - hole.now)] });
    for (const b of blasts) { const s = (170 + b.t * 1050) * b.size, k = [2.6, 2.6, 2.4][b.kind] * tap(b.t / BLAST); quad(P.emit, { aura: art.aura, whole: 0, time, fine: 3.1, seed: b.x / W, res, box: [b.x, b.y, s, s], turn: 0, heat: [0, 1, 2, 3].map((c) => (c === b.kind ? k : 0)) }); }
    gl.disable(gl.BLEND);

    const { vel, p, heat } = T;
    run(P.advect, vel[1], { hole: bent, haul, vel: vel[0], src: vel[0], dt, aspect }); vel.reverse();
    run(P.force, vel[1], { mood, hole: holeAt(), vel: vel[0], heat: heat[0], dt, aspect, time, wind, level: L, px: vel[0].px, blast, hand: [mouse.x / H, 1 - mouse.y / H, clamp(mouse.vx / H, -2.5, 2.5) * mouse.glow, clamp(-mouse.vy / H, -2.5, 2.5) * mouse.glow] }); vel.reverse();
    run(P.diverge, T.div, { swell, hole: bent, aspect, vel: vel[0], heat: heat[0], px: vel[0].px });
    for (let i = 0; i < 22; i++) { run(P.jacobi, p[1], { p: p[0], div: T.div, px: vel[0].px }); p.reverse(); }
    run(P.project, vel[1], { p: p[0], vel: vel[0], px: vel[0].px }); vel.reverse();

    run(P.advect, T.fwd, { hole: bent, haul, vel: vel[0], src: heat[0], dt, aspect });
    run(P.advect, T.back, { hole: bent, haul, vel: vel[0], src: T.fwd, dt: -dt, aspect });
    const burn = 0.6 * (L * L + 0.0009) ** -0.4;
    run(P.sharpen, heat[1], { swell, mood, hole: bent, haul, flow: tear, vel: vel[0], src: heat[0], fwd: T.fwd, back: T.back, emit: T.emit[0], was: T.emit[1], cool: [burn, burn, 4.2, 4.6], dt, aspect, level: L, time, px: heat[0].px, keep: place === 'home' ? [0, 0, 0, 1] : [1, 1, 1, 1] }); heat.reverse();
  }

  // Ask the GPU how hot each heart is, and collect the answer a few frames later so nothing waits.
  const HOT = 0.15, spots = new Float32Array(S.PROBES * 4), felt = new Uint8Array(S.PROBES * 4);
  feel.last = feel.when = 0;
  function feel() {
    if (fence) {
      if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) return;
      gl.deleteSync(fence); fence = null;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, felt); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      if (feel.stale) return;
      // Each reading vouches only for the time since the last one, and never for long, so one alone can't light a heart.
      const since = Math.min(0.15, (performance.now() - feel.last) / 1000); feel.last = performance.now();
      feel.asked.forEach((h, i) => {
        h.touched = felt[i * 4] / 255;
        if (felt[i * 4 + 3] / 255 > HOT) h.fuel = Math.max(h.fuel, 3); // the great fire keeps it burning
        h.gustX = (felt[i * 4 + 1] / 255 - 0.5) * 6 * H; h.gustY = -(felt[i * 4 + 2] / 255 - 0.5) * 6 * H;
        if (h.touched > HOT) h.warm += 4 * since * h.rate;
        if (h.resting && feel.when > h.resting && h.touched < 0.1 && level < START + 0.03) h.resting = 0;
      });
      return;
    }
    if (frozen.flow) return; // no use asking about a moment that is already passing
    feel.asked = hearts.slice(0, S.PROBES); feel.when = time; feel.stale = false;
    feel.asked.forEach((h, i) => spots.set([(h.x + h.ox) / W, 1 - (h.y + h.oy + (h.main ? h.size * 0.22 : 0)) / H, (h.size * 0.6) / W, (h.size * 0.6) / H], i * 4));
    gl.bindVertexArray(flat); gl.disable(gl.BLEND);
    run(P.probe, T.probe, { heat: T.heat[0], vel: T.vel[0], spot: spots, count: [1, 1, 1, 1] });
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack); gl.bufferData(gl.PIXEL_PACK_BUFFER, S.PROBES * 4, gl.STREAM_READ);
    gl.readPixels(0, 0, S.PROBES, 1, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  }

  // Is the great fire burning at this point? Only asked on a click, so it can wait for the answer.
  function burningAt(x, y) {
    if (!alive()) return false;
    const spot = new Float32Array(S.PROBES * 4), px = new Uint8Array(4); spot.set([x / W, 1 - y / H, 14 / W, 14 / H]);
    gl.bindVertexArray(flat); gl.disable(gl.BLEND);
    run(P.probe, T.probe, { heat: T.heat[0], vel: T.vel[0], spot, count: [1, 1, 0, 0] });
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px[0] > 25;
  }

  function render() {
    const res = [W, H], aspect = W / H, blur = T.blur;
    gl.bindVertexArray(flat); gl.disable(gl.BLEND);
    if (place === 'home') { into(null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); return drawCursor(res, aspect); }
    run(P.glow, T.glow, { hole: holeAt(), mood, flow: scroll, heat: T.heat[0], vel: T.vel[0], level: clamp(level), ...colors, gradual: colors.gradual[0], aspect, time });
    blur.forEach((b, i) => { const src = i ? blur[i - 1] : T.glow; run(P.shrink, b, { src, px: [src.px[0] * 1.5, src.px[1] * 1.5] }); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = blur.length - 1; i > 0; i--) run(P.grow, blur[i - 1], { src: blur[i], px: blur[i].px });
    gl.disable(gl.BLEND);
    const [gx, gy] = spotOf(hearts[0]), ringing = { edge: art.edge, turn: hearts[0].turn, res }, bent = holeAt(), size = holeSize() * hole.now;
    run(P.final, null, { glow: T.glow, bloom: blur[0], time, aspect, hole: bent });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const room = S.HEART_ROOM, base = { ...art, res, solid: 0, vio: colors.vio, rest: colors.rest, gradual: colors.gradual[0], ...striped(worn), many: mix(+(worn.from.length > 1), +(worn.to.length > 1), step(worn.turned)), clear: 0.12 * (passing ? passing.t : 1), hole: bent };
    // Hearts are light, not objects: the fire behind shows through them.
    const lead = Math.max(...hearts.map((h) => h.star));
    const heart = (h) => {
      const s = h.size * h.pulse * room, [x, y] = spotOf(h);
      // The hole can show a heart far from where it is, or on both of its sides: draw as much of the screen as that takes.
      const far = Math.hypot(x - hole.x, y - hole.y), wide = far < s / 2 + 7 * size ? Math.max(far, s / 2) : s / 2;
      quad(P.heart, { ...base, grow: size ? ((wide * 1.42 + 2.7 * size) * 2) / s - 1 : 1.4 * h.star, star: h.star, dim: h.main ? 0 : 0.5 * lead * (1 - h.star), box: [x, y, s, s], turn: h.turn, glyph: h.main ? 1 : 0, lit: h.fire, beat: clamp(h.beat + h.kick, 0, 2.5) });
    };
    for (const h of [...hearts].sort((a, b) => a.star - b.star)) if (h.pulse > 0.02 && !h.main) heart(h);
    embers.forEach((p, i) => { const a = p.age / p.dur; dotData.set([p.x, p.y, p.size, step(a * 5) * step((1 - a) * 1.5) * (0.65 + 0.35 * Math.sin(p.age * 23 + p.seed)), p.kind], i * 5); });
    if (embers.length) {
      gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(dots); gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dotData, 0, embers.length * 5);
      P.ember.set({ res, dpr, hole: bent, ink: colors.ink }); gl.drawArrays(gl.POINTS, 0, embers.length);
      gl.bindVertexArray(flat); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    if (frozen.k > 0) { const r = hearts[0].size * 1.9; P.clock.set({ ...ringing, at: [gx, H - gy], ring: [frozen.size, frozen.t, pageTime() % 600], on: step(frozen.k) }); quad(P.clock, { face: dial, box: [gx, gy, r, r], time, back: step(frozen.flow), rest: colors.rest }); }
    if (frozen.k > 0 && frozen.k < 1 && !calm.matches) {
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); // the ring alone, over everything
      P.burn.set({ ...ringing, t: frozen.t, time: pageTime() % 600, at: [gx, H - gy], from: hearts[0].size * 1.1, to: Math.hypot(W, H) * 3.2 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    if (passing) {
      // Between pages, the scene is cut to the burning hole and the great heart stays on top of both.
      const g = passing.box;
      gl.blendFuncSeparate(gl.ONE, gl.SRC_ALPHA, gl.ZERO, gl.SRC_ALPHA);
      P.burn.set({ ...ringing, t: passing.t, time, at: [gx, H - gy], from: g.size * 1.1, to: Math.hypot(W, H) * 3.2 });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    if (hearts[0]?.main) heart(hearts[0]);
    drawCursor(res, aspect);
  }
  const seven = (c) => [...c, ...Array(7 - c.length).fill('#000000')].flatMap(rgb);
  const striped = (s) => ({ dye: seven(s.from), n: s.from.length, next: seven(s.to), m: s.to.length, turned: step(s.turned) });
  // The burning cursor is on top of everything, on both pages and between them.
  function drawCursor(res, aspect) {
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    P.hand.set({ hole: holeAt(), heat: T.heat[0], one: colors.one, two: colors.two, hand: [mouse.x / W, 1 - mouse.y / H], aspect, time }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const s = cursorSize() * S.HEART_ROOM;
    if (s < 1) return;
    quad(P.heart, { ...art, res, box: [mouse.x, mouse.y, s, s], solid: 1, gradual: colors.gradual[0], turn: clamp(mouse.vx * 0.0003, -0.5, 0.5), ...striped(flag), hole: [0, 0, 0, 0], grow: 0, fade: step(mouse.seen * 1.5) * (1 - hole.now * (1 - step(frozen.k))), glyph: 0, lit: 0, beat: 0 });
  }

  let slow = 0, lag = 0, fresh = 5, strikes = 0; // seconds spent drawing slowly; frames to ignore after a change
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const gap = (now - last) / 1000; last = now;
    const dt = clamp(gap, 0.002, 1 / 30) * (calm.matches ? 0.35 : 1);
    const real = clamp(gap, 0, 0.25); // a first frame can be stamped earlier than its request
    if (fresh > 0) fresh--;
    else {
      // One long frame is a hiccup, so each counts for at most a third of a second.
      const count = (sum, limit) => (gap > limit ? sum + Math.min(gap, 0.35) : Math.max(0, sum - gap * 1.5));
      if (place === 'home') { lag = count(lag, 0.045); if (lag > 1.5) { weak = true; strikes++; lag = 0; } }
      else { slow = count(slow, 0.022); if (slow > 1 && quality > 0.45) { quality *= 0.8; slow = 0; fresh = 5; resize(); } }
    }
    if (place === 'home') {
      if (weak) mouse.on = false;
      // The home page only needs the canvas while there is a cursor to draw.
      still = mouse.on || mouse.seen > 0 ? 0 : still + gap;
      if (still > 1.5) { cancelAnimationFrame(raf); raf = 0; }
    }
    if (passing) {
      passing.spent = passing.spent === undefined ? 0 : passing.spent + real;
      const k = Math.min(1, passing.spent / 2.1);
      passing.t = glide(passing.dir > 0 ? k : 1 - k);
      if (k === 1) { const { done } = passing; if (passing.dir > 0) passing = null; done(); if (!running) return; }
    }
    update(dt, real);
    if (alive()) {
      // Two small steps instead of one big one: fast flames would otherwise leave evenly spaced ridges.
      if (frozen.pace) { const half = (dt * frozen.pace) / 2; simulate(half, time - half); simulate(half, time); if (place === 'enter') past.keep(time, T, moment()); } if (place === 'enter') feel(); render();
    }
  }
  const spin = () => {
    cancelAnimationFrame(raf); raf = 0; slow = lag = 0; fresh = 5;
    // On the home page there is nothing to draw until there is a cursor.
    if (!running || document.hidden || (place === 'home' && !mouse.on && !mouse.seen)) return;
    if (!T) resize();
    last = performance.now(); raf = requestAnimationFrame(frame);
  };
  // A slow spell may pass, so a slow browser gets a second chance at the burning cursor, but not a third.
  const forgive = () => { if (strikes < 2) weak = false; };

  /* ---------- Input ---------- */
  const track = (e) => {
    if (e.pointerId === hole.id) { hole.toX = e.clientX; hole.toY = e.clientY; }
    const ui = e.target.closest?.('.ui');
    const since = clamp((e.timeStamp - track.last) / 1000, 0.004, 0.05); track.last = e.timeStamp;
    if (!calm.matches && e.type === 'pointermove') for (const h of hearts) if (h.held && !h.used && h.from.id === e.pointerId) { drag(h, e); if (h.drag && flight?.heart === h) flight = null; }
    if (!ui && !calm.matches && e.type === 'pointermove') for (const h of hearts) if (!h.drag) {
      const x = e.clientX - h.x - h.ox, y = e.clientY - h.y - h.oy;
      brush(h, e.movementX || 0, e.movementY || 0, x, y, h.size, since, h.main ? 0.6 : 0.65);
    }
    // Only a mouse becomes the burning heart. A finger just touches things.
    if (e.pointerType !== 'mouse') { mouse.on = false; return; }
    const arrived = !mouse.on;
    mouse.x = e.clientX; mouse.y = e.clientY; if (arrived) { mouse.px = mouse.x; mouse.py = mouse.y; mouse.vx = mouse.vy = 0; }
    mouse.on = !ui && !(weak && place === 'home');
    if (running && !raf && mouse.on) { resize(); spin(); }
  };
  track.last = 0;
  for (const t of ['pointermove', 'pointerdown', 'pointerup']) addEventListener(t, track, { passive: true });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(t, (e) => letGo(e.pointerId));
  addEventListener('pointercancel', () => (mouse.on = false));
  document.documentElement.addEventListener('pointerleave', () => { mouse.on = false; if (hearts[0]?.held === 'between') release(hearts[0]); });
  // While the pages change neither can be clicked, but the great heart, which both share, can still be taken hold of. It
  // stays in the hand on the page that follows.
  addEventListener('pointerdown', (e) => {
    const h = hearts[0]; if (!passing || !h?.main || h.held || calm.matches) return;
    const [x, y] = spotOf(h), dx = e.clientX - x, dy = e.clientY - y; if (Math.hypot(dx, dy) > h.size * 0.42) return;
    grab(h, e, { x: h.ox, y: h.oy }, dx, dy, h.size); h.held = 'between'; h.dragged = true;
  });
  feed.addEventListener('click', (e) => e.detail ? stoke(e.clientX, e.clientY) : stoke(W * mix(0.2, 0.8, Math.random()), H * 0.95));
  // Flames wander outside the feed button, and clicking them counts too.
  addEventListener('blur', () => letGo());
  room.addEventListener('pointerdown', (e) => { if (e.target === room) openHole(e); });
  room.addEventListener('click', (e) => { if (e.target !== room || hole.burst) return; const x = e.clientX, y = e.clientY; if (burningAt(x, y)) stoke(x, y); else { attract({ x, y, ox: 0, oy: 0 }); } });
  document.addEventListener('visibilitychange', () => { letGo(); forgive(); spin(); });
  addEventListener('resize', () => {
    if (place === 'home') { if (raf) resize(); return; }
    hint.text = null; letGo(); frozen.fresh = 1; // everything's place has changed
    // The great heart carries on from where it is on screen, even between pages, whose shared spot has moved too.
    const at = hearts[0] && spotOf(hearts[0]);
    resize(); fresh = 5;
    if (passing) passing.box = middle($('gate').getBoundingClientRect());
    layout();
    if (at) { const half = hearts[0].size / 2; at[0] = clamp(at[0], half, W - half); at[1] = clamp(at[1], half, H - half); const to = spotOf(hearts[0]); hearts[0].ox += at[0] - to[0]; hearts[0].oy += at[1] - to[1]; }
  });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); chill(LOST); });
  canvas.addEventListener('webglcontextrestored', () => { try { setup(); resize(); chill(); fresh = 5; } catch (e) { console.error(e); chill(NEVER); } });

  /* ---------- Color panel ---------- */
  const panel = $('panel'), dye = $('dye');
  const TABS = { both: 'Both', ...FIRES }, LONG = { one: 'First fire', two: 'Second fire', hearts: 'Hearts’ fire' };
  let tab = 'both';
  const radios = (name, items, body) => items.map(([v, label]) => `<label><input type="radio" name="${name}" value="${v}"><span>${body}${label}</span></label>`).join('');
  panel.innerHTML = `<fieldset><legend>Colors</legend><div class="tabs">${radios('tab', Object.entries(TABS), '')}</div></fieldset>
    <fieldset><legend class="sr">Palette</legend><div class="modes">${radios('mode', [...Object.keys(PALETTES), 'Custom'].map((n) => [n, n]), '<i></i>')}</div></fieldset>
    <div id="folds">${Object.keys(FIRES).map((k) => `<div class="fold" data-key="${k}"><fieldset><legend>${LONG[k]}</legend><div class="bands">${['edge', 'outer flame', 'inner flame', 'core'].map((n, i) => `<input type="color" data-band="${i}" aria-label="${LONG[k]}, ${n}">`).join('')}</div></fieldset></div>`).join('')}</div>
    <label class="see"><input type="checkbox" id="gradual"> Gradual colors</label><button type="button" id="douse">Let it die down</button>`;
  const slots = () => (tab === 'both' ? ['one', 'two'] : [tab]);
  // Every color spreads over its neighbours like a Gaussian, so swatches have no creases either.
  const melt = (f, x) => { let sum = 0; const c = [0, 0, 0]; f.forEach((h, i) => { const w = Math.exp(-(((x - i) / 0.6) ** 2)); sum += w; for (let k = 0; k < 3; k++) c[k] += parseInt(h.slice(1 + k * 2, 3 + k * 2), 16) * w; }); return `rgb(${c.map((v) => Math.round(v / sum)).join(' ')})`; };
  const blend = (f) => `linear-gradient(90deg, ${look.gradual ? Array.from({ length: 41 }, (_, i) => melt(f, (i / 40) * (f.length - 1))) : f.map((c, i) => `${c} ${(i / f.length) * 100}% ${((i + 1) / f.length) * 100}%`)})`;
  // Swatches show exactly what the open tab would get from each palette.
  const swatch = (name) => {
    if (tab === 'one' || tab === 'two') return flames(tab, name)[0];
    if (name === 'Custom') return tab === 'both' ? join(look.custom.one, look.custom.two) : look.custom.hearts;
    return PALETTES[name].flag ?? join(PALETTES[name].one, PALETTES[name].two);
  };
  // Swatches melt from one set of colors into the next.
  const paint = (el, css) => {
    if (el.dataset.now === css) return;
    const top = document.createElement('b'); top.style.background = css; el.append(top);
    if (el.dataset.now) top.animate({ opacity: [0, 1] }, 400).finished.then(() => { while (el.firstChild !== top && top.parentNode) el.firstChild.remove(); }, () => {});
    el.dataset.now = css;
  };
  const show = () => {
    $('gradual').checked = look.gradual;
    for (const el of panel.querySelectorAll('[name=tab]')) el.checked = el.value === tab;
    for (const el of panel.querySelectorAll('[name=mode]')) { el.checked = slots().every((k) => look.pick[k] === el.value); paint(el.nextSibling.firstChild, blend(swatch(el.value))); }
    for (const f of panel.querySelectorAll('[data-key]')) {
      const k = f.dataset.key;
      const on = slots().includes(k) && look.pick[k] === 'Custom';
      f.classList.toggle('open', on); f.inert = !on;
      f.querySelectorAll('input').forEach((el, i) => (el.value = look.custom[k][i]));
    }
  };
  show();
  // The two panels, each with its button. Opening one closes the other. The first time, the browser draws a panel
  // unseen before it moves, so its animation starts on a free frame.
  const beat = () => new Promise(requestAnimationFrame);
  const sheets = [[panel, dye], [$('guide'), $('ask')]].map(([el, button]) => {
    let warm;
    const sheet = {
      el, button, isOpen: () => !el.inert,
      async open(on) {
        if (on) for (const other of sheets) if (other !== sheet) other.open(false);
        el.inert = !on; button.setAttribute('aria-expanded', on);
        if (on) await (warm ??= (async () => { el.classList.add('warm'); for (let i = 0; i < 3; i++) await beat(); el.classList.remove('warm'); await beat(); })());
        el.classList.toggle('open', !el.inert);
      },
    };
    button.addEventListener('click', () => sheet.open(el.inert));
    return sheet;
  });
  const shut = () => { for (const sheet of sheets) sheet.open(false); };
  const write = () => { $('guide').innerHTML = guide(matchMedia('(pointer: coarse)').matches, calm.matches); };
  write(); calm.addEventListener('change', write);
  $('guide').addEventListener('click', (e) => {
    const line = e.target.closest('button'); if (!line) return;
    const more = line.nextElementSibling, on = more.inert;
    more.inert = !on; more.classList.toggle('open', on); line.setAttribute('aria-expanded', on);
  });
  panel.addEventListener('submit', (e) => e.preventDefault());
  panel.addEventListener('input', (e) => {
    const key = e.target.closest('[data-key]')?.dataset.key;
    if (key) look.custom[key][e.target.dataset.band] = e.target.value;
    else if (e.target.id === 'gradual') look.gradual = e.target.checked;
    else if (e.target.name === 'tab') { tab = e.target.value; return show(); }
    else if (e.target.name === 'mode') for (const k of slots()) look.pick[k] = e.target.value;
    save(); show();
  });
  $('douse').addEventListener('click', douse);
  addEventListener('keydown', (e) => { const sheet = sheets.find((s) => s.isOpen()); if (e.key === 'Escape' && sheet) { shut(); sheet.button.focus(); } });
  room.addEventListener('pointerdown', (e) => { if (!e.target.closest('.ui')) shut(); });

  function douse() {
    target = START;
    for (const h of hearts) { h.lit = false; h.fade = 0.6; h.warm = 0; h.resting = time + 1e-6; label(h); }
  }

  const middle = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2, size: b.width });

  const quench = () => { past?.forget(); level = levelV = asked = goal = target = 0; rises = []; embers = []; blasts = []; wells = []; flight = null; hearts = []; Object.assign(frozen, { on: false, back: false, flow: 0, k: 0, size: 0, pace: 1 }); Object.assign(hole, { on: false, k: 0, now: 0, out: null }); passing = null; pen.textContent = ''; };
  const now = () => { if (alive()) { update(0.001); simulate(0.001, time); render(); } };

  try { if (gl) await gently(); } catch (e) { console.error(e); gl = null; }
  if (!gl) chill(NEVER);
  return {
    get cold() { return !alive(); },
    get great() { return hearts[0]; },
    get spot() { return spotOf(hearts[0]); }, // where it is drawn
    // The fire page. From the home page it takes over that page's heart: its place, movement and brightness.
    start(from, moving, bright = 1) {
      quench(); running = true; place = 'enter'; target = START; freed = !from;
      resize(); layout();
      if (from) { hearts[0].shared = true; hearts[0].extra = (bright - 1) / 0.13; inherit(hearts[0], moving); }
      if (from && alive() && !calm.matches) { room.classList.add('burning'); passing = { dir: 1, t: 0, box: middle(from) }; }
      now(); spin();
    },
    // Burns between the pages: dir 1 opens onto the fire, -1 closes back over it while it still burns.
    pass(dir, from) {
      shut();
      if (!alive() || calm.matches) return Promise.all([room, canvas].map((el) => el.animate({ opacity: dir > 0 ? [0, 1] : [1, 0] }, 500).finished));
      if (dir < 0) for (const h of hearts) h.lit = false;
      else return new Promise((done) => (passing.done = done));
      return new Promise((done) => (passing = { dir, t: 1, box: middle(from), done }));
    },
    // The home page: nothing but the burning cursor, and only for a mouse.
    rest() {
      quench(); place = 'home'; still = 0; slow = lag = 0; fresh = 5; forgive(); room.classList.remove('burning');
      running = !!gl && matchMedia('(hover: hover) and (pointer: fine)').matches;
      if (T) now(); // clears the canvas
      if (!running) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) spin();
    },
  };
}
