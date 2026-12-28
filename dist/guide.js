// The hints about what there is to do, by the name learn() in motion.js knows each by. The guide opens with the same words.
export const tips = (touch) => {
  const click = touch ? 'Tap' : 'Click';
  return {
    spin: 'The heart can spin. Flick its edge.',
    drag: 'Drag a heart and let it go.',
    fire: `${click} the fire to feed it.`,
    heart: `${click} a heart and the rest fall in.`,
    fly: 'Hold a small heart and watch it fly.',
    stop: 'Hold the middle heart and see what happens.',
    dark: `${click} the dark to pull them there.`,
    hole: 'Hold the dark and see what opens.',
    sweep: touch ? null : 'Sweep through the fire.',
  };
};
export const BACK = 'Hold it again and see what happens.';

// The guide: everything there is to do by the fire, in words that fit a mouse or a finger. Each line unfolds to say more.
// With reduced motion (calm) hearts keep still, so it leaves out what would move them.
export function guide(touch, calm) {
  const click = touch ? 'Tap' : 'Click', tip = tips(touch);
  const parts = {
    'The fire': [
      [tip.fire, 'It bursts, leaps up and burns higher, then slowly sinks back over half a minute. Loose flames count too, wherever they have drifted.'],
      !touch && [tip.sweep, 'The flames are swept along with you.'],
      ['The fire lights the hearts.', calm ? 'Every heart the flames reach catches. Small ones burn out after a while.' : 'Every heart the flames reach catches, and the fire’s wind blows them about. Small ones burn out after a while; the middle one keeps burning.'],
    ],
    'The hearts': [
      [calm ? `${click} a heart to set it off.` : tip.heart, calm ? 'It bursts into flame.' : 'It bursts into flame and draws the others in, the far ones hardest. Then they drift apart again.'],
      !touch && ['Rest on a heart to light it.', 'Your cursor is a flame of its own. A moment on a heart is enough.'],
      !calm && [`${touch ? 'Swipe' : 'Push'} the hearts around.`, 'They float free and spread themselves out again. Only the one in the middle is tied.'],
      !calm && [tip.spin, 'Your touch drags its surface along by friction: the further from its middle and the faster you go, the more it turns. Left alone, it sways upright.'],
      !calm && [tip.drag, 'You hold it at the very point you grab, and the rest swings along behind. Let go while moving and it flies on, still turning.'],
      !calm && [tip.fly, 'It flares up and takes off, and the rest chase it, round and round the middle, until you let go.'],
    ],
    ...(!calm && { 'Time and the dark': [
      [tip.stop, `Everything else stands still, flames and all, but you can still move the hearts by hand. ${click} the middle heart and time runs on.`],
      [BACK, 'While time stands still, hold the middle heart once more. Time runs backwards, faster and faster, as far as the moment you came. Let go to stop there. What you undo stays undone.'],
      [tip.dark, 'Every heart falls towards that spot, then drifts back.'],
      [tip.hole, 'A black hole. It bends the light around it and draws in the air, the flames and the hearts. The air heats up until it glows. Whatever falls towards its edge slows down, reddens and goes dark. Let go and it all bursts out again.'],
    ] }),
    'Change the fire': [
      ['Pick your colors.', 'Choose them for the first fire, the second and the hearts, each on its own. Custom lets you mix them yourself.'],
      ['Turn off gradual colors for stripes.', 'Each color then keeps to its own band.'],
      ['Let it die down.', 'The fire sinks and every heart goes out.'],
    ],
    'Getting around': [
      ['Go back to the first page.', `Back is in the corner. ${click} the heart there to return.${calm ? '' : ' That heart spins too.'}`],
      !touch && ['Use the keyboard.', `Tab goes from heart to heart and Enter clicks.${calm ? '' : ' Hold Enter and a small heart takes off, or the middle one stops time.'} Escape closes this.`],
    ],
  };
  let n = 0;
  const entry = ([what, more]) => `<button type="button" aria-expanded="false" aria-controls="more${++n}">${what}</button><div id="more${n}" class="fold" inert><p>${more}</p></div>`;
  return Object.entries(parts).map(([name, list]) => `<h2>${name}</h2>${list.filter(Boolean).map(entry).join('')}`).join('');
}
