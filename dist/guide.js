// The guide: everything there is to do by the fire, in words that fit a mouse or a finger. With reduced motion (calm)
// hearts keep still, so it leaves out what would move them.
export function guide(touch, calm) {
  const click = touch ? 'Tap' : 'Click';
  const parts = {
    'The fire': [
      [`${click} it`, 'It bursts, leaps up and burns higher, then slowly sinks back. Loose flames count too.'],
      !touch && ['Move through it', 'The flames are swept along with you.'],
    ],
    'The hearts': [
      [`${click} one`, calm ? 'It bursts into flame.' : 'It bursts into flame and draws the others in.'],
      !touch && ['Rest on one', 'Your burning cursor lights it in a moment.'],
      !calm && [touch ? 'Swipe them around' : 'Push them around', 'They float free and spread themselves out again. Only the one in the middle is tied.'],
      !calm && ['Hold the middle one', `Time stops for everything else. ${click} it and time runs on.`],
      !calm && ['Hold it again', 'Time runs backwards, faster and faster, all the way to the moment you came. What you undo stays undone.'],
      !calm && [`${click} the dark`, 'They all fall towards that spot. The fire and every heart pull them in too.'],
      !calm && ['Hold the dark', 'A black hole opens and swallows what comes near. Let go and it bursts.'],
      !calm && ['Flick across its edge', 'It spins. Flick again and it spins faster, with no limit.'],
      !calm && ['Drag one', 'It comes with you. Let go while moving and it flies on.'],
      !calm && ['Hold a small one', 'It takes off and the rest chase it, round and round, until you let go.'],
      ['Feed the fire', calm ? 'Every heart the flames reach catches.' : 'Every heart the flames reach catches, and its wind blows them about. Small ones burn out after a while.'],
    ],
    'Change the fire': [
      ['Pick colors', 'For the first fire, the second and the hearts, each on its own. Custom lets you mix them yourself.'],
      ['Gradual colors', 'Turn it off to see stripes.'],
      ['Let it die down', 'The fire sinks and every heart goes out.'],
    ],
    'Getting around': [
      ['Back', `To the first page. ${click} its heart to return.${calm ? '' : ' It spins too.'}`],
      !touch && ['Keyboard', `Tab goes from heart to heart and Enter clicks.${calm ? '' : ' Hold Enter and the heart takes off.'} Escape closes this.`],
    ],
  };
  return Object.entries(parts).map(([name, list]) => `<h2>${name}</h2><dl>${list.filter(Boolean).map(([what, then]) => `<dt>${what}</dt><dd>${then}</dd>`).join('')}</dl>`).join('');
}
