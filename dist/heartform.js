// Builds the heart's textures: its outline and glyph, and its soft glow.
import { slate } from './forge.js?v=1ce55cef61';
import { HEART, SIGN, SIGN_BOX } from './heart.js?v=1ce55cef61';
import { HEART_ROOM } from './shaders.js?v=1ce55cef61';

function paint(size, draw) {
  const g = slate(size).getContext('2d', { willReadFrequently: true });
  g.scale(size / 108, size / 108); g.translate(4, 4); draw(g, size);
  return g.getImageData(0, 0, size, size).data;
}
// The sign, centred a little below the heart's centre of mass, where it looks centred under the notch. The thin line
// round each facet closes the seams between them.
const TALL = 35, [LEFT, TOP, RIGHT, BOTTOM] = SIGN_BOX;
const glyph = (g) => {
  const k = TALL / (BOTTOM - TOP);
  g.translate(50, 53); g.scale(k, k); g.translate(-(LEFT + RIGHT) / 2, -(TOP + BOTTOM) / 2);
  g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 0.5;
  for (const facet of SIGN) { const p = new Path2D(facet); g.fill(p); g.stroke(p); }
};

// A true Gaussian blur of an image's alpha, as values from 0 to 1.
function blur(px, size, sigma) {
  const R = Math.ceil(sigma * 4), kernel = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / (2 * sigma * sigma)));
  const sum = kernel.reduce((a, b) => a + b), half = new Float32Array(size * size), out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let t = 0; for (let i = Math.max(-R, -x); i <= R && x + i < size; i++) t += kernel[i + R] * px[(y * size + x + i) * 4 + 3]; half[y * size + x] = t / sum / 255; }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let t = 0; for (let i = Math.max(-R, -y); i <= R && y + i < size; i++) t += kernel[i + R] * half[(y + i) * size + x]; out[y * size + x] = t / sum; }
  return out;
}

const FADE = 0.97; // where the fade is steepest, as a share of the way to the outline
const S = 512, A = 256, D = 192; // the pictures' sizes
// The outline as points, along its curves.
function outline() {
  const n = HEART.match(/[\d.]+/g).map(Number), out = [];
  for (let i = 2; i < n.length; i += 6) {
    const [x, y, a, b, c, d, u, v] = n.slice(i - 2, i + 6);
    for (let k = 0; k < 320; k++) { const t = k / 320, s = 1 - t, at = (p, q, r, w) => s * s * s * p + 3 * s * s * t * q + 3 * s * t * t * r + t * t * t * w; out.push([(at(x, a, c, u) - 50) / 108, (at(y, b, d, v) - 50) / 108]); }
  }
  return out;
}
// The pictures. This takes a second or so: forge('heart') does it in the background.
export function heartPixels() {
  const out = new Uint8Array(S * S * 4);
  // The glyph, softened once (green) and as a wide glow (blue).
  const a = paint(S, (g) => g.fill(new Path2D(HEART))), sign = paint(S, glyph), b = blur(sign, S, 1), c = blur(sign, S, 8);
  for (let i = 0; i < S * S; i++) out.set([a[i * 4 + 3], b[i] * 255, c[i] * 255, 255], i * 4);

  // The heart as light: solid in the middle, fading outwards through ever larger hearts. `rho` says which of those
  // concentric hearts a point is on: 0 at the centre, 1 on the outline. A slight blur rounds the crease that the notch
  // and the tip would leave.
  const line = outline();
  const TURN = 1440, reach = new Float32Array(TURN);
  line.forEach(([x, y], i) => {
    const [u, v] = line[(i + 1) % line.length];
    for (let k = 0; k < 8; k++) { const X = x + ((u - x) * k) / 8, Y = y + ((v - y) * k) / 8, a = Math.floor(((Math.atan2(Y, X) / Math.PI + 1) / 2) * TURN) % TURN; reach[a] = Math.max(reach[a], Math.hypot(X, Y)); }
  });
  for (let a = 0; a < TURN; a++) if (!reach[a]) reach[a] = reach[(a + TURN - 1) % TURN];
  const solid = new Float32Array(A * A * 4), glow = new Float32Array(A * A * 4).fill(1);
  for (let y = 0; y < A; y++) for (let x = 0; x < A; x++) {
    const X = ((x + 0.5) / A - 0.5) * HEART_ROOM, Y = ((y + 0.5) / A - 0.5) * HEART_ROOM;
    const rho = Math.hypot(X, Y) / reach[Math.floor(((Math.atan2(Y, X) / Math.PI + 1) / 2) * TURN) % TURN];
    solid[(y * A + x) * 4 + 3] = 255 * Math.exp(-((rho / FADE) ** 5));
  }
  blur(solid, A, (0.03 * A) / HEART_ROOM).forEach((x, i) => (glow[i * 4] = x));
  // Distance to the outline over a square three hearts wide, blurred so its corners become curves.
  const inside = paint(D, (g) => { const z = D / 108 / 3; g.setTransform(z, 0, 0, z, D / 2, D / 2); g.translate(-50, -50); g.fill(new Path2D(HEART)); }), gap = new Float32Array(D * D * 4);
  for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
    const X = ((x + 0.5) / D - 0.5) * 3, Y = ((y + 0.5) / D - 0.5) * 3, i = (y * D + x) * 4; let best = 9;
    for (const [a, b] of line) best = Math.min(best, (a - X) ** 2 + (b - Y) ** 2);
    gap[i + 3] = Math.sqrt(best) * (inside[i + 3] > 127 ? -255 : 255);
  }
  const edge = new Float32Array(D * D * 4); blur(gap, D, D * 0.022).forEach((x, i) => (edge[i * 4] = x));
  return { edge, glow, out };
}
export function heartTextures(gl, { edge, glow, out }) {
  gl.getExtension('EXT_color_buffer_float'); // needed to build mipmaps of the surface
  const make = (fill) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); fill();
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  };
  return {
    edge: make(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, D, D, 0, gl.RGBA, gl.FLOAT, edge)),
    aura: make(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, A, A, 0, gl.RGBA, gl.FLOAT, glow)),
    shape: make(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, out)),
  };
}
