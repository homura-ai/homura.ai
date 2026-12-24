// The fire: a fluid simulation. Heat rises, curls, cools, and flows around the hearts, which are lit by it.
import * as S from './shaders.js';
import { program, target as surface } from './gl.js';
import { heartTextures } from './heartform.js';
import { brush, clamp, inherit, knock, loose, settle, shove, step } from './motion.js';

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
  Violet: { one: ['#4a0ee0', '#7a2bff', '#b57bff', '#f3e6ff'], two: ['#5a14d8', '#8f43f5', '#c79bff', '#f3e6ff'],
    flag: ['#4a0ee0', '#7a2bff', '#b57bff', '#c79bff', '#f3e6ff'] },
};
const FIRES = { one: 'First', two: 'Second', hearts: 'Hearts' };
const PERIOD = 60 / 72, START = 0.1, TOP = 0.86, TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
// The page transition's clock. It leaves (or reaches) the heart with zero speed, acceleration and every higher
// derivative; its other end is off screen.
export const glide = (k) => (k <= 0 ? 0 : Math.exp(0.85 * (1 - 1 / k)));
// A quick rise and a longer fall inside 0..1, for things set off by a click.
const tap = (x) => (x <= 0 || x >= 1 ? 0 : Math.exp(0.996 - 0.05 / x - 0.6 / (1 - x)));
const rand = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const rgb = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

// Draws one resting heart on a clear canvas. tools/bake-heart.mjs uses it for the home page image.
export async function bakeHeart(size) {
  await document.fonts.load('48px Boku', '炎');
  const c = document.createElement('canvas'); c.width = c.height = size;
  const gl = c.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false }), t = heartTextures(gl);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, size, size); gl.bindVertexArray(gl.createVertexArray());
  program(gl, S.QUAD_VS, S.HEART_FS).set({ ...t, glow: t.shape, weave: 0, time: 0, res: [size, size], box: [size / 2, size / 2, size, size], turn: 0, n: 1, glyph: 1, lit: 0, beat: 0, solid: 0 });
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return c.toDataURL('image/webp', 0.92);
}

