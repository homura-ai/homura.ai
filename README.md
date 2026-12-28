# homura.ai

The site of [homura.ai](https://homura.ai). Static, no dependencies.

## Hosting

`dist/` is the finished site, so a clone is ready to serve. With Caddy:

```
homura.ai {
	root * /srv/homura.ai/dist
	encode zstd gzip
	header Cache-Control "no-cache"
	try_files {path} {path}.html
	file_server
}
```

To update, `git pull`.

## Working on it

`node build.mjs` writes the site to `dist/`, which is committed; `node build.mjs <folder>` writes a separate copy for testing, into a folder that is new, empty or an earlier build.

- `src/page.html`: the shell for both `/` and `/enter`
- `src/app.js`: page changes, history, the hint
- `src/forge.js`: does long calculations in the background
- `src/light.js`: the light the start page's heart casts
- `src/fire.js`: the `/enter` scene: fluid simulation, hearts, cursor, embers, page transition, color panel (`PALETTES` holds the palettes)
- `src/clock.js`: the clock's face, drawn once into a texture
- `src/past.js`: the recording that lets time run backwards
- `src/guide.js`: the words of the guide; update it when there is something new to do
- `src/motion.js`: the springs and easing both pages share
- `src/shaders.js`: all shaders; `src/gl.js`: WebGL2 helpers
- `src/heart.mjs`, `src/heartform.js`: the heart's shape and the textures made from it
- `tools/font/`: Homura Chancery, its public-domain original, and the script that makes one from the other
- `tools/bake-heart.mjs`: renders the home page heart (`public/heart-light.webp` and `public/heart-glyph.webp`) from the live shader. CSS tints it with the visitor's color. Run it after changing how hearts look, then build again.

`/enter` should be served without a redirect, since that is its canonical address. The build has both `enter.html` and `enter/index.html`, because hosts differ in which one they use for it.


Preview: `python3 -m http.server 4872 --bind 127.0.0.1 -d dist`
