// Builds the heart's textures: its outline and glyph, and an inflated 3D surface.
import { HEART } from './heart.js';
import { HEART_ROOM } from './shaders.js';

function paint(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(size / 108, size / 108); g.translate(4, 4); draw(g, size);
  return g.getImageData(0, 0, size, size).data;
}
const glyph = (g) => { g.fillStyle = '#fff'; g.font = '48px Boku, serif'; g.textAlign = 'center'; g.fillText('炎', 50, 62); };

export function heartTextures(gl) {
  gl.getExtension('EXT_color_buffer_float'); // needed to build mipmaps of the surface
  const S = 512, out = new Uint8Array(S * S * 4);
  const a = paint(S, (g) => g.fill(new Path2D(HEART))), b = paint(S, glyph);
  const c = paint(S, (g, s) => { g.shadowColor = '#fff'; g.shadowBlur = s * 0.045; glyph(g); glyph(g); });
  for (let i = 0; i < out.length; i += 4) { out[i] = a[i + 3]; out[i + 1] = b[i + 3]; out[i + 2] = c[i + 3]; out[i + 3] = 255; }

  // Inflate the outline like a balloon: solve a membrane under pressure, then take its slopes.
  const N = 160, mask = paint(N, (g) => g.fill(new Path2D(HEART))), h = new Float32Array(N * N);
  for (let k = 0; k < 260; k++) for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = y * N + x;
    if (mask[i * 4 + 3] > 100) h[i] += 1.92 * ((h[i - 1] + h[i + 1] + h[i - N] + h[i + N] + 1) / 4 - h[i]);
  }
  for (let i = 0; i < h.length; i++) h[i] = Math.sqrt(Math.max(0, h[i])) * 1.15;
  const top = h.reduce((a, b) => Math.max(a, b), 1);
  const form = new Float32Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, at = (X, Y) => h[Math.min(N - 1, Math.max(0, Y)) * N + Math.min(N - 1, Math.max(0, X))];
    const dx = (at(x + 1, y) - at(x - 1, y)) / 2, dy = (at(x, y + 1) - at(x, y - 1)) / 2, l = Math.hypot(dx, dy, 1);
    form.set([-dx / l, dy / l, 1 / l, h[i] / top], i * 4);
  }
  const make = (fill) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); fill();
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  };
  // The heart as light: the shape blurred by three true Gaussians (narrow, middle, wide). Added together they
  // fall off without a step anywhere, so no edge shows.
  const A = 192, k = A / 108 / HEART_ROOM, solid = paint(A, (g) => { g.setTransform(k, 0, 0, k, A / 2, A / 2); g.translate(-50, -50); g.fill(new Path2D(HEART)); });
  const glow = new Float32Array(A * A * 4).fill(1);
  [0.04, 0.085, 0.17].forEach((width, channel) => {
    const sigma = (width * A) / HEART_ROOM, R = Math.ceil(sigma * 3), kernel = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / (2 * sigma * sigma)));
    const sum = kernel.reduce((a, b) => a + b), half = new Float32Array(A * A);
    for (let y = 0; y < A; y++) for (let x = 0; x < A; x++) { let t = 0; for (let i = Math.max(-R, -x); i <= R && x + i < A; i++) t += kernel[i + R] * solid[(y * A + x + i) * 4 + 3]; half[y * A + x] = t / sum / 255; }
    for (let y = 0; y < A; y++) for (let x = 0; x < A; x++) { let t = 0; for (let i = Math.max(-R, -y); i <= R && y + i < A; i++) t += kernel[i + R] * half[(y + i) * A + x]; glow[(y * A + x) * 4 + channel] = t / sum; }
  });
  return {
    aura: make(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, A, A, 0, gl.RGBA, gl.FLOAT, glow)),
    shape: make(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, out)),
    form: make(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, N, N, 0, gl.RGBA, gl.FLOAT, form)),
  };
}
