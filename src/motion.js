// How things move, shared by both pages.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const TAU = Math.PI * 2;
const level = (x, most) => most * Math.tanh(x / most); // follows x at first, then levels off at most
// Rises from 0 to 1 with every derivative continuous, including where it starts and stops.
export const step = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 / (1 + Math.exp(1 / x - 1 / (1 - x))));

// Full turns made by any heart, and who wants to hear of them.
export const turns = { full: 0, heard: null };

// A heart on springs. Pushes act over a seventh of a second instead of all at once, so nothing starts with a jerk.
export const loose = () => ({ ox: 0, oy: 0, vx: 0, vy: 0, turn: 0, turnV: 0, wound: 0, swell: 0, swellV: 0, pushes: [] });
export const shove = (h, x, y, turn = 0, swell = 0) => h.pushes.push({ x, y, turn, swell, t: 0 });
// Knocked away from a click at (dx, dy) from the pointer to the heart's middle.
export function knock(h, dx, dy, size) {
  const x = level((dx / size) * 2, 1), y = level((dy / size) * 2, 1), push = 120 + size * 0.7;
  shove(h, x * push, (y - 0.6) * push, (x || Math.random() - 0.5) * 0.05, 0.95);
}
// Stroked by a pointer that is at (x, y) from the heart's middle and moved by (mx, my) in dt seconds. The heart turns
// like a wheel under a hand: a stroke along its edge drags it round, one through its middle doesn't, and a slow one
// hardly grips. A fast flick near the edge sends it right round, and each one after adds to the spin, without limit.
// Nothing here is cut off at a limit: every effect fades in and levels off smoothly.
export function brush(h, mx, my, x, y, size, dt) {
  const near = step((0.8 - Math.hypot(x, y) / size) / 0.3);
  if (!near) return;
  const speed = Math.hypot(mx, my) / dt, grip = 1 - Math.exp((-dt * 6500) / size / (1 + (1400 / (speed + 1)) ** 4));
  const wheel = (x * my - y * mx) / dt / (x * x + y * y + (size * 0.25) ** 2);
  shove(h, level(mx, 40) * 1.7 * near, level(my, 40) * 1.7 * near, wheel * grip * near * 0.009 * Math.sqrt(size));
}
// Soft springs with just enough damping never to swing past the middle (damping = 2 * sqrt(stiffness)). Turning is
// different: it hangs like a pendulum, so with enough speed it goes over the top and round, then sways upright.
export function settle(h, dt) {
  for (const p of h.pushes) {
    const part = step((p.t + dt) / 0.14) - step(p.t / 0.14); p.t += dt;
    h.vx += p.x * part; h.vy += p.y * part; h.turnV += p.turn * part; h.swellV += p.swell * part;
  }
  if (h.pushes.length) h.pushes = h.pushes.filter((p) => p.t < 0.14);
  h.vx += (-h.ox * 20 - h.vx * 9) * dt; h.vy += (-h.oy * 20 - h.vy * 9) * dt; h.ox += h.vx * dt; h.oy += h.vy * dt;
  const drag = 0.3 + 0.45 * (1 + Math.cos(h.turn)) * Math.exp(-((h.turnV / 0.9) ** 2)); // more when slow and nearly upright, so it comes to rest
  h.turnV += (-Math.sin(h.turn) * 1.1 - h.turnV * drag) * dt; h.turn += h.turnV * dt; h.turn -= TAU * Math.round(h.turn / TAU);
  h.wound += h.turnV * dt; if (Math.abs(h.wound) >= TAU) { h.wound = 0; turns.full++; turns.heard?.(); }
  h.swellV += (-h.swell * 30 - h.swellV * 11) * dt; h.swell += h.swellV * dt;
}
// Lets one drawing of a heart carry on the movement of another.
export const inherit = (to, from) => { for (const k in loose()) to[k] = k === 'pushes' ? from[k].map((p) => ({ ...p })) : from[k]; };
