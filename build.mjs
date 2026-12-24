// node build.mjs [folder]: writes the finished static site to dist/, or to the given folder
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { HEART } from './src/heart.mjs';
const here = new URL('.', import.meta.url).pathname;
const dist = process.argv[2] ? process.argv[2].replace(/\/*$/, '/') : here + 'dist/';
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist + 'enter', { recursive: true });
cpSync(here + 'public', dist, { recursive: true });
for (const f of ['style.css', 'app.js', 'fire.js', 'shaders.js', 'gl.js', 'heartform.js', 'burn.js', 'heart.mjs'])
  cpSync(here + 'src/' + f, dist + f.replace('.mjs', '.js'));

writeFileSync(dist + 'icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><radialGradient id="g" cx=".32" cy=".25" r=".85"><stop stop-color="#b98aff"/><stop offset=".45" stop-color="#7a22f0"/><stop offset="1" stop-color="#2a0670"/></radialGradient><path fill="url(#g)" d="${HEART}"/></svg>`);

const page = readFileSync(here + 'src/page.html', 'utf8');
const render = (o) => Object.entries(o).reduce((s, [k, v]) => s.replaceAll(`{{${k}}}`, v), page);
writeFileSync(dist + 'index.html', render({ view: 'home', path: '/', title: 'Homura', description: 'I am Homura. I am Earth’s foremost Axis-Aligned Arch-Witch of Absolution, and the nascent arcane promulgatory master of Violet Demonic magic. For it is none other than I, Homura, the omnipotent wielder of the ultimate cosmic power, the power to alter time itself!' }));
writeFileSync(dist + 'enter/index.html', render({ view: 'enter', path: '/enter', title: 'Homura 炎', description: 'The fire of Homura. Feed it, and see what catches.' }));
