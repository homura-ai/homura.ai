# Decisions

- The fire is a real-time fluid simulation. The cel-shaded version is commit 5eccad9.
- The background burns orange and violet at once, one from each half of the seven-stripe flag. Undo: give `one` and `two` the same colors in `MODES` (`src/fire.js`).
- The page transition is a heart-shaped hole that burns open onto the live fire, and closes over it on the way back; the middle heart stays on screen throughout. Change it: `pass` in `src/fire.js` and `BURN` in `src/shaders.js`.
- Hearts light after a quarter second of contact with simulated flames or the cursor's own flame. Change it: the `h.warm` lines in `update` (`src/fire.js`).
- The home page text under the title is Homura's own. Change it in `src/page.html` and `build.mjs`.
- A heart is one shape in one color whose opacity fades outwards; burning hearts are a brighter color. Change it: `HEART_FS` (`src/shaders.js`).
- The picker has 14 palettes plus Yours. The hearts' own fire stays violet in all of them except Yours. Edit them in `MODES` (`src/fire.js`).
- Hearts and the 炎 are 94% opaque at the middle and thin outwards, so fire shows through towards the edge. Change it: `.94` and the `exp` falloff in `HEART_FS` (`src/shaders.js`), then rerun `tools/bake-heart.mjs`.
