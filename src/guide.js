// The guide: what there is to do by the fire, in words that fit a mouse or a finger. Each line unfolds to say more. With
// reduced motion (calm) hearts keep still, so it leaves out what would move them.
export function guide(touch, calm) {
  const click = touch ? 'Tap' : 'Click';
  const first = [
    [`The fire is hungry. ${click} it.`, 'It bursts, leaps up and burns higher, then slowly sinks back over half a minute. Loose flames count too, wherever they have drifted.'],
    !calm && ['The hearts can spin. Swipe on their edges.', 'Your touch drags the surface along by friction: the further from the middle and the faster you go, the more a heart turns. Left alone, it sways upright.'],
    !calm && ['Drag the center heart to bounce the others around.', 'It is tied to the middle and goes back when you let go. The others float free and make way for it.'],
    calm ? [`${click} a heart to set it off.`, 'It bursts into flame.'] : [`${click} a heart to pull the others in.`, 'It bursts into flame and draws the others in, the far ones hardest. Then they drift apart again.'],
    !calm && ['Hold a small heart and see what it does.', 'It flares up and takes off, and the rest chase it, round and round the middle, until you let go.'],
    !calm && ['Hold the middle heart and see what happens.', `Time stops. Everything stands still, flames and all, but you can still move the hearts by hand. ${click} the middle heart and time runs on.`],
    !calm && ['Hold the dark and see what opens.', 'A black hole. It bends the light around it and draws in the air, the flames and the hearts. The air heats up until it glows. Whatever falls towards its edge slows down, reddens and goes dark. Let go and it all bursts out again.'],
  ];
  const extra = [
    !calm && ['Hold the middle heart twice and see what happens.', 'With time stopped, it runs backwards, faster and faster, as far as the moment you came. Let go to stop there. What you undo stays undone.'],
    !calm && [`${click} the dark to pull the hearts there.`, 'Every heart falls towards that spot, then drifts back.'],
    !calm && ['Drag a small heart and let it go.', 'You hold it at the very point you grab, and the rest swings along behind. Let go while moving and it flies on, still turning.'],
    !touch && ['Sweep through the fire.', 'The flames are swept along with you.'],
    !touch && ['Rest on a heart to light it.', 'Your cursor is a flame of its own. A moment on a heart is enough.'],
    ['The fire lights the hearts.', calm ? 'Every heart the flames reach catches. Small ones burn out after a while.' : 'Every heart the flames reach catches, and the fire’s wind blows them about. Small ones burn out after a while; the middle one keeps burning.'],
    ['Go back to the first page.', `Back is in the corner. ${click} the heart there to return.${calm ? '' : ' That heart spins too, and lights up the wall behind it.'}`],
    !touch && ['Use the keyboard.', `Tab goes from heart to heart and Enter clicks.${calm ? '' : ' Hold Enter and a small heart takes off, or the middle one stops time.'} Escape closes this.`],
  ];
  let n = 0;
  const entry = ([what, more]) => `<button type="button" aria-expanded="false" aria-controls="more${++n}">${what}</button><div id="more${n}" class="fold" inert><p>${more}</p></div>`;
  const list = (entries) => entries.filter(Boolean).map(entry).join('');
  return `${list(first)}<h2>Extra</h2>${list(extra)}`;
}
