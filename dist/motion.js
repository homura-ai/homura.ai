// How things move, shared by both pages.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const TAU = Math.PI * 2;
const level = (x, most) => most * Math.tanh(x / most); // follows x at first, then levels off at most
// Rises from 0 to 1 with every derivative continuous, including where it starts and stops.
export const step = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 / (1 + Math.exp(1 / x - 1 / (1 - x))));

// What the visitor has already made a heart do ('spin', 'fly'), so that hints about it can stop.
export const done = new Set(), listeners = [];
export const learn = (trick) => { if (!done.has(trick)) { done.add(trick); for (const f of listeners) f(); } };

// A heart on springs. Pushes act over a seventh of a second instead of all at once, so nothing starts with a jerk.
export const loose = () => ({ ox: 0, oy: 0, vx: 0, vy: 0, turn: 0, turnV: 0, wound: 0, swell: 0, swellV: 0, pushes: [] });
export const shove = (h, x, y, turn = 0, swell = 0) => h.pushes.push({ x, y, turn, swell, t: 0 });
// Drawn in by a click: (dx, dy) is from the pointer to the heart's middle. It dips inwards and leans to the pointer.
export function draw(h, dx, dy, size) {
  const pull = 120 + size * 0.7;
  shove(h, -level((dx / size) * 2, 1) * pull, -level((dy / size) * 2, 1) * pull, -level((dx / size) * 2, 1) * 0.05, -0.95);
}
// How hard a heart is to turn, next to how hard it is to move.
const inertia = (size) => 0.05 * size * size;
// Stroked by a pointer that is at (x, y) from the heart's middle and moved by (mx, my) in dt seconds. This is friction: the
// pointer rubs over the surface where it touches it and pulls that very spot along, towards its own speed. Through the
// middle that only pushes the heart, and off the middle it turns it too, more the further out. A spot that already moves
// along with the pointer feels nothing, so rubbing can't make it spin faster than the hand moves. The grip grows with speed, from 1.5 to 5.
// It is felt up to `edge` heart sizes from the middle. Returns whether it was.
export function brush(h, mx, my, x, y, size, dt, edge = 0.65) {
  const near = step((edge - Math.hypot(x, y) / size) / 0.3);
  if (!near) return false;
  const slipX = mx / dt - h.vx + h.turnV * y, slipY = my / dt - h.vy - h.turnV * x, slip = slipX * slipX + slipY * slipY;
  const ease = 1 + (x * x + y * y) / inertia(size), rub = near * (1.5 + (3.5 * slip) / (slip + 500 * 500)), pull = (1 - Math.exp(-rub * ease * dt)) / ease;
  h.vx += slipX * pull; h.vy += slipY * pull; h.turnV += ((x * slipY - y * slipX) * pull) / inertia(size);
  return true;
}
// Soft springs with just enough damping never to swing past the middle (damping = 2 * sqrt(stiffness)). Turning is
// different: it hangs like a pendulum, so with enough speed it goes over the top and round, then sways upright.
// Picking a heart up, moving it and letting go, each by one pointer (from.id). `at` is where it is, in the terms it moves in: a free heart's place, or how
// far a tied one is from its own.
// (dx, dy) is from the heart's middle to the pointer: it is held at that very point of the heart, however it turns.
export function grab(h, e, at, dx, dy, size) {
  h.held = true; h.dragged = h.used = false; h.from = { id: e.pointerId, x: e.clientX, y: e.clientY, atX: at.x, atY: at.y };
  const c = Math.cos(h.turn), n = Math.sin(h.turn); h.grip = { dx, dy, x: dx * c + dy * n, y: dy * c - dx * n, inertia: inertia(size) };
}
export function drag(h, e) {
  const x = e.clientX - h.from.x, y = e.clientY - h.from.y;
  h.dragged ||= Math.hypot(x, y) > 6; if (h.dragged) learn('drag');
  if (h.dragged) h.drag = { x: h.from.atX + x, y: h.from.atY + y };
}
export const release = (h) => { h.held = false; h.drag = null; }; // it keeps its speed, so it can be thrown
// How much the air slows a free heart: the share of its speed it loses in a second when slow. A fast one also makes
// turbulence, which takes more the faster it is.
const AIR = 0.5;
// real is the time that passed for the visitor, if the step is held shorter than that.
export function settle(h, dt, real = dt) {
  for (const p of h.pushes) {
    const part = step((p.t + dt) / 0.14) - step(p.t / 0.14); p.t += dt;
    h.vx += p.x * part; h.vy += p.y * part; h.turnV += p.turn * part; h.swellV += p.swell * part;
  }
  if (h.pushes.length) h.pushes = h.pushes.filter((p) => p.t < 0.14);
  if (h.drag) {
    const x = h.free ? 'x' : 'ox', y = h.free ? 'y' : 'oy';
    const { grip } = h;
    if (grip) {
      // The hand is infinitely strong: the point it holds is always exactly at the pointer. Only the turning is left to
      // physics. As the held point speeds up or slows down, the heart's own mass lags behind and swings about it, more the
      // further out it is held. (rx, ry) is from the centre of mass to the held point.
      const px = h.drag.x + grip.dx, py = h.drag.y + grip.dy, arm = () => { const c = Math.cos(h.turn), n = Math.sin(h.turn); return [grip.x * c - grip.y * n, grip.x * n + grip.y * c]; };
      let [rx, ry] = arm();
      if (!grip.on) Object.assign(grip, { on: true, px, py, vx: h.vx - h.turnV * ry, vy: h.vy + h.turnV * rx });
      const soon = 1 - Math.exp(-real / 0.03), dvx = ((px - grip.px) / real - grip.vx) * soon, dvy = ((py - grip.py) / real - grip.vy) * soon; // evens out the pointer's uneven steps
      grip.px = px; grip.py = py; grip.vx += dvx; grip.vy += dvy;
      h.turnV += (rx * dvy - ry * dvx) / (grip.inertia + rx * rx + ry * ry) - h.turnV * 2.5 * dt; // its swinging slows in the hand
      h.hold = () => { [rx, ry] = arm(); h[x] = px - rx; h[y] = py - ry; h.vx = grip.vx + h.turnV * ry; h.vy = grip.vy - h.turnV * rx; };
    } else { h.vx += ((h.drag.x - h[x]) * 260 - h.vx * 32) * dt; h.vy += ((h.drag.y - h[y]) * 260 - h.vy * 32) * dt; h[x] += h.vx * dt; h[y] += h.vy * dt; }
  } else if (h.free) { const air = AIR + Math.hypot(h.vx, h.vy) / (h.size * 9); h.vx += (h.ax - h.vx * air) * dt; h.vy += (h.ay - h.vy * air) * dt; h.x += h.vx * dt; h.y += h.vy * dt; }
  else { h.vx += (-h.ox * 8 - h.vx * 5.7 + (h.ax ?? 0)) * dt; h.vy += (-h.oy * 8 - h.vy * 5.7 + (h.ay ?? 0)) * dt; h.ox += h.vx * dt; h.oy += h.vy * dt; }
  const drag = 0.3 + 0.45 * (1 + Math.cos(h.turn)) * Math.exp(-((h.turnV / 0.9) ** 2)); // more when slow and nearly upright, so it comes to rest
  h.turnV += (-Math.sin(h.turn) * 1.1 - h.turnV * drag) * dt; h.turn += h.turnV * dt; h.turn -= TAU * Math.round(h.turn / TAU);
  if (h.hold) { h.hold(); h.hold = null; } // once it has turned
  h.wound += h.turnV * dt; if (Math.abs(h.wound) >= TAU) { h.wound = 0; learn('spin'); }
  h.swellV += (-h.swell * 30 - h.swellV * 11) * dt; h.swell += h.swellV * dt;
}
// Words have a body too, as wide as the text and of negative mass: a row of points that push hearts away until there is
// `space` around the text, and are hardly felt beyond that. (x, y) is its middle.
export function body(x, y, halfW, halfH, space, strength = 1) {
  const long = Math.max(halfW - halfH, 1), n = Math.ceil(long / halfH) * 2 + 1, apart = (2 * long) / (n - 1), size = halfH + space;
  return { y, soft: (0.4 * size) ** 2, mass: apart * size ** 4, strength, line: Array.from({ length: n }, (_, i) => x - long + i * apart) };
}
// Free hearts push each other away, but only when they are close, and the tied one, the walls and the
// words on screen push them too.
// else holds them in place, except a black hole: `loose` goes from 1 to 0 as it takes hold of one, and that alone spreads them into an even triangular tiling.
export function repel(free, tied, reach, core, gap, pip, [left, top, right, bottom], words) {
  const most = 1.7 * gap, push = 0.03 * most, soft = (0.5 * gap) ** 2, hard = 2 * push * gap ** 5, tiedSoft = (0.3 * reach) ** 2, tiedHard = 0.5 * push * reach ** 5, solid = (260 * most) / core, near = pip * pip, firm = (70 * most) / pip; // soft from afar (`push`), solid inside `core`
  tied.ax = tied.ay = 0;
  const s = 0.1 * gap, wallSoft = (0.2 * gap) ** 2, wallHard = push * (0.5 * gap) ** 5, cx = tied.x + tied.ox, cy = tied.y + tied.oy, n = free.length;
  const edge = 0.45 * pip, give = 0.08 * pip; // hearts bounce off the edges of the screen
  const wall = (d) => { const deep = (edge - d) / give, bounce = 200 * give * (deep > 30 ? deep : Math.log1p(Math.exp(deep))); const near = d > 9 * s ? d : s * Math.log1p(Math.exp(d / s)), q = near * near + wallSoft; return wallHard / (q * q * Math.sqrt(q)) + bounce; };
  for (let i = 0; i < n; i++) {
    const h = free[i], x = h.x - cx, y = h.y - cy, r = x * x + y * y, q = r + tiedSoft, f = tiedHard / (q * q * q) + solid * Math.exp(-2 * (r / (core * core)) ** 2);
    h.ax = x * f + wall(h.x - left) - wall(right - h.x); h.ay = y * f + wall(h.y - top) - wall(bottom - h.y);
    for (const w of words) for (let k = 0; k < w.line.length; k++) {
      const x = h.x - w.line[k], y = h.y - w.y, q = x * x + y * y + w.soft, f = (w.strength * w.mass * most) / (q * q * q);
      h.ax += x * f; h.ay += y * f;
    }
    h.ax *= h.loose; h.ay *= h.loose;
  }
  for (let i = 0; i < n; i++) {
    const a = free[i], X = a.x, Y = a.y; let ax = 0, ay = 0;
    for (let j = i + 1; j < n; j++) {
      const b = free[j], x = X - b.x, y = Y - b.y, r = x * x + y * y, q = r + soft; let f = hard / (q * q * q); if (r < 3 * near) f += firm * Math.exp(-2 * (r / near) ** 2); f *= a.loose * b.loose;
      const fx = x * f, fy = y * f;
      ax += fx; ay += fy; b.ax -= fx; b.ay -= fy;
    }
    a.ax += ax; a.ay += ay;
  }
}
// A clicked heart weighs a great deal for a moment, and everything falls towards it. Like a body of the size of the screen,
// it pulls hardest at hearts far out and hardly at those beside it. Clicks in quick succession share one pull, so they
// can't crush the hearts together. `now` is how strong each well is, from 0 to 1.
export function fall(hearts, wells, radius) {
  const sum = wells.reduce((s, w) => s + w.now, 0); if (!sum) return;
  const pull = (5 * Math.tanh(sum)) / sum;
  for (const w of wells) for (const h of hearts) {
    const x = w.to.x + w.to.ox - h.x - h.ox, y = w.to.y + w.to.oy - h.y - h.oy, f = (pull * w.now * (w.chase ? 2 : 1)) / (1 + (x * x + y * y) / (radius * radius)) ** 1.5 * (h.free ? 1 : 0.25);
    h.ax += x * f; h.ay += y * f;
  }
}
// Drops the free hearts at random and lets them push each other until they stand still.
export function scatter(free, tied, reach, core, gap, pip, box, words) {
  const [left, top, right, bottom] = box, dt = 1 / 20;
  for (const h of free) for (let i = 0; i < 40; i++) { h.x = left + (right - left) * Math.random(); h.y = top + (bottom - top) * Math.random(); if (Math.hypot(h.x - tied.x, h.y - tied.y) > reach * 0.6) break; }
  for (let i = 0; i < 900; i++) {
    repel(free, tied, reach, core, gap, pip, box, words);
    let fastest = 0;
    for (const h of free) { h.vx += (h.ax - h.vx * 2.6) * dt; h.vy += (h.ay - h.vy * 2.6) * dt; h.x += h.vx * dt; h.y += h.vy * dt; fastest = Math.max(fastest, h.vx * h.vx + h.vy * h.vy); }
    if (i > 60 && fastest < 6) break;
  }
  for (const h of free) h.vx = h.vy = 0;
}
// Lets one drawing of a heart carry on the movement of another.
export const inherit = (to, from) => { for (const k in loose()) to[k] = k === 'pushes' ? from[k].map((p) => ({ ...p })) : from[k]; };
