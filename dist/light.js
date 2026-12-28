// The light the heart casts on the start page. The heart is a glowing shape that floats a little in front of a dark wall,
// facing it. Every point of the wall is lit by every part of the heart: the light from each part thins out with the square
// of its distance and arrives, and leaves, at a slant (Lambert's law, one bounce). That is worked out once for each choice
// of colors, on a coarse grid, since light on a wall has no detail finer than its distance to the heart.
import { HEART } from './heart.js?v=c7db78aa1b';
import { step } from './motion.js?v=c7db78aa1b';

const REACH = 3, AWAY = 0.5, GRID = 128, PARTS = 20, SIZE = 640; // in heart sizes: how far the picture goes each way, and how far the wall is
const POWER = 0.6; // how bright the wall is right behind an endless heart
export function castLight(canvas, fill) {
  // The heart's colors from top to bottom, read from its CSS background, where it takes up the middle half.
  const stops = [...fill.matchAll(/rgb\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)\)(?:\s+([\d.]+)%)?/g)].map(([, r, g, b, at]) => ({ at: at ? (at - 25) / 50 : 0, rgb: [r, g, b].map((x) => (x / 255) ** 2.2) }));
  if (!stops.length) return;
  const color = (y) => { const i = stops.findIndex((s) => s.at >= y); if (i < 1) return stops.at(i).rgb; const a = stops[i - 1], b = stops[i], k = (y - a.at) / (b.at - a.at || 1); return a.rgb.map((x, j) => x + (b.rgb[j] - x) * k); };
  // The parts of the heart.
  const c = document.createElement('canvas'); c.width = c.height = PARTS; const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(PARTS / 108, PARTS / 108); g.translate(4, 4); g.fill(new Path2D(HEART));
  const shape = g.getImageData(0, 0, PARTS, PARTS).data, parts = [];
  for (let j = 0; j < PARTS; j++) for (let i = 0; i < PARTS; i++) { const a = shape[(j * PARTS + i) * 4 + 3] / 255; if (a) parts.push([(i + 0.5) / PARTS - 0.5, (j + 0.5) / PARTS - 0.5, ...color((j + 0.5) / PARTS).map((x) => x * a)]); }
  // The wall.
  const wall = new Float32Array(GRID * GRID * 3), h2 = AWAY * AWAY, share = (POWER * (1.08 / PARTS) ** 2 * h2) / Math.PI;
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    const x = (i / (GRID - 1) - 0.5) * 2 * REACH, y = (j / (GRID - 1) - 0.5) * 2 * REACH; let r = 0, gr = 0, b = 0;
    for (const p of parts) { const d = (x - p[0]) ** 2 + (y - p[1]) ** 2 + h2, k = 1 / (d * d); r += p[2] * k; gr += p[3] * k; b += p[4] * k; }
    // What little is left at the picture's edge is faded out.
    const k = share * step((REACH - Math.hypot(x, y)) / (REACH * 0.6)), o = (j * GRID + i) * 3; wall[o] = r * k; wall[o + 1] = gr * k; wall[o + 2] = b * k;
  }
  // Drawn finely, with a little noise that hides the screen's own steps of brightness.
  canvas.width = canvas.height = SIZE; const out = canvas.getContext('2d'), img = out.createImageData(SIZE, SIZE), px = img.data, wide = GRID * 3;
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const u = (i / (SIZE - 1)) * (GRID - 1.001), v = (j / (SIZE - 1)) * (GRID - 1.001), a = u | 0, b = v | 0, s = u - a, t = v - b, o = (j * SIZE + i) * 4, w = b * wide + a * 3, noise = Math.random();
    for (let k = 0; k < 3; k++) px[o + k] = Math.floor(255 * ((wall[w + k] * (1 - s) + wall[w + 3 + k] * s) * (1 - t) + (wall[w + wide + k] * (1 - s) + wall[w + wide + 3 + k] * s) * t) ** (1 / 2.2) + noise);
    px[o + 3] = 255;
  }
  out.putImageData(img, 0, 0);
}