export async function createScene({ calm }) {
  const $ = (id) => document.getElementById(id);
  const canvas = $('scene'), room = $('enter'), feed = $('feed'), pen = $('hearts');
  await document.fonts.load('48px Boku', '炎').catch(() => {});

  /* ---------- Saved colors ---------- */
  // pick: which palette each fire uses. custom: the visitor's own four colors for each.
  const look = { gradual: true, pick: { one: 'Lesbian', two: 'Lesbian', hearts: 'Violet' }, custom: { one: [...PALETTES.Lesbian.one], two: [...PALETTES.Lesbian.two], hearts: [...PALETTES.Violet.one] } };
  try {
    const old = JSON.parse(localStorage.getItem('homura-fire'));
    const ok = (p) => Array.isArray(p) && p.length === 4 && p.every((c) => /^#[0-9a-f]{6}$/i.test(c));
    look.gradual = old?.gradual ?? true;
    for (const k in FIRES) {
      if (ok(old?.custom?.[k])) look.custom[k] = old.custom[k];
      if (Object.hasOwn(PALETTES, old?.pick?.[k]) || old?.pick?.[k] === 'Custom') look.pick[k] = old.pick[k];
    }
  } catch {}
  // The two flames a palette gives to one of the fires. First and second take one side; hearts take both.
  const flames = (k, name) => (name === 'Custom' ? [look.custom[k], look.custom[k]] : k === 'hearts' ? [PALETTES[name].one, PALETTES[name].two] : [PALETTES[name][k], PALETTES[name][k]]);
  const join = (one, two) => [...one, ...two.slice(0, 3).reverse()];
  const colors = {};
  let flag, ink;
  const tint = () => {
    const [one] = flames('one', look.pick.one), [two] = flames('two', look.pick.two), hearts = flames('hearts', look.pick.hearts);
    Object.assign(colors, { one: one.flatMap(rgb), two: two.flatMap(rgb), vio: hearts[0].flatMap(rgb), vio2: hearts[1].flatMap(rgb) });
    ink = [one, two, hearts[0]].flatMap((c) => rgb(c[2]));
    flag = (look.pick.one === look.pick.two && PALETTES[look.pick.one]?.flag) || join(one, two);
  };
  const save = () => { tint(); try { localStorage.setItem('homura-fire', JSON.stringify(look)); } catch {} };
  tint();

  /* ---------- GL ---------- */
  let gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' });
  if (gl && !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) gl = null;
  if (!gl) room.classList.add('nogl');
  let pack, fence;
  let P, T, art, flat, dots, dotBuf;
  const EMBERS = 260, dotData = new Float32Array(EMBERS * 5);
  function setup() {
    gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float');
    const pass = (fs, vs = S.SCREEN_VS) => program(gl, vs, fs);
    P = { bed: pass(S.BED), emit: pass(S.EMIT, S.QUAD_VS), bump: pass(S.BUMP, S.QUAD_VS), advect: pass(S.ADVECT), sharpen: pass(S.SHARPEN), force: pass(S.FORCE), diverge: pass(S.DIVERGE), jacobi: pass(S.JACOBI), project: pass(S.PROJECT), glow: pass(S.GLOW), shrink: pass(S.SHRINK), grow: pass(S.GROW), probe: pass(S.PROBE), final: pass(S.FINAL), heart: pass(S.HEART_FS, S.QUAD_VS), burn: pass(S.BURN), ember: pass(S.EMBER_FS, S.EMBER_VS) };
    art = heartTextures(gl); flat = gl.createVertexArray(); dots = gl.createVertexArray(); T = null; fence = null;
    pack = gl.createBuffer();
    gl.bindVertexArray(dots); dotBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf);
    gl.bufferData(gl.ARRAY_BUFFER, dotData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
  }
  function surfaces() {
    if (T) for (const x of Object.values(T).flat()) x.free();
    // Phones get the same detail per inch: size by the short side, capped by the long one.
    const fit = (n) => { const k = Math.min(n / H, (n * 1.9) / W); return [Math.max(8, Math.round(W * k)), Math.max(8, Math.round(H * k))]; };
    const [vw, vh] = fit(Math.round(256 * Math.sqrt(quality))), [hw, hh] = fit(Math.round(800 * quality)), two = (w, h) => [surface(gl, w, h), surface(gl, w, h)];
    const half = (k) => [Math.max(4, hw >> k), Math.max(4, hh >> k)];
    T = { vel: two(vw, vh), p: two(vw, vh), div: surface(gl, vw, vh), bumps: surface(gl, vw, vh), heat: two(hw, hh), fwd: surface(gl, hw, hh), back: surface(gl, hw, hh), emit: surface(gl, ...half(1)), glow: surface(gl, hw, hh), probe: surface(gl, S.PROBES, 1, gl.RGBA8), blur: [1, 2, 3, 4, 5, 6].map((k) => surface(gl, ...half(k))) };
  }

  /* ---------- World ---------- */
  let W = 1, H = 1, dpr = 1, quality = 1, time = 0, last = 0, raf = 0, running = false, born = 0;
  let level = 0, levelV = 0, target = 0, asked = 0, goal = 0, rises = [], wind = 0, windV = 0;
  let freed = false, hearts = [], embers = [], blasts = [], blast = [0, 0, 0, 0.1];
  const mouse = { x: -999, y: -999, px: -999, py: -999, vx: 0, vy: 0, on: false, seen: 0, glow: 0 };
  const pageTime = () => performance.now() / 1000;
  let passing = null; // the change between pages: { dir, t, box, done }
  // Where a heart is drawn. Between pages the great heart glides from the home page's heart to its place here.
  function spotOf(h) {
    const bob = calm.matches || h.main ? 0 : Math.sin(time * 0.9 + h.seed * TAU) * h.size * 0.035;
    const k = passing && h.main ? 1 - passing.t : 0;
    return [h.x + h.ox + (k && (passing.box.x - h.x) * k), h.y + h.oy + bob + (k && (passing.box.y - h.y) * k)];
  }

  function resize() {
    W = room.clientWidth || innerWidth; H = room.clientHeight || innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2) * Math.max(quality, 0.6);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    if (gl) surfaces();
  }

  // Hearts sit like the pips on a playing card: staggered rows around one big heart.
  function layout() {
    const lit = new Set(hearts.filter((h) => h.lit).map((h) => h.key));
    const dx = Math.max(W / 11, 98), dy = Math.max(H / 6.6, 92);
    const pip = Math.min(dx, dy) * 0.54, big = clamp(Math.min(W, H) * 0.3, 150, 290);
    pen.textContent = ''; hearts = [];
    const nx = Math.ceil(W / 2 / dx), ny = Math.ceil(H / 2 / dy);
    for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) {
      if ((i + j) & 1) continue;
      const main = !i && !j, x = W / 2 + i * dx, y = H / 2 + j * dy, d = Math.hypot(i * dx, j * dy);
      if (!main && (d < big * 0.6 + pip * 0.75 || x < pip * 0.7 || x > W - pip * 0.7 || y < 62 + pip * 0.6 || y > H * 0.9 - pip * 0.5)) continue;
      const key = `${i},${j}`, el = document.createElement('button'), size = main ? big : pip;
      const h = { key, main, x, y, d, size, el, seed: rand(i * 17 + j * 5 + 3), lit: lit.has(key), fire: lit.has(key) ? 1 : 0, ...loose(), kick: 0, tapped: -9, burn: lit.has(key) ? 1 : 0, warm: 0, touched: 0 };
      el.type = 'button'; el.className = main ? 'heart great' : 'heart';
      el.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
      el.addEventListener('click', () => touch(h));
      pen.append(el); hearts.push(h); label(h);
    }
    // Tab order runs from the great heart outwards.
    hearts.sort((a, b) => a.d - b.d).forEach((h) => pen.append(h.el));
  }

  function ignite(h) {
    h.lit = true; h.tapped = time; h.warm = 0;
    label(h);
    burst(h.x, h.y, h.size, 2, h.main ? 40 : 9);
  }
  const label = (h) => h.el.setAttribute('aria-label', `${h.main ? 'The great heart' : 'A heart'}${h.lit ? ', burning' : ''}`);
  function touch(h) {
    h.tapped = time;
    knock(h, mouse.on ? h.x - mouse.x : 0, mouse.on ? h.y - mouse.y : 0, h.size);
    if (h.main) {
      // The great heart feeds the fire below it.
      for (const at of [0.2, 0.5, 0.8]) stoke(W * at, H * 0.97, 0.025);
      boom(h.x, h.y, 26, 0.55);
    }
    if (h.main && h.lit) for (const o of hearts) { if (o !== h) { const f = 900 / (1 + o.d / 220); shove(o, ((o.x - h.x) / o.d) * f, ((o.y - h.y) / o.d) * f); } }
    if (h.lit) burst(h.x, h.y, h.size, 2, h.main ? 40 : 8);
  }
  function stoke(x, y, more = 0.075) {
    target = Math.min(TOP, target + more);
    boom(x, y, 30, 0.3);
    blasts.push({ x, y, t: 0, side: Math.random() < 0.5 });
    burst(x, y, 90, Math.random() < 0.5 ? 0 : 1, 26);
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

  function update(dt) {
    time += dt;
    // The fire grows towards a goal that itself moves smoothly.
    if (target !== asked) { rises.push({ by: target - asked, t: 0 }); asked = target; }
    for (const g of rises) { goal += g.by * (step((g.t + dt) / 0.4) - step(g.t / 0.4)); g.t += dt; }
    rises = rises.filter((g) => g.t < 0.4);
    levelV += ((goal - level) * 30 - levelV * 9) * dt; level = Math.max(0, level + levelV * dt);
    const ease = 1 - Math.exp(-dt * 20);
    mouse.vx = mix(mouse.vx, (mouse.x - mouse.px) / dt, ease); mouse.vy = mix(mouse.vy, (mouse.y - mouse.py) / dt, ease);
    mouse.px = mouse.x; mouse.py = mouse.y;
    windV += ((clamp(mouse.vx / 900, -2.2, 2.2) - wind) * 26 - windV * 6) * dt; wind += windV * dt;
    mouse.seen = clamp(mouse.seen + (mouse.on ? dt : -dt) / 0.35); mouse.glow = step(mouse.seen);
    blast[2] = blast.power ? 0.55 * blast.power * tap((time - blast.at) / 0.35) : 0;
    for (const b of blasts) b.t += dt; blasts = blasts.filter((b) => b.t < 0.42);
    const age = time - born, great = hearts[0];
    if (!passing && great && Math.hypot(great.x - mouse.x, great.y - mouse.y) > great.size * 0.6) freed = true;
    for (const h of hearts) {
      h.pop = h.main ? 1 : step((age - 0.35 - h.d / 1100) / 0.8);
      // A heart catches when real flames, or the cursor's own, stay on it; it cools if they leave.
      if (!h.lit) {
        const byHand = mouse.on && Math.hypot(h.x - mouse.x, h.y - mouse.y) < h.size * 0.5;
        // A quarter second of contact is enough.
        h.warm = Math.max(0, h.warm + (byHand || h.touched > 0.15 ? 4 : -2) * dt);
        // Entering leaves the cursor on the great heart; that alone shouldn't light it.
        if (h.main && !freed) h.warm = level > 0.3 ? h.warm : 0;
        if (h.warm > 1) ignite(h);
      }
      h.burn = clamp(h.burn + (h.lit ? dt : -dt) / 0.6); h.fire = step(h.burn);
      settle(h, dt);
      h.kick = 1.5 * tap((time - h.tapped) / 0.8);
      h.beat = pulseAt(pageTime() - h.d / 2600);
      h.pulse = Math.max(0, h.pop) * (1 + h.swell);
      if (h.lit && Math.random() < dt * (h.main ? 7 : 0.7)) ember(h.x + (Math.random() - 0.5) * h.size * 0.8, h.y - h.size * 0.45, 2, (Math.random() - 0.5) * 50);
    }
    if (level > 0.03 && Math.random() < dt * (10 + level * 60)) ember(Math.random() * W, H * (1 - level * Math.random() * 0.8), Math.random() < 0.5 ? 0 : 1, (Math.random() - 0.5) * 60, -mix(60, 200, Math.random()) - level * 160);
    for (const p of embers) {
      p.age += dt; const swirl = Math.sin(p.y * 0.021 + p.seed) + Math.sin(p.y * 0.009 - time * 1.7 + p.seed * 2);
      p.vx += (swirl * 130 + wind * 90 - p.vx * 1.3) * dt; p.vy += (-150 - p.vy) * 0.8 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    embers = embers.filter((p) => p.age < p.dur);
    const zone = Math.round(clamp(level * 0.95, 0.12, 0.9) * 100);
    if (zone !== update.zone) feed.style.height = (update.zone = zone) + '%';
  }

  /* ---------- Simulating and drawing ---------- */
  const into = (t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null); gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height); };
  const run = (prog, t, values) => { into(t); prog.set(values); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const quad = (prog, values) => { prog.set(values); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  const clear = (t) => { into(t); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); };
  const cursorSize = () => clamp(Math.min(W, H) * 0.068, 46, 62) * mouse.glow;

  function simulate(dt) {
    const res = [W, H], aspect = W / H, L = clamp(level), hand = cursorSize();
    gl.bindVertexArray(flat); gl.disable(gl.BLEND);
    // Where the heat comes from.
    run(P.bed, T.emit, { time, aspect, gradual: +look.gradual, level: L, power: clamp(level / 0.06) });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (const h of hearts) if (h.fire > 0.03) {
      const s = h.size * h.pulse, [x, y] = spotOf(h);
      quad(P.emit, { aura: art.aura, whole: 1, licks: h.main ? 9 : 5, time, seed: h.seed, res, box: [x, y - s * 0.03, s * S.HEART_ROOM * 1.12, s * S.HEART_ROOM * 1.12], turn: h.turn, heat: [0, 0, h.fire * ((h.main ? 1.7 : 2.6) + h.kick * 0.6), 0] });
    }
    if (hand > 3) quad(P.emit, { aura: art.aura, whole: 0, time, seed: 0.37, res, box: [mouse.x, mouse.y - hand * 0.5, hand * 1.05, hand * 0.7], turn: 0, heat: [0, 0, 0, 2.2] });
    for (const b of blasts) { const s = 90 + b.t * 700, k = 1.9 * tap(b.t / 0.42); quad(P.emit, { aura: art.aura, whole: 0, time, seed: b.x / W, res, box: [b.x, b.y, s, s], turn: 0, heat: [b.side ? k : 0, b.side ? 0 : k, 0, 0] }); }
    clear(T.bumps);
    for (const h of hearts) if (h.pulse > 0.02) { const s = h.size * h.pulse * 1.9, [x, y] = spotOf(h); quad(P.bump, { res, box: [x, y, s, s], turn: 0, weight: h.main ? 1 : 0.6 }); }
    gl.disable(gl.BLEND);

    const { vel, p, heat } = T;
    run(P.advect, vel[1], { vel: vel[0], src: vel[0], dt, aspect }); vel.reverse();
    run(P.force, vel[1], { vel: vel[0], heat: heat[0], bumps: T.bumps, dt, aspect, time, wind, level: L, px: vel[0].px, blast, hand: [mouse.x / H, 1 - mouse.y / H, clamp(mouse.vx / H, -2.5, 2.5) * mouse.glow, clamp(-mouse.vy / H, -2.5, 2.5) * mouse.glow] }); vel.reverse();
    run(P.diverge, T.div, { vel: vel[0], heat: heat[0], px: vel[0].px });
    for (let i = 0; i < 22; i++) { run(P.jacobi, p[1], { p: p[0], div: T.div, px: vel[0].px }); p.reverse(); }
    run(P.project, vel[1], { p: p[0], vel: vel[0], px: vel[0].px }); vel.reverse();

    run(P.advect, T.fwd, { vel: vel[0], src: heat[0], dt, aspect });
    run(P.advect, T.back, { vel: vel[0], src: T.fwd, dt: -dt, aspect });
    const burn = 0.6 * (L * L + 0.0009) ** -0.4, main = (hearts[0]?.size ?? 200) / H;
    run(P.sharpen, heat[1], { vel: vel[0], src: heat[0], fwd: T.fwd, back: T.back, emit: T.emit, cool: [burn, burn, 4.2, 4.6], dt, aspect, level: L, main, time, px: heat[0].px }); heat.reverse();
  }

  // Ask the GPU how hot each heart is, and collect the answer a few frames later so nothing waits.
  const spots = new Float32Array(S.PROBES * 4), felt = new Uint8Array(S.PROBES * 4);
  function feel() {
    if (fence) {
      if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) return;
      gl.deleteSync(fence); fence = null;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, felt); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      feel.asked.forEach((h, i) => (h.touched = felt[i * 4] / 255));
      return;
    }
    feel.asked = hearts.slice(0, S.PROBES);
    feel.asked.forEach((h, i) => spots.set([(h.x + h.ox) / W, 1 - (h.y + h.oy + (h.main ? h.size * 0.22 : 0)) / H, (h.size * 0.6) / W, (h.size * 0.6) / H], i * 4));
    gl.bindVertexArray(flat); gl.disable(gl.BLEND);
    run(P.probe, T.probe, { heat: T.heat[0], spot: spots });
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack); gl.bufferData(gl.PIXEL_PACK_BUFFER, S.PROBES * 4, gl.STREAM_READ);
    gl.readPixels(0, 0, S.PROBES, 1, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  }

  function render() {
    const res = [W, H], aspect = W / H, blur = T.blur;
    gl.bindVertexArray(flat); gl.disable(gl.BLEND);
    run(P.glow, T.glow, { heat: T.heat[0], vel: T.vel[0], level: clamp(level), ...colors, gradual: +look.gradual, hand: [mouse.x / W, 1 - mouse.y / H], aspect, time });
    blur.forEach((b, i) => { const src = i ? blur[i - 1] : T.glow; run(P.shrink, b, { src, px: [src.px[0] * 1.5, src.px[1] * 1.5] }); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = blur.length - 1; i > 0; i--) run(P.grow, blur[i - 1], { src: blur[i], px: blur[i].px });
    gl.disable(gl.BLEND);
    run(P.final, null, { glow: T.glow, bloom: blur[0], time });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const room = S.HEART_ROOM, base = { ...art, glow: T.glow, weave: 0.6, time, res, solid: 0 };
    const heart = (h) => {
      const s = h.size * h.pulse * room, [x, y] = spotOf(h);
      quad(P.heart, { ...base, box: [x, y, s, s], turn: h.turn, n: 1, glyph: h.main ? 1 : 0, lit: h.fire, beat: clamp(h.beat + h.kick, 0, 1.5) });
    };
    for (const h of hearts) if (h.pulse > 0.02 && !h.main) heart(h);
    embers.forEach((p, i) => { const a = p.age / p.dur; dotData.set([p.x, p.y, p.size, step(a * 5) * step((1 - a) * 1.5) * (0.65 + 0.35 * Math.sin(p.age * 23 + p.seed)), p.kind], i * 5); });
    if (embers.length) {
      gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(dots); gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dotData, 0, embers.length * 5);
      P.ember.set({ res, dpr, ink }); gl.drawArrays(gl.POINTS, 0, embers.length);
      gl.bindVertexArray(flat); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    if (passing) {
      // Between pages, the scene is cut to the burning hole and the great heart stays on top of both.
      const g = passing.box;
      gl.blendFuncSeparate(gl.ONE, gl.SRC_ALPHA, gl.ZERO, gl.SRC_ALPHA);
      P.burn.set({ edge: art.edge, t: passing.t, time, res, at: [g.x, H - g.y], from: g.size * 1.1, to: Math.hypot(W, H) * 3.2 });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    if (hearts[0]?.main) heart(hearts[0]);
    const cs = cursorSize();
    if (cs > 3) quad(P.heart, { ...base, box: [mouse.x, mouse.y, cs * room, cs * room], solid: 1, gradual: +look.gradual, turn: clamp(mouse.vx * 0.0003, -0.5, 0.5), dye: flag.flatMap(rgb), n: flag.length, glyph: 0, lit: 0, beat: 0 });
  }

  let slow = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const gap = (now - last) / 1000; last = now;
    const dt = clamp(gap, 0.002, 1 / 30) * (calm.matches ? 0.35 : 1);
    if (passing) {
      passing.at ??= now;
      const k = Math.min(1, (now - passing.at) / 2100);
      passing.t = glide(passing.dir > 0 ? k : 1 - k);
      if (k === 1) { const { done } = passing; if (passing.dir > 0) passing = null; done(); if (!running) return; }
    }
    update(dt);
    if (gl && !gl.isContextLost()) {
      // Two small steps instead of one big one: fast flames would otherwise leave evenly spaced ridges.
      simulate(dt / 2); simulate(dt / 2); feel(); render();
    }
    slow = gap > 0.022 && gap < 0.25 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 40 && quality > 0.45) { quality *= 0.8; slow = 0; resize(); }
  }
  const spin = () => { cancelAnimationFrame(raf); if (running && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  /* ---------- Input ---------- */
  const track = (e) => {
    const ui = e.target.closest?.('.ui'), fresh = !mouse.on;
    mouse.x = e.clientX; mouse.y = e.clientY; if (fresh) { mouse.px = mouse.x; mouse.py = mouse.y; mouse.vx = mouse.vy = 0; }
    mouse.on = !ui && (e.pointerType === 'mouse' || e.type !== 'pointerup');
    for (const h of hearts) {
      const dx = h.x - mouse.x, dy = h.y - mouse.y, d = Math.hypot(dx, dy) || 1, r = h.size * 0.75;
      if (d < r && !ui) { brush(h, e.movementX || 0, e.movementY || 0); }
    }
  };
  for (const t of ['pointermove', 'pointerdown', 'pointerup']) addEventListener(t, track, { passive: true });
  addEventListener('pointercancel', () => (mouse.on = false));
  document.documentElement.addEventListener('pointerleave', () => (mouse.on = false));
  feed.addEventListener('click', (e) => e.detail ? stoke(e.clientX, e.clientY) : stoke(W * mix(0.2, 0.8, Math.random()), H * 0.95));
  document.addEventListener('visibilitychange', spin);
  addEventListener('resize', () => { if (running) { resize(); layout(); } });
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { setup(); resize(); });

  /* ---------- Color panel ---------- */
  const panel = $('panel'), dye = $('dye');
  const TABS = { both: 'Both', ...FIRES }, LONG = { one: 'First fire', two: 'Second fire', hearts: 'Hearts’ fire' };
  let tab = 'both';
  const radios = (name, items, body) => items.map(([v, label]) => `<label><input type="radio" name="${name}" value="${v}"><span>${body}${label}</span></label>`).join('');
  panel.innerHTML = `<fieldset><legend>Colors</legend><div class="tabs">${radios('tab', Object.entries(TABS), '')}</div></fieldset>
    <fieldset><legend class="sr">Palette</legend><div class="modes">${radios('mode', [...Object.keys(PALETTES), 'Custom'].map((n) => [n, n]), '<i></i>')}</div></fieldset>
    ${Object.keys(FIRES).map((k) => `<fieldset data-key="${k}"><legend>${LONG[k]}</legend><div class="bands">${['edge', 'outer flame', 'inner flame', 'core'].map((n, i) => `<input type="color" data-band="${i}" aria-label="${LONG[k]}, ${n}">`).join('')}</div></fieldset>`).join('')}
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
  const show = () => {
    $('gradual').checked = look.gradual;
    for (const el of panel.querySelectorAll('[name=tab]')) el.checked = el.value === tab;
    for (const el of panel.querySelectorAll('[name=mode]')) { el.checked = slots().every((k) => look.pick[k] === el.value); el.nextSibling.firstChild.style.background = blend(swatch(el.value)); }
    for (const f of panel.querySelectorAll('[data-key]')) {
      const k = f.dataset.key;
      f.hidden = !slots().includes(k) || look.pick[k] !== 'Custom';
      f.querySelectorAll('input').forEach((el, i) => (el.value = look.custom[k][i]));
    }
  };
  show();
  const open = (on) => { panel.hidden = !on; dye.setAttribute('aria-expanded', on); };
  dye.addEventListener('click', () => open(panel.hidden));
  panel.addEventListener('submit', (e) => e.preventDefault());
  panel.addEventListener('input', (e) => {
    const key = e.target.closest('[data-key]')?.dataset.key;
    if (key) look.custom[key][e.target.dataset.band] = e.target.value;
    else if (e.target.id === 'gradual') look.gradual = e.target.checked;
    else if (e.target.name === 'tab') tab = e.target.value;
    else if (e.target.name === 'mode') for (const k of slots()) look.pick[k] = e.target.value;
    save(); show();
  });
  $('douse').addEventListener('click', douse);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { open(false); dye.focus(); } });
  room.addEventListener('pointerdown', (e) => { if (!e.target.closest('.ui')) open(false); });

  function douse() {
    target = START;
    for (const h of hearts) { h.lit = false; h.warm = h.touched = 0; label(h); }
  }

  const middle = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2, size: b.width });

  if (gl) setup();
  return {
    get running() { return running; },
    get heartLit() { return !!hearts[0]?.lit; },
    get great() { return hearts[0]; },
    start(from, moving) {
      running = true; level = levelV = asked = goal = 0; rises = []; target = START; embers = []; blasts = []; hearts = []; freed = !from;
      if (gl) room.classList.add('burning');
      born = time; resize(); layout();
      if (moving) inherit(hearts[0], moving);
      if (from && gl && !calm.matches) passing = { dir: 1, t: 0, box: middle(from) };
      if (gl) { update(0.001); simulate(0.001); render(); }
      spin();
    },
    // Burns between the pages: dir 1 opens onto the fire, -1 closes back over it while it still burns.
    pass(dir, from) {
      open(false);
      if (!gl || calm.matches) return room.animate({ opacity: dir > 0 ? [0, 1] : [1, 0] }, 350).finished;
      if (dir < 0) { mouse.on = false; for (const h of hearts) h.lit = false; }
      return new Promise((done) => (passing = { dir, t: dir > 0 ? 0 : 1, box: middle(from), done }));
    },
    stop() { running = false; passing = null; mouse.on = false; cancelAnimationFrame(raf); room.classList.remove('burning'); },
  };
}
