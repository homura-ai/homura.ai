// Builds the heart's textures: its outline and glyph, and its soft glow.
import { HEART } from './heart.js';
import { HEART_ROOM } from './shaders.js';

function paint(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(size / 108, size / 108); g.translate(4, 4); draw(g, size);
  return g.getImageData(0, 0, size, size).data;
}
const glyph = (g) => { g.fillStyle = '#fff'; g.font = '48px Boku, serif'; g.textAlign = 'center'; g.fillText('炎', 50, 62); };

// A true Gaussian blur of an image's alpha, as values from 0 to 1.
function blur(px, size, sigma) {
  const R = Math.ceil(sigma * 3), kernel = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / (2 * sigma * sigma)));
  const sum = kernel.reduce((a, b) => a + b), half = new Float32Array(size * size), out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let t = 0; for (let i = Math.max(-R, -x); i <= R && x + i < size; i++) t += kernel[i + R] * px[(y * size + x + i) * 4 + 3]; half[y * size + x] = t / sum / 255; }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let t = 0; for (let i = Math.max(-R, -y); i <= R && y + i < size; i++) t += kernel[i + R] * half[(y + i) * size + x]; out[y * size + x] = t / sum; }
  return out;
}

export function heartTextures(gl) {
  gl.getExtension('EXT_color_buffer_float'); // needed to build mipmaps of the surface
  const S = 512, out = new Uint8Array(S * S * 4);
  // The glyph, softened once (green) and as a wide glow (blue).
  const a = paint(S, (g) => g.fill(new Path2D(HEART))), sign = paint(S, glyph), b = blur(sign, S, 2.6), c = blur(sign, S, 13);
  for (let i = 0; i < S * S; i++) out.set([a[i * 4 + 3], b[i] * 255, c[i] * 255, 255], i * 4);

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
  [0.04, 0.085, 0.17].forEach((width, channel) => blur(solid, A, (width * A) / HEART_ROOM).forEach((x, i) => (glow[i * 4 + channel] = x)));
  return {
    aura: make(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, A, A, 0, gl.RGBA, gl.FLOAT, glow)),
    shape: make(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, out)),
  };
}
