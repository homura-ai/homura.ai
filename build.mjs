// node build.mjs [folder]: writes the finished static site to dist/, or to the given folder
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { HEART } from './src/heart.mjs';
import { step } from './src/motion.js';
const here = new URL('.', import.meta.url).pathname;
const dist = process.argv[2] ? process.argv[2].replace(/\/*$/, '/') : here + 'dist/';
// The folder is emptied first, so it must be new, empty or an earlier build.
if (existsSync(dist) && readdirSync(dist).length && !['fire.js', 'heartform.js'].every((f) => existsSync(dist + f))) throw new Error(`${dist} holds something other than a build of this site`);
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist + 'enter', { recursive: true });
cpSync(here + 'public', dist, { recursive: true });
for (const f of ['app.js', 'fire.js', 'shaders.js', 'gl.js', 'motion.js', 'heartform.js', 'heart.mjs'])
  cpSync(here + 'src/' + f, dist + f.replace('.mjs', '.js'));

writeFileSync(dist + 'icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 7.65 100 100"><radialGradient id="g" cx=".32" cy=".25" r=".85"><stop stop-color="#b98aff"/><stop offset=".45" stop-color="#7a22f0"/><stop offset="1" stop-color="#2a0670"/></radialGradient><path fill="url(#g)" d="${HEART}"/></svg>`);

// CSS gradients join straight segments, which leaves visible creases. smooth(kind, color, alpha) in style.css
// becomes a finely sampled curve that is smooth in every derivative.
const curves = {
  bump: (x) => (x >= 1 ? 0 : Math.exp(1 - 1 / (1 - x * x))), // full in the middle, nothing at the rim
  bell: (x) => Math.exp(-(((x - 0.5) / 0.19) ** 2)), // a Gaussian across the whole width
  half: (x) => Math.exp(-((x / 0.42) ** 2)), // a Gaussian from the middle outwards
};
const smooth = (css) => css
  .replace(/smooth\((\w+), #(\w\w)(\w\w)(\w\w), ([\d.]+)\)/g, (_, kind, r, g, b, alpha) => Array.from({ length: 41 }, (_, i) => `rgb(${[r, g, b].map((h) => parseInt(h, 16)).join(' ')} / ${(curves[kind](i / 40) * alpha).toFixed(4)}) ${i * 2.5}%`).join(', '))
  .replaceAll('smooth-ease', `linear(${Array.from({ length: 41 }, (_, i) => step(i / 40).toFixed(4)).join(', ')})`)
  .replace(/smooth-beat\(([\d.]+)\)/g, (_, k) => Array.from({ length: 33 }, (_, i) => `${i * 3.125}% { filter: brightness(${(1 + k * (0.5 - 0.5 * Math.cos((i / 16) * Math.PI))).toFixed(4)}) }`).join(' '))
  .replace(/smooth-edges\((\d+)px\)/g, (_, w) => {
    const s = Array.from({ length: 17 }, (_, i) => [step(i / 16).toFixed(4), ((i / 16) * w).toFixed(2)]);
    return [...s.map(([a, p]) => `rgb(0 0 0 / ${a}) ${p}px`), ...s.toReversed().map(([a, p]) => `rgb(0 0 0 / ${a}) calc(100% - ${p}px)`)].join(', ');
  });
writeFileSync(dist + 'style.css', smooth(readFileSync(here + 'src/style.css', 'utf8')));

const page = readFileSync(here + 'src/page.html', 'utf8');
// app.js reads the same details from the page when it changes page without a reload.
const pages = {
  home: { path: '/', title: 'Homura', description: 'I am Homura. I am Earth’s foremost Axis-Aligned Arch-Wizard, the violaceous demonic Witch of Absolution, the nascent arcane promulgatory master of combustive magic, the omnipotent wielder of the ultimate cosmic power; scilicet, the power to alter time itself!' },
  enter: { path: '/enter', title: 'Homura 炎', description: 'The fire of Homura. Feed it, and see what catches.' },
};
const render = (view, preload = '') => Object.entries({ view, preload, ...pages[view], pages: JSON.stringify(pages) }).reduce((s, [k, v]) => s.replaceAll(`{{${k}}}`, v), page);
writeFileSync(dist + 'index.html', render('home', '<link rel="preload" href="/heart-light.webp" as="image" crossorigin>\n<link rel="preload" href="/heart-glyph.webp" as="image">\n'));
// Opened directly, the fire page asks for everything at once instead of finding each file through the one before it.
// The home page loads the same files itself, once it is idle.
const ready = ['fire.js', 'shaders.js', 'gl.js', 'heartform.js', 'heart.js', 'motion.js'].map((f) => `<link rel="modulepreload" href="/${f}">\n`).join('') + '<link rel="preload" href="/fonts/boku.woff2" as="font" type="font/woff2" crossorigin>\n';
// Hosts differ in which of these they serve for /enter.
for (const f of ['enter.html', 'enter/index.html']) writeFileSync(dist + f, render('enter', ready));
