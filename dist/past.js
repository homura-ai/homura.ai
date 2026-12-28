// Everything since the visitor came to the fire, kept so that time can be turned back. The equations can't be run in
// reverse, because fire cools and blurs as it goes, so this is a recording: the heat and the air as small pictures, and
// everything else (hearts, sparks, the fire's height) as numbers.
//
// It is kept ever more roughly the longer ago it was. The last two seconds have eight pictures a second, the four before
// them half as many, the eight before those a quarter, and so on, so hours fit in little more room than minutes. Turning
// back speeds up in the same way (see `pace`), so the pictures go by at the same rate however far back it is.
import { target as surface } from './gl.js?v=ede3b2406f';

const EVERY = 1 / 8, FINE = 3, SPANS = 15; // seconds between the newest pictures; how many spans keep full size; how many there are
export function createPast(gl, { pack, unpack, blend }, run, room) {
  let spans = [[]], frames = [], spare = { fine: [], rough: [] };
  const free = (f) => { f.heat.free(); f.vel.free(); };
  const reuse = (f) => spare[f.rough ? 'rough' : 'fine'].push(f);
  const around = (list, t) => { let i = list.length - 1; while (i > 0 && list[i].t > t) i--; const a = list[i], b = list[i + 1] ?? a; return [a, b, b === a ? 0 : Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)))]; };
  const film = () => spans.toReversed().flat();
  const picture = (from, rough) => {
    const f = spare[rough ? 'rough' : 'fine'].pop() ?? { rough, heat: surface(gl, from.heat.w >> 1, from.heat.h >> 1, gl.RGBA8), vel: surface(gl, from.vel.w >> 1, from.vel.h >> 1) };
    run(blend, f.vel, { a: from.vel, b: from.vel, k: 0 }); return f;
  };
  // Of the two oldest pictures in a full span one is dropped, and the other goes to the next, where they are twice as far apart.
  function age(k = 0) {
    if (spans[k].length <= room) return;
    let [f, gone] = spans[k].splice(0, 2); reuse(gone);
    if (k + 1 === SPANS) return reuse(f);
    if (k + 1 === FINE) { const small = picture(f, true); run(blend, small.heat, { a: f.heat, b: f.heat, k: 0 }); Object.assign(small, { t: f.t, state: f.state }); reuse(f); f = small; }
    (spans[k + 1] ??= []).push(f); age(k + 1);
  }
  return {
    get start() { return film()[0]?.t ?? Infinity; },
    // Keeps this moment. What was recorded beyond it, before time was turned back, never happened now.
    keep(t, T, state) {
      while (frames.length && frames.at(-1).t >= t) frames.pop();
      while (frames.length && frames[0].t < t - 2) frames.shift();
      frames.push({ t, state });
      for (const s of spans) while (s.length && s.at(-1).t >= t) reuse(s.pop());
      const last = spans.find((s) => s.length)?.at(-1); if (last && t - last.t < EVERY) return;
      const now = { heat: T.heat[0], vel: T.vel[0] }, f = picture(now, false);
      run(pack, f.heat, { src: now.heat }); Object.assign(f, { t, state }); spans[0].push(f); age();
    },
    // The numbers around a moment, how far between them it is, and how many seconds apart they are.
    at(t) { const [a, b, k] = around(frames.length && t >= frames[0].t ? frames : film(), t); return [a.state, b.state, k, b.t - a.t]; },
    // How fast to go back from here, in seconds a second, for the pictures to go by at a steady rate.
    pace(t) { const [a, b] = around(film(), t); return Math.max(1.4, 9 * (b.t - a.t)); },
    // Puts the heat and the air of a moment back. `fresh` goes from 0 to 1 while it takes over from the picture in `now`.
    // Between two pictures the flames are slid along with the recorded air (and whatever a black hole holds, with the hole), which keeps them moving smoothly.
    show(t, T, now, fresh, aspect, hole, haul) {
      const [a, b, k] = around(film(), t);
      run(unpack, T.heat[0], { a: a.heat, b: b.heat, va: a.vel, vb: b.vel, now, k, span: Math.min(0.25, b.t - a.t), fresh, aspect, hole, haul }); run(blend, T.vel[0], { a: a.vel, b: b.vel, k });
    },
    forget() { [...film(), ...spare.fine, ...spare.rough].forEach(free); spans = [[]]; frames = []; spare = { fine: [], rough: [] }; },
  };
}
