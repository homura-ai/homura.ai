// Renders public/heart.webp from the live heart shader.
// Usage: node tools/bake-heart.mjs <path to playwright-core> <chromium binary> [preview address]
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(pathToFileURL(process.argv[2] + '/index.mjs'));
const b = await chromium.launch({ executablePath: process.argv[3], args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
await p.goto(process.argv[4] ?? 'http://127.0.0.1:4872/');
const url = await p.evaluate(async () => (await import('/fire.js')).bakeHeart(1080));
writeFileSync(new URL('../public/heart.webp', import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
await b.close();
