# Decisions

- The fire is a real-time fluid simulation. The cel-shaded version is commit 5eccad9.
- The background burns orange and violet at once, one from each half of the seven-stripe flag. Undo: give `one` and `two` the same colors in `PALETTES` (`src/fire.js`).
- The page transition is a heart-shaped hole that burns open onto the live fire, and closes over it as an exact mirror on the way back, ending just outside the heart; the middle heart stays on screen throughout. Change it: `pass` in `src/fire.js` and `BURN` in `src/shaders.js`.
- Hearts light after a quarter second of contact with simulated flames or the cursor's own flame. Change it: the `h.warm` lines in `update` (`src/fire.js`).
- The home page text under the title is Homura's own. Change it in `src/page.html` and `build.mjs`.
- A heart is one shape in one color whose opacity fades outwards; burning hearts are a brighter color. Change it: `HEART_FS` (`src/shaders.js`).
- The picker sets the first fire, second fire and hearts' fire separately, from 15 palettes plus Custom; "Both" sets the first two together. Edit palettes in `PALETTES` (`src/fire.js`).
- Hearts and the 炎 are 95% opaque at the middle and thin outwards along one Gaussian falloff. Change it: `.95` and `exp` in `HEART_FS` (`src/shaders.js`), or the blur width `0.07` in `src/heartform.js`, then rerun `tools/bake-heart.mjs`.
- Fire colors blend gradually by default; the picker's "Gradual colors" switch turns stripes back on, in the fire, the swatches and the cursor heart. Change the default: `gradual` in `look` (`src/fire.js`).
- Text is sharp with a violet glow (`--halo` in `src/style.css`). Gradients and the transition's timing follow curves that are smooth in all derivatives (`smooth` in `build.mjs`, `glide` in `src/fire.js`).
- Fonts: Homura Chancery for all text, Yuji Boku for 炎. Homura Chancery is Black Chancery (Doug Miles and Earl Allen, public domain) with the lowercase and digits lowered to stand on the capitals' line; `tools/font/lower.py` makes it. It has one weight.
- Everything that fades or moves follows curves that are continuous in every derivative. Exceptions: stripe mode, letter shapes, and the fluid simulation's own forces.
- The 炎 fades from its middle more steeply than the heart, to 50% at the stroke tips. Its size and position are in `glyph` (`src/heartform.js`). Change the fade: `melt` in `HEART_FS` (`src/shaders.js`), then rerun `tools/bake-heart.mjs`.
- The hearts are light, not objects: fire passes straight through them and shows behind them (`clear` in `render`). They take their color from the Hearts palette, paler at rest than when lit, on both pages. A lit heart burns across its whole width, with no edge and nothing holding the flames in (`P.emit` in `simulate`).
- Hearts are placed, turned and scaled around their centre of mass, which is (50, 50) in `src/heart.mjs`. Their springs barely overshoot: change the damping in `settle` (`src/motion.js`).
- The burning cursor is on both pages, for a mouse only. On the home page the canvas draws nothing else and sleeps when the cursor is away (`rest` in `src/fire.js`). A browser that draws the page too slowly there, such as one without GPU drawing, gets the normal cursor back (`weak`).
- Nothing on screen changes in one step: colors, swatches, panel, toast, resizing and the first page load all ease. Exceptions: focus outlines and native color pickers.
