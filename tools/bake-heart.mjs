// Renders public/heart-light.webp and public/heart-glyph.webp from the live heart shader.
// Usage: node tools/bake-heart.mjs <path to playwright-core> <chromium binary> [preview address]
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(pathToFileURL(process.argv[2] + '/index.mjs'));
const b = await chromium.launch({ executablePath: process.argv[3], args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
await p.goto(process.argv[4] ?? 'http://127.0.0.1:4872/');
const layers = await p.evaluate(async () => (await import('/fire.js')).bakeHeart(1080));
for (const name in layers) writeFileSync(new URL(`../public/heart-${name}.webp`, import.meta.url), Buffer.from(layers[name].split(',')[1], 'base64'));
await b.close();
