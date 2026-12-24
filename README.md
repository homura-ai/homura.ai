# homura.ai

Static site, no dependencies. `node build.mjs` writes it to `dist/`.

- `src/page.html`: the shell for both `/` and `/enter`
- `src/app.js`: page changes, history, the 15-second toast
- `src/burn.js`: the burning heart-shaped page transition
- `src/fire.js`: the `/enter` scene: fluid simulation, hearts, cursor, embers, color panel (`MODES` holds the palettes)
- `src/shaders.js`: all shaders; `src/gl.js`: WebGL2 helpers
- `src/heart.mjs`, `src/heartform.js`: the heart's shape and the textures made from it
- `tools/bake-heart.mjs`: renders `public/heart.webp`, the home page heart, from the live shader. Run it after changing how hearts look, then build again.

Preview: `python3 -m http.server 4872 --bind 127.0.0.1 -d dist`
