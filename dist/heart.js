// The heart outline, shared by the icon and the renderer. Its centre of mass is at (50, 50), the point it is placed,
// turned and scaled around.
export const HEART = 'M50 103.15C41 90.15 3 70.15 3 40.15C3 22.15 16 12.15 29 12.15C40 12.15 47 20.15 50 32.15C53 20.15 60 12.15 71 12.15C84 12.15 97 22.15 97 40.15C97 70.15 59 90.15 50 103.15Z';

// The sign inside it, 炎 in ten facets, and the box they fill.
export const SIGN = [
  'M61.37 37.56L36.99 19.14L27.16 26.29Z',
  'M33.53 67.59L68.18 42.71L68.18 8.32L61.37 37.56Z',
  'M61.37 37.56L68.18 42.71L33.53 67.59Z',
  'M68.18 33.42L68.18 42.71L100.41 19.54Z',
  'M68.18 42.71L68.18 54.21L104.32 70.01Z',
  'M58.07 84.73L33.53 67.59L23.88 74.51Z',
  'M68.18 91.79L68.18 54.21L58.07 84.73L24.01 118.41Z',
  'M58.07 84.73L68.18 91.79L24.01 118.41Z',
  'M68.18 82.33L68.18 91.79L104.32 70.01Z',
  'M68.18 91.79L68.18 102.95L108.98 120.28Z',
];
export const SIGN_BOX = [23.88, 8.32, 108.98, 120.28];

// The heart's colors as a CSS background for the home page: stripes from top to bottom, a little paler than by the fire,
// blended like the shader does it (flag() in shaders.js) if gradual. The heart fills the middle half of the box.
export function fill(colors, gradual) {
  const part = (c, k) => (parseInt(c.slice(1 + 2 * k, 3 + 2 * k), 16) / 255) ** 2.2, n = colors.length;
  // A palette of many colors has its whites dimmed a little, or the sign would vanish in them.
  const css = (rgb) => { const c = rgb.map((x) => x ** (1 / 2.2)), dim = n > 1 ? 1 - 0.15 * Math.min(...c) : 1, pale = n > 1 ? 0.1 : 0.18; return `rgb(${c.map((x) => Math.round(255 * (x * dim * (1 - pale) + pale))).join(' ')})`; }, at = (f, tall) => `${(25 + 50 * (0.226 + tall * f)).toFixed(2)}%`;
  const own = colors.map((c) => [0, 1, 2].map((k) => part(c, k)));
  if (!gradual) return `linear-gradient(${own.flatMap((c, i) => [`${css(c)} ${at(i / n, 0.6)}`, `${css(c)} ${at((i + 1) / n, 0.6)}`])})`;
  return `linear-gradient(${Array.from({ length: 33 }, (_, j) => {
    const f = -0.2 + (1.4 * j) / 32, w = own.map((_, i) => Math.exp(-0.5 * ((f * (n - 1) - i) / 0.62) ** 2)), sum = w.reduce((a, b) => a + b);
    return `${css([0, 1, 2].map((k) => own.reduce((s, c, i) => s + c[k] * w[i], 0) / sum))} ${at(f, 0.66)}`;
  })})`;
}
