// The fire. Every flame is one drawn shape: a ribbon mesh bent along a spine in the vertex shader,
// painted as flat nested bands. All flames of a band share one instanced draw call.
import { HEART, LIT, SHINE, SHINE2, VIOLET } from './heart.js';

// Two fires burn together, tip to core. In Lesbian mode they are the two halves of the seven-stripe flag.
const VIOLET_FIRE = ['#5b16c9', '#8f43f5', '#c79bff', '#ffffff'];
const MODES = {
  Lesbian: { one: ['#d52d00', '#ef7627', '#ff9a56', '#ffffff'], two: ['#a30262', '#b55690', '#d162a4', '#ffffff'], hearts: VIOLET_FIRE },
  Trans: { one: ['#2596d1', '#5bcefa', '#a8e6fd', '#ffffff'], two: ['#e0708f', '#f5a9b8', '#fbd3dc', '#ffffff'], hearts: VIOLET_FIRE,
    flag: ['#5bcefa', '#f5a9b8', '#ffffff', '#f5a9b8', '#5bcefa'] },
};
const FIRES = { one: 'First fire', two: 'Second fire', hearts: 'Hearts’ fire' };
const PERIOD = 60 / 72, START = 0.1, TOP = 0.86, STRIDE = 8, SEG = 36, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const rand = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

const FLAME_VS = `#version 300 es
layout(location=0) in vec2 a_p;   // t along the flame, side
layout(location=1) in vec4 a_b;   // base x, base y, half width, height
layout(location=2) in vec4 a_m;   // seed, lean in px, closed bottom, curl
uniform vec2 u_res; uniform float u_time; uniform vec4 u_band; // height, open width, closed width, lag
const float TAU = 6.2831853;
void main() {
  float t = a_p.x, s = a_p.y, seed = a_m.x, closed = a_m.z, w = a_b.z;
  float time = u_time * (.8 + .45 * fract(seed * 7.31)) - u_band.w * .07 + seed * 13.;
  float y = closed * (1. - u_band.x) * .3 + t * u_band.x;
  float open = pow(1. - t, 1.3) * (.9 + 1.9 * t);
  float drop = 2.55 * pow(t, .55) * pow(1. - t, 1.15);
  float bulge = 1. + .27 * sin(TAU * (y * 1.2 - time * .95) + seed * 6. + s * 1.15) * smoothstep(0., .35, y);
  float hw = w * mix(u_band.y * open, u_band.z * drop, closed) * bulge;
  float spine = a_m.y * y * y
    + w * a_m.w * (1.5 * y * y * y - .55 * y)
    + w * y * (.55 * sin(TAU * (y * .75 - time * .62) + seed * 9.) + .2 * sin(TAU * (y * 1.7 - time * 1.25) + seed * 4.));
  vec2 p = vec2(a_b.x + spine + s * hw, a_b.y - y * a_b.w);
  gl_Position = vec4(p / u_res * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}`;
const FLAME_FS = `#version 300 es
precision mediump float; uniform vec4 u_color; out vec4 o; void main() { o = u_color; }`;
const HEART_VS = `#version 300 es
layout(location=0) in vec2 a_p; uniform vec2 u_res; uniform vec4 u_c; uniform vec2 u_bend; out vec2 v;
void main() {
  v = a_p; vec2 q = a_p - vec2(.5);
  float up = .5 - q.y;
  vec2 p = u_c.xy + q * u_c.zw + vec2(u_bend.x * up * up + u_bend.y * sin(up * 3.14), 0.);
  gl_Position = vec4(p / u_res * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}`;
const HEART_FS = `#version 300 es
precision mediump float; uniform sampler2D u_tex; uniform float u_heat; in vec2 v; out vec4 o;
void main() { vec4 c = texture(u_tex, v); o = vec4(c.rgb + u_heat * (c.a - c.rgb) * .3, c.a); }`;

// height, open width, closed width, lag
const BANDS = [[1, 1, 1, 0], [.78, .86, .74, 1], [.56, .74, .52, 2], [.33, .6, .3, 3]];
const HALO = [1.16, 1.3, 1.45, 0];

