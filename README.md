# homura.ai

Static site, no dependencies. `node build.mjs` writes it to `dist/`.

- `src/page.html`: the shell for both `/` and `/enter`
- `src/app.js`: page transitions, history, the 15-second toast
- `src/fire.js`: the WebGL2 fire, hearts, cursor and color panel (`MODES` holds the palettes, `DEPTH` the rows of flame)
- `src/heart.mjs`: the heart drawing, shared by the SVG and the textures

Preview: `python3 -m http.server 4872 --bind 127.0.0.1 -d dist`
