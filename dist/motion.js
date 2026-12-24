// How things move, shared by both pages.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// Rises from 0 to 1 with every derivative continuous, including where it starts and stops.
export const step = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 / (1 + Math.exp(1 / x - 1 / (1 - x))));

// A heart on springs. Pushes act over a seventh of a second instead of all at once, so nothing starts with a jerk.
export const loose = () => ({ ox: 0, oy: 0, vx: 0, vy: 0, turn: 0, turnV: 0, swell: 0, swellV: 0, pushes: [] });
export const shove = (h, x, y, turn = 0, swell = 0) => h.pushes.push({ x, y, turn, swell, t: 0 });
// Knocked away from a click at (dx, dy) from the pointer to the heart's middle.
export function knock(h, dx, dy, size) {
  const x = clamp((dx / size) * 2, -1, 1), y = clamp((dy / size) * 2, -1, 1), push = 120 + size * 0.7;
  shove(h, x * push, (y - 0.6) * push, (x || Math.random() - 0.5) * 0.55, 0.95);
}
// Brushed by a passing pointer.
export const brush = (h, mx, my) => shove(h, clamp(mx, -40, 40) * 1.7, clamp(my, -40, 40) * 1.7, -clamp(mx, -40, 40) * 0.006);
// Soft springs with just enough damping never to swing past the middle (damping = 2 * sqrt(stiffness)).
export function settle(h, dt) {
  for (const p of h.pushes) {
    const part = step((p.t + dt) / 0.14) - step(p.t / 0.14); p.t += dt;
    h.vx += p.x * part; h.vy += p.y * part; h.turnV += p.turn * part; h.swellV += p.swell * part;
  }
  if (h.pushes.length) h.pushes = h.pushes.filter((p) => p.t < 0.14);
  h.vx += (-h.ox * 20 - h.vx * 9) * dt; h.vy += (-h.oy * 20 - h.vy * 9) * dt; h.ox += h.vx * dt; h.oy += h.vy * dt;
  h.turnV += (-h.turn * 20 - h.turnV * 9) * dt; h.turn += h.turnV * dt;
  h.swellV += (-h.swell * 30 - h.swellV * 11) * dt; h.swell += h.swellV * dt;
}
// Lets one drawing of a heart carry on the movement of another.
export const inherit = (to, from) => { for (const k in loose()) to[k] = k === 'pushes' ? from[k].map((p) => ({ ...p })) : from[k]; };