function drawHeart(stripes, glyph) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), heart = new Path2D(HEART);
  g.scale(S / 108, S / 108); g.translate(4, 4);
  g.lineJoin = 'round'; g.lineWidth = stripes ? 9 : 6; g.strokeStyle = stripes ? '#fff0e6' : VIOLET.line; g.stroke(heart);
  g.save(); g.clip(heart);
  if (stripes) {
    const step = 88 / stripes.length; stripes.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, 5 + i * step, 100, step + 3); });
    const shadow = new Path2D('M-10 -10H110V110H-10Z'); shadow.addPath(new Path2D(LIT));
    g.fillStyle = 'rgba(60,0,60,.22)'; g.fill(shadow, 'evenodd');
  } else {
    g.fillStyle = VIOLET.shade; g.fillRect(0, 0, 100, 100);
    g.fillStyle = VIOLET.base; g.fill(new Path2D(LIT));
  }
  g.restore();
  g.fillStyle = stripes ? '#fff' : VIOLET.shine; g.fill(new Path2D(SHINE)); g.fill(new Path2D(SHINE2));
  if (glyph) { g.fillStyle = '#fff'; g.font = '40px Reggae, serif'; g.textAlign = 'center'; g.fillText('炎', 50, 59); }
  return c;
}

export async function createScene({ calm }) {
  const $ = (id) => document.getElementById(id);
  const canvas = $('scene'), room = $('enter'), feed = $('feed'), pen = $('hearts');
  await document.fonts.load('40px Reggae', '炎').catch(() => {});

  /* ---------- Saved colors ---------- */
  const look = { mode: 'Lesbian', clear: false, yours: structuredClone(MODES.Lesbian) };
  try {
    const old = JSON.parse(localStorage.getItem('homura-fire'));
    const ok = (p) => Array.isArray(p) && p.length === 4 && p.every((c) => /^#[0-9a-f]{6}$/i.test(c));
    for (const k in FIRES) if (ok(old?.yours?.[k])) look.yours[k] = old.yours[k];
    if (MODES[old?.mode] || old?.mode === 'Yours') look.mode = old.mode;
    look.clear = !!old?.clear;
  } catch {}
  const colors = {};
  let flag;
  const tint = () => {
    const m = MODES[look.mode] ?? look.yours;
    for (const k in FIRES) colors[k] = m[k].map(rgb);
    flag = m.flag ?? [...m.one, ...m.two.slice(0, 3).reverse()];
  };
  const save = () => { tint(); dyeCursor(); try { localStorage.setItem('homura-fire', JSON.stringify(look)); } catch {} };
  tint();

  /* ---------- GL ---------- */
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  const art = { plain: drawHeart(), main: drawHeart(null, true), cursor: drawHeart(flag) };
  if (!gl) room.classList.add('nogl');
  let flameP, heartP, flameVao, heartVao, inst, tex;
  function setup() {
    const program = (vs, fs) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      }
      gl.linkProgram(p);
      const u = {};
      for (let i = 0; i < (gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0); i++) {
        const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name);
      }
      return { p, u };
    };
    flameP = program(FLAME_VS, FLAME_FS); heartP = program(HEART_VS, HEART_FS);
    const mesh = (data) => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      return vao;
    };
    const ribbon = []; for (let i = 0; i <= SEG; i++) ribbon.push(i / SEG, -1, i / SEG, 1);
    flameVao = mesh(ribbon);
    inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (const l of [1, 2]) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); }
    const strip = []; for (let i = 0; i <= 10; i++) strip.push(0, i / 10, 1, i / 10);
    heartVao = mesh(strip);
    tex = {};
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    for (const k in art) {
      gl.bindTexture(gl.TEXTURE_2D, (tex[k] = gl.createTexture()));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art[k]);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  function dyeCursor() {
    art.cursor = drawHeart(flag);
    if (!gl) return;
    gl.bindTexture(gl.TEXTURE_2D, tex.cursor);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art.cursor);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  const MAX = 1600, data = new Float32Array(MAX * STRIDE);
  let count = 0;
  const flame = (x, y, w, h, seed, lean = 0, closed = 0, curl = 0) => {
    if (count < MAX && h > 1) data.set([x, y, w, h, seed, lean, closed, curl], count++ * STRIDE);
  };

  /* ---------- World ---------- */
  let W = 1, H = 1, dpr = 1, quality = 1, time = 0, last = 0, raf = 0, running = false, born = 0;
  let level = 0, levelV = 0, target = 0, wind = 0, windV = 0;
  let hearts = [], sparks = [], surges = [];
  const mouse = { x: -999, y: -999, px: -999, vx: 0, on: false, glow: 0 };
  const pageTime = () => performance.now() / 1000;

  function resize() {
    W = room.clientWidth || innerWidth; H = room.clientHeight || innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2) * quality;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl?.viewport(0, 0, canvas.width, canvas.height);
  }

  // Hearts sit like the pips on a playing card: staggered rows around one big heart.
  function layout() {
    const lit = new Set(hearts.filter((h) => h.lit).map((h) => h.key));
    const dx = Math.max(W / 11, 98), dy = Math.max(H / 7.4, 88);
    const pip = Math.min(dx, dy) * 0.56, big = clamp(Math.min(W, H) * 0.3, 130, 290);
    pen.textContent = ''; hearts = [];
    const nx = Math.ceil(W / 2 / dx), ny = Math.ceil(H / 2 / dy);
    for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) {
      if ((i + j) & 1) continue;
      const main = !i && !j, x = W / 2 + i * dx, y = H / 2 + j * dy, d = Math.hypot(i * dx, j * dy);
      if (!main && (d < big * 0.6 + pip * 0.75 || x < pip * 0.7 || x > W - pip * 0.7 || y < 62 + pip * 0.6 || y > H * 0.9 - pip * 0.5)) continue;
      const key = `${i},${j}`, el = document.createElement('button'), size = main ? big : pip;
      const h = { key, main, x, y, d, size, el, seed: rand(i * 17 + j * 5 + 3), lit: lit.has(key), fire: lit.has(key) ? 1 : 0, fireV: 0, ox: 0, oy: 0, vx: 0, vy: 0, kick: 0, at: 0 };
      el.type = 'button'; el.className = 'heart';
      el.setAttribute('aria-label', main ? 'Light the great heart' : 'Light this heart');
      el.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;--art:url(${gl ? '' : art[main ? 'main' : 'plain'].toDataURL()})`;
      el.addEventListener('click', () => touch(h));
      if (!main) el.addEventListener('pointerenter', () => ignite(h));
      pen.append(el); hearts.push(h);
    }
    // Tab order runs from the great heart outwards.
    hearts.sort((a, b) => a.d - b.d).forEach((h) => pen.append(h.el));
  }

  function ignite(h, delay = 0) {
    if (h.lit) return;
    if (delay) { h.at ||= time + delay; return; }
    h.lit = true; h.kick = 1; h.at = 0;
    h.el.setAttribute('aria-pressed', 'true');
    burst(h.x, h.y, h.size * 0.3, 'hearts', h.main ? 16 : 5);
  }
  function touch(h) {
    h.kick = 1.6;
    if (h.main && h.lit) for (const o of hearts) { ignite(o, o.d / 650); if (o !== h) { const f = 900 / (1 + o.d / 220); o.vx += ((o.x - h.x) / o.d) * f; o.vy += ((o.y - h.y) / o.d) * f; } }
    if (h.lit) burst(h.x, h.y, h.size * 0.35, 'hearts', h.main ? 14 : 5);
    ignite(h);
  }
  function stoke(x) {
    target = Math.min(TOP, target + 0.075);
    surges.push({ x, t: time });
    if (surges.length > 6) surges.shift();
    burst(x, H * (1 - level * 0.7), Math.max(26, H * level * 0.22), 'fire', 12);
  }
  function burst(x, y, size, kind, n) {
    for (let i = 0; i < n; i++) spark(x + (Math.random() - 0.5) * size * 2.4, y, size * mix(0.25, 0.75, Math.random()), kind, (Math.random() - 0.5) * 190, mix(130, 330, Math.random()));
  }
  function spark(x, y, size, kind, vx, vy) {
    if (kind === 'fire') kind = Math.random() < 0.5 ? 'one' : 'two';
    if (sparks.length < 150) sparks.push({ x, y, size, kind, vx, vy, age: 0, dur: mix(0.7, 1.5, Math.random()), seed: Math.random() });
  }

  const surgeAt = (x) => surges.reduce((s, g) => {
    const a = time - g.t, reach = 90 + a * 420;
    return s + Math.exp(-(((x - g.x) / reach) ** 2)) * Math.exp(-a * 2.6) * Math.sin(Math.min(a * 9, Math.PI / 2)) * 0.75;
  }, 0);

  /* ---------- Bodies of fire ---------- */
  const DEPTH = [
    { fire: 'two', tall: 1.22, wide: 1.15, shade: 0.36, seed: 100, cap: 9 },
    { fire: 'one', tall: 1.08, wide: 1.05, shade: 0.6, seed: 200, cap: 9 },
    { fire: 'two', tall: 0.98, wide: 1, shade: 1, seed: 300, cap: 9 },
    { fire: 'one', tall: 0.84, wide: 0.95, shade: 1, seed: 400, cap: 9 },
    { fire: 'two', tall: 0.44, wide: 0.8, shade: 1, seed: 500, cap: 0.09, dense: 2 },
  ];
  function row(d) {
    const from = count, L = Math.min(level, d.cap / d.tall);
    const n = clamp(Math.round(W / 46), 12, 54) * (d.dense ?? 1), gap = (W + 80) / (n - 1);
    const tall = L * H * d.tall, big = clamp((L - 0.1) / 0.5);
    for (let k = 0; k < n; k++) {
      const s = d.seed + k, r = rand(s), r2 = rand(s + 0.5), r3 = rand(s + 0.25);
      const x = -40 + (k + (r - 0.5) * 0.9) * gap;
      // Taller fire has fewer, bigger tongues: most of the small ones sink into its body.
      const leader = mix(1, k % 3 === (d.seed / 100) % 3 ? 1 : 0.62 + 0.14 * r3, big);
      // The two fires swell in turn, so each keeps breaking through the other.
      const roll = 0.5 + 0.5 * (d.fire === 'one' ? 1 : -1) * Math.sin(x * 0.0075 + time * 0.6 + 1.7 * Math.sin(x * 0.0031 - time * 0.37));
      const flick = 1 + 0.12 * Math.sin(time * mix(3, 5.5, r2) + r * TAU);
      const near = mouse.on ? Math.exp(-(((x - mouse.x) / 130) ** 2)) * clamp(1.3 - (H - mouse.y) / (tall + 160)) * 0.22 : 0;
      const h = tall * leader * mix(0.66, 1.08, r) * mix(0.66, 1.2, roll) * flick * (1 + surgeAt(x) + near);
      const w = (Math.min(gap * 0.62, tall * 0.3) + tall * 0.11 * mix(1, 1.5, big)) * d.wide * mix(0.75, 1.3, r3);
      const base = H + tall * 0.1 + 6;
      flame(x, base, w, h + base - H, r + r2, wind * h * mix(0.6, 1.2, r2), 0, (r2 - 0.5) * mix(1.6, 2.4, big));
    }
    return [from, count - from];
  }
  function heartFire() {
    const from = count;
    for (const h of hearts) {
      if (h.fire < 0.02) continue;
      const s = h.size * h.pulse, x = h.x + h.ox, y = h.y + h.oy, lean = clamp(-h.vx * 0.1, -s, s) + wind * s * 0.6;
      const n = h.main ? 11 : 8;
      for (let k = 0; k < n; k++) {
        const r = rand(h.seed * 91 + k * 3.7), r2 = rand(h.seed * 33 + k * 1.9), u = (k / (n - 1)) * 2 - 1, mid = 1 - u * u;
        const tall = s * (0.78 + 0.62 * mid + 0.32 * r) * h.fire * (1 + 0.16 * Math.sin(time * mix(3.5, 6, r) + r2 * TAU));
        flame(x + u * s * 0.4, y + s * (0.16 + 0.2 * mid), s * mix(0.15, 0.21, r2), tall, r * 3 + k, lean + u * s * 0.05, 1, -u * 1.3 + (r - 0.5));
      }
    }
    return [from, count - from];
  }
  function sparkFire(kind) {
    const from = count;
    for (const p of sparks) if (p.kind === kind) {
      const a = p.age / p.dur, k = Math.min(1, a * 9) * (1 - a) ** 0.7;
      flame(p.x, p.y + p.size * k, p.size * 0.4 * k, p.size * 1.7 * k, p.seed, p.vx * 0.06, 1, (p.seed - 0.5) * 2);
    }
    return [from, count - from];
  }
  function cursorFire(s, odd) {
    const from = count;
    for (let k = odd; k < 7; k += 2) {
      const u = k / 3 - 1, r = rand(k + 700);
      flame(mouse.x + u * s * 0.36, mouse.y + s * (0.38 - 0.2 * u * u), s * 0.19, s * (0.95 + 0.6 * (1 - u * u) + 0.25 * r) * (1 + 0.15 * Math.sin(time * 5 + k * 2)), r * 4 + k, clamp(-mouse.vx * 0.045, -s * 1.2, s * 1.2), 1, -u);
    }
    return [from, count - from];
  }

  /* ---------- Drawing ---------- */
  function paint([first, n], cols, shade = 1, halo = true, alpha = 1) {
    if (!n) return;
    const off = first * STRIDE * 4;
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, STRIDE * 4, off);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, STRIDE * 4, off + 16);
    const band = (b, [r, g, bl], m, a) => {
      gl.uniform4f(flameP.u.u_band, ...b);
      gl.uniform4f(flameP.u.u_color, r * m * a, g * m * a, bl * m * a, a);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, n);
    };
    if (halo) band(HALO, cols[0], 0.2 * shade, alpha);
    BANDS.forEach((b, i) => band(b, cols[i], shade, alpha));
  }
  function stamp(t, x, y, w, h, lean, wob, heat) {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform4f(heartP.u.u_c, x, y, w * 1.08, h * 1.08);
    gl.uniform2f(heartP.u.u_bend, lean, wob);
    gl.uniform1f(heartP.u.u_heat, heat);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 22);
  }
  const useFlames = () => { gl.useProgram(flameP.p); gl.bindVertexArray(flameVao); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.uniform2f(flameP.u.u_res, W, H); gl.uniform1f(flameP.u.u_time, time); };
  const useHearts = () => { gl.useProgram(heartP.p); gl.bindVertexArray(heartVao); gl.uniform2f(heartP.u.u_res, W, H); };

  const pulseAt = (t) => {
    if (calm.matches) return 0;
    const p = (((t % PERIOD) + PERIOD) % PERIOD) / PERIOD;
    return Math.exp(-(((p - 0.1) / 0.055) ** 2)) + 0.55 * Math.exp(-(((p - 0.32) / 0.07) ** 2));
  };

  function update(dt) {
    time += dt * (calm.matches ? 0.3 : 1);
    levelV += ((target - level) * 46 - levelV * 7.5) * dt; level = Math.max(0, level + levelV * dt);
    mouse.vx = mix(mouse.vx, (mouse.x - mouse.px) / dt, 1 - Math.exp(-dt * 14)); mouse.px = mouse.x;
    windV += ((clamp(mouse.vx / 3200, -0.24, 0.24) - wind) * 30 - windV * 4.5) * dt; wind += windV * dt;
    mouse.glow += ((mouse.on ? 1 : 0) - mouse.glow) * (1 - Math.exp(-dt * 11));
    surges = surges.filter((g) => time - g.t < 2.5);
    const top = H * (1 - level * 1.05), age = time - born;
    for (const h of hearts) {
      h.pop = clamp((age - 0.25 - h.d / 1500) / 0.55); h.pop = h.pop < 1 ? 1 - (1 - h.pop) ** 3 * Math.cos(h.pop * 7) : 1;
      if (h.at && time >= h.at) ignite(h);
      if (!h.lit && target > START + 0.01 && top < h.y + h.size * 0.22) ignite(h);
      h.fireV += (((h.lit ? 1 : 0) - h.fire) * 90 - h.fireV * 9) * dt; h.fire = Math.max(0, h.fire + h.fireV * dt);
      h.vx += (-h.ox * 120 - h.vx * 7) * dt; h.vy += (-h.oy * 120 - h.vy * 7) * dt;
      h.ox += h.vx * dt; h.oy += h.vy * dt;
      h.kick *= Math.exp(-dt * 5);
      h.pulse = Math.max(0, h.pop) * (1 + 0.085 * pulseAt(pageTime() - h.d / 2600) + 0.16 * h.kick);
      if (h.lit && Math.random() < dt * (h.main ? 2.6 : 0.5)) spark(h.x + (Math.random() - 0.5) * h.size * 0.7, h.y - h.size * 0.75, h.size * mix(0.07, 0.16, Math.random()), 'hearts', (Math.random() - 0.5) * 40, 70 + h.size * 0.4);
    }
    if (level > 0.03 && Math.random() < dt * (9 + level * 16)) {
      const s = clamp(H * level * mix(0.05, 0.2, Math.random()), 7, 60);
      spark(Math.random() * W, H * (1 - level * mix(0.6, 0.95, Math.random())), s, 'fire', (Math.random() - 0.5) * 50, mix(60, 150, Math.random()) + level * 200);
    }
    for (const p of sparks) { p.age += dt; p.x += (p.vx + wind * 400) * dt; p.y -= p.vy * dt; p.vx *= Math.exp(-dt * 1.4); }
    sparks = sparks.filter((p) => p.age < p.dur);
    const zone = Math.round(clamp(level * 0.95, 0.12, 0.9) * 100);
    if (zone !== update.zone) feed.style.height = (update.zone = zone) + '%';
  }

  function render() {
    count = 0;
    const rows = DEPTH.map(row), back = heartFire(), s1 = sparkFire('one'), s2 = sparkFire('two'), sh = sparkFire('hearts');
    const cs = clamp(Math.min(W, H) * 0.062, 40, 58) * mouse.glow * (1 + 0.1 * pulseAt(pageTime()));
    const c1 = cs > 2 ? cursorFire(cs, 0) : [0, 0], c2 = cs > 2 ? cursorFire(cs, 1) : [0, 0];
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * STRIDE);
    const a = look.clear ? 0.5 : 1, vio = colors.hearts;
    useFlames();
    for (let i = 0; i < 4; i++) paint(rows[i], colors[DEPTH[i].fire], DEPTH[i].shade, i === 0, a);
    paint(s1, colors.one, 1, false, a); paint(s2, colors.two, 1, false, a);
    paint(back, vio, 1, true, a); paint(sh, vio, 1, false, a);
    useHearts();
    for (const h of hearts) if (h.pulse > 0.01) {
      const sq = clamp(h.vy * 0.0006, -0.15, 0.15), s = h.size * h.pulse;
      stamp(tex[h.main ? 'main' : 'plain'], h.x + h.ox, h.y + h.oy, s * (1 - sq), s * (1 + sq), -h.vx * 0.05 + wind * s * 0.25 + Math.sin(time * 1.3 + h.seed * 20) * s * 0.025, Math.sin(time * 1.9 + h.seed * 30) * s * 0.012, clamp(h.kick * 0.9 + h.fire * 0.15));
    }
    useFlames();
    paint(rows[4], colors.two, 1, false, a);
    paint(c1, colors.one, 1, true, a); paint(c2, colors.two, 1, false, a);
    if (cs > 2) { useHearts(); stamp(tex.cursor, mouse.x, mouse.y, cs, cs, clamp(-mouse.vx * 0.012, -cs * 0.35, cs * 0.35), 0, 0); }
  }

  let slow = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const gap = (now - last) / 1000; last = now;
    const dt = clamp(gap, 0.001, 1 / 24);
    update(dt);
    if (gl && !gl.isContextLost()) render();
    slow = gap > 0.024 && gap < 0.25 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 45 && quality > 0.5) { quality *= 0.75; slow = 0; resize(); }
  }
  const spin = () => { cancelAnimationFrame(raf); if (running && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  /* ---------- Input ---------- */
  const track = (e) => {
    if (!running) return;
    const ui = e.target.closest?.('.ui'), fresh = !mouse.on;
    mouse.x = e.clientX; mouse.y = e.clientY; if (fresh) { mouse.px = mouse.x; mouse.vx = 0; }
    mouse.on = !ui && (e.pointerType === 'mouse' || e.type !== 'pointerup');
    for (const h of hearts) {
      const dx = h.x - mouse.x, dy = h.y - mouse.y, d = Math.hypot(dx, dy) || 1, r = h.size * 0.75;
      if (d < r && !ui) { h.vx += clamp(e.movementX || 0, -40, 40) * 4; h.vy += clamp(e.movementY || 0, -40, 40) * 4; }
    }
  };
  for (const t of ['pointermove', 'pointerdown', 'pointerup']) addEventListener(t, track, { passive: true });
  addEventListener('pointercancel', () => (mouse.on = false));
  document.documentElement.addEventListener('pointerleave', () => (mouse.on = false));
  feed.addEventListener('click', (e) => stoke(e.detail ? e.clientX : W * mix(0.2, 0.8, Math.random())));
  document.addEventListener('visibilitychange', spin);
  addEventListener('resize', () => { if (running) { resize(); layout(); } });
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { setup(); resize(); });

  /* ---------- Color panel ---------- */
  const panel = $('panel'), dye = $('dye');
  panel.innerHTML = `<fieldset><legend>Colors</legend><div class="modes">${[...Object.keys(MODES), 'Yours'].map((n) => `<label><input type="radio" name="mode" value="${n}"><span>${n}</span></label>`).join('')}</div></fieldset>
    <div id="yours">${Object.entries(FIRES).map(([k, label]) => `<fieldset data-key="${k}"><legend>${label}</legend><div class="bands">${['tip', 'outer band', 'inner band', 'core'].map((n, i) => `<input type="color" data-band="${i}" aria-label="${label}, ${n}">`).join('')}</div></fieldset>`).join('')}</div>
    <label class="see"><input type="checkbox" id="clear"> See-through flames</label><button type="button" id="douse">Let it die down</button>`;
  const show = () => {
    for (const el of panel.querySelectorAll('[name=mode]')) el.checked = el.value === look.mode;
    for (const f of panel.querySelectorAll('[data-key]')) f.querySelectorAll('input').forEach((el, i) => (el.value = look.yours[f.dataset.key][i]));
    $('yours').hidden = look.mode !== 'Yours';
    $('clear').checked = look.clear;
  };
  show();
  const open = (on) => { panel.hidden = !on; dye.setAttribute('aria-expanded', on); };
  dye.addEventListener('click', () => open(panel.hidden));
  panel.addEventListener('submit', (e) => e.preventDefault());
  panel.addEventListener('input', (e) => {
    const key = e.target.closest('[data-key]')?.dataset.key;
    if (key) look.yours[key][e.target.dataset.band] = e.target.value;
    else if (e.target.name === 'mode') look.mode = e.target.value;
    else look.clear = e.target.checked;
    save(); show();
  });
  $('douse').addEventListener('click', douse);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { open(false); dye.focus(); } });
  room.addEventListener('pointerdown', (e) => { if (!e.target.closest('.ui')) open(false); });

  function douse() {
    target = START;
    for (const h of hearts) { h.lit = false; h.at = 0; h.el.removeAttribute('aria-pressed'); }
  }

  if (gl) setup();
  return {
    get running() { return running; },
    get heartLit() { return !!hearts[0]?.lit; },
    start() {
      running = true; level = levelV = 0; target = START; sparks = []; surges = []; hearts = [];
      if (gl) room.classList.add('burning');
      born = time; resize(); layout(); spin();
    },
    // The fire dies down before the page changes.
    async stop() {
      open(false); target = 0; mouse.on = false;
      for (const h of hearts) { h.lit = false; h.at = 0; }
      await new Promise((r) => setTimeout(r, calm.matches ? 100 : 520));
      running = false; cancelAnimationFrame(raf); room.classList.remove('burning');
    },
  };
}
