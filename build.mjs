// node build.mjs: writes the finished static site to dist/
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { HEART, LIT, SHINE, SHINE2, VIOLET as V } from './src/heart.mjs';
const here = new URL('.', import.meta.url).pathname;
const dist = here + 'dist/';
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist + 'enter', { recursive: true });
cpSync(here + 'public', dist, { recursive: true });
for (const f of ['style.css', 'app.js', 'fire.js', 'heart.mjs'])
  cpSync(here + 'src/' + f, dist + f.replace('.mjs', '.js'));

const art = `<clipPath id="h"><path d="${HEART}"/></clipPath><path d="${HEART}" fill="${V.shade}"/><path d="${LIT}" fill="${V.base}" clip-path="url(#h)"/><path d="${SHINE}${SHINE2}" fill="${V.shine}"/>`;
const glyph = `<text x="50" y="59" text-anchor="middle" font-size="40" fill="#fff">炎</text>`;
const svg = (extra) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${art}${extra}</svg>`;
writeFileSync(dist + 'icon.svg', svg(''));

const page = readFileSync(here + 'src/page.html', 'utf8');
const render = (o) => Object.entries(o).reduce((s, [k, v]) => s.replaceAll(`{{${k}}}`, v), page);
const heart = svg(glyph).replace('<svg', '<svg aria-hidden="true"');
writeFileSync(dist + 'index.html', render({ heart, view: 'home', path: '/', title: 'Homura', description: 'I am Homura. Bearer of the violet flame. Sealed for a thousand years, and out early.' }));
writeFileSync(dist + 'enter/index.html', render({ heart, view: 'enter', path: '/enter', title: 'Homura 炎', description: 'The fire of Homura. Feed it, and see what catches.' }));
