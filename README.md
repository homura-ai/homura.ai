# homura.ai

Static site, no dependencies. `node build.mjs` writes it to `dist/`; `node build.mjs <folder>` writes a separate copy for testing, into a folder that is new, empty or an earlier build.

- `src/page.html`: the shell for both `/` and `/enter`
- `src/app.js`: page changes, history, the 15-second toast
- `src/fire.js`: the `/enter` scene: fluid simulation, hearts, cursor, embers, page transition, color panel (`PALETTES` holds the palettes)
- `src/motion.js`: the springs and easing both pages share
- `src/shaders.js`: all shaders; `src/gl.js`: WebGL2 helpers
- `src/heart.mjs`, `src/heartform.js`: the heart's shape and the textures made from it
- `tools/font/`: Homura Chancery, its public-domain original, and the script that makes one from the other
- `tools/bake-heart.mjs`: renders the home page heart (`public/heart-light.webp` and `public/heart-glyph.webp`) from the live shader. CSS tints it with the visitor's color. Run it after changing how hearts look, then build again.

Hosting: `/enter` should be served without a redirect, since that is its canonical address. The build has both `enter.html` and `enter/index.html`, because hosts differ in which one they use for it.

