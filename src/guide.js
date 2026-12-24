// The guide: everything there is to do by the fire, in words that fit a mouse or a finger.
export function guide(touch) {
  const click = touch ? 'Tap' : 'Click';
  const parts = {
    'The fire': [
      [`${click} it`, 'It bursts, leaps up and burns higher from then on. Loose flames count too.'],
      !touch && ['Move through it', 'The flames are swept along with you.'],
    ],
    'The hearts': [
      [`${click} one`, 'It bursts into flame and draws the others in.'],
      !touch && ['Rest on one', 'Your burning cursor lights it in a moment.'],
      [touch ? 'Swipe them around' : 'Push them around', 'They float free and spread themselves out again. Only the one in the middle is tied.'],
      ['Flick across its edge', 'It spins. Flick again and it spins faster, with no limit.'],
      ['Feed the fire', 'Every heart the flames reach catches.'],
    ],
    'Change the fire': [
      ['Pick colors', 'For the first fire, the second and the hearts, each on its own. Custom lets you mix them yourself.'],
      ['Gradual colors', 'Turn it off to see stripes.'],
      ['Let it die down', 'The fire sinks and every heart goes out.'],
    ],
    'Getting around': [
      ['Back', `To the first page. ${click} its heart to return. It spins too.`],
      !touch && ['Keyboard', 'Tab goes from heart to heart, Enter clicks, Escape closes this.'],
    ],
  };
  return Object.entries(parts).map(([name, list]) => `<h2>${name}</h2><dl>${list.filter(Boolean).map(([what, then]) => `<dt>${what}</dt><dd>${then}</dd>`).join('')}</dl>`).join('');
}
