# Decisions

- The fire is a real-time fluid simulation. The cel-shaded version is commit 5eccad9.
- The background burns orange and violet at once, one from each half of the seven-stripe flag. Undo: give `one` and `two` the same colors in `MODES` (`src/fire.js`).
- The page transition is a heart-shaped hole that burns open onto black, then the fire starts. Change it in `src/burn.js`.
- The purple hearts have no outline; the cursor's heart keeps one so its stripes stay readable. Undo: `solid: 1` in `render` (`src/fire.js`).
- Hearts light only after simulated flames have touched them for a moment, including the cursor's own flame (under a second on a small heart, about 2 seconds on the big one). Change it: the `h.warm` lines in `update` (`src/fire.js`).
- The home page text under the title is Homura's own. Change it in `src/page.html` and `build.mjs`.
- Hearts glow brightly unlit and brighter still when burning. Change it: `mix(0.6, 1.7, …)` in `render` (`src/fire.js`).
- The picker has 14 palettes plus Yours. The hearts' own fire stays violet in all of them except Yours. Edit them in `MODES` (`src/fire.js`).
