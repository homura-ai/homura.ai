// node build.mjs [folder]: writes the finished static site to dist/, or to the given folder
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { step } from './src/motion.js';
const here = new URL('.', import.meta.url).pathname;
const dist = process.argv[2] ? process.argv[2].replace(/\/*$/, '/') : here + 'dist/';
// The folder is emptied first, so it must be new, empty or an earlier build.
if (existsSync(dist) && readdirSync(dist).length && !['index.html', 'enter.html', 'fire.js'].every((f) => existsSync(dist + f))) throw new Error(`${dist} holds something other than a build of this site`);
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist + 'enter', { recursive: true });
cpSync(here + 'public', dist, { recursive: true });
// Every address carries the version of the whole site, so that a cache on the way, such as Cloudflare's, can't mix files of
// different versions or keep an old answer.
const sum = createHash('sha256'); for (const dir of ['src/', 'public/']) for (const f of readdirSync(here + dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`).sort()) sum.update(readFileSync(f));
const version = '?v=' + sum.update(readFileSync(here + 'build.mjs')).digest('hex').slice(0, 10);
for (const f of ['app.js', 'fire.js', 'shaders.js', 'gl.js', 'motion.js', 'guide.js', 'past.js', 'clock.js', 'heartform.js', 'heart.mjs'])
  writeFileSync(dist + f.replace('.mjs', '.js'), readFileSync(here + 'src/' + f, 'utf8').replace(/((?:from |import\()'\.\/[\w-]+\.js)'/g, `$1${version}'`));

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
  home: { path: '/', title: '炎 | homura.ai', description: 'I am Homura. I am Earth’s foremost Axis-Aligned Arch-Wizard, the violaceous demonic Witch of Absolution, the nascent arcane promulgatory master of combustive magic, the omnipotent wielder of the ultimate cosmic power!' },
  enter: { path: '/enter', title: '炎 | homura.ai', description: 'The fire of Homura. Feed it, and see what catches.' },
};
const render = (view, preload = '') => Object.entries({ view, preload, version, ...pages[view], pages: JSON.stringify(pages) }).reduce((s, [k, v]) => s.replaceAll(`{{${k}}}`, v), page);
writeFileSync(dist + 'index.html', render('home', '<link rel="preload" href="/heart-light.webp" as="image" crossorigin>\n<link rel="preload" href="/heart-glyph.webp" as="image">\n'));
// Opened directly, the fire page asks for everything at once instead of finding each file through the one before it.
// The home page loads the same files itself, once it is idle.
const ready = ['fire.js', 'shaders.js', 'gl.js', 'heartform.js', 'heart.js', 'motion.js', 'guide.js', 'past.js', 'clock.js'].map((f) => `<link rel="modulepreload" href="/${f}${version}">\n`).join('');
// Hosts differ in which of these they serve for /enter.
for (const f of ['enter.html', 'enter/index.html']) writeFileSync(dist + f, render('enter', ready));
