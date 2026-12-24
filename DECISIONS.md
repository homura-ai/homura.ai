# Decisions

- The background burns orange and violet at once, one from each half of the seven-stripe flag. Undo: set every `fire` in `DEPTH` (`src/fire.js`) to `'one'`.
- The page transition combines both ideas: the heart expands, its centre is black, then the fire starts. Undo: `runIris` in `src/app.js`.
- Flames are opaque, with a see-through switch in the panel. Undo: `clear` in `look` (`src/fire.js`).
- Small hearts light when the cursor touches them; the big one needs a click or the fire. Undo: the `pointerenter` line in `layout` (`src/fire.js`).
- The home page line under the heart is placeholder copy. Change it in `src/page.html` and `build.mjs`.
