# Decisions

- The fire is a real-time fluid simulation. The cel-shaded version is commit 5eccad9.
- The background burns orange and violet at once, one from each half of the seven-stripe flag. Undo: give `one` and `two` the same colors in `MODES` (`src/fire.js`).
- The page transition is a heart-shaped hole that burns open onto black, then the fire starts. Change it in `src/burn.js`.
- The purple hearts have no outline; the cursor's heart keeps one so its stripes stay readable. Undo: `solid: 1` in `render` (`src/fire.js`).
- Small hearts light when the cursor touches them; the big one needs a click or the fire. Undo: the `pointerenter` line in `layout` (`src/fire.js`).
- The home page text is Homura's own, split around the heart: first sentence above, second below. Change it in `src/page.html` and `build.mjs`.
