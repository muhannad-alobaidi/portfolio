/*
  What the robot says, in a small bubble over its head: a line that suits what it
  is doing, never the same one twice in a row, and the sound to go with it. The
  bubble itself is HTML (RobotTalk.jsx); Robot.jsx moves it along.
*/
import { useSyncExternalStore } from 'react';
import { sounds } from '../../utils/sound';

/* [the sound (VOICE in sound.js), ...lines] */
const LINES = {
  arrive: ['hello', 'Hi! You can pick me up.'],
  back: ['hello', 'I am back!', 'Did I miss anything?'],
  wave: ['hello', 'Hello!', 'Hi there!'],
  dance: ['happy', 'This is my song!', 'La la la!'],
  hop: ['happy', 'Boing!', 'Hop!'],
  stretch: ['sleepy', 'Aaah, much better.', 'Big stretch.'],
  watch: ['ask', 'What is he typing?', 'Let me read that.'],
  puzzle: ['hmm', 'Hmm. Is that a bug?', 'Where did that bracket go?'],
  point: ['ask', 'There! Line four!', 'Look, right there!'],
  told: ['yes', 'Told him.', 'You are welcome.'],
  offer: ['ask', 'Let me help!', 'My turn. Hands off!'],
  steer: ['effort', 'Left a bit...', 'Now over there...'],
  aim: ['hmm', 'Steady...', 'Almost...'],
  click: ['happy', 'Click!', 'And click!'],
  helped: ['yes', 'Fixed it for you.', 'You can have it back.'],
  nap: ['sleepy', 'Ooh, warm.', 'Just five minutes.'],
  woken: ['oops', 'I am awake! I am awake!'],
  rested: ['yes', 'Good nap.'],
  shove: ['sneaky', 'What does this do?', 'Just a little push.'],
  sneak: ['sneaky', 'Nobody is looking.', 'Shh.'],
  oops: ['oops', 'Oops.', 'Uh oh.'],
  shrug: ['hmm', 'It was like that already.', 'Gravity did it.'],
  borrow: ['sneaky', 'I will just borrow this.', 'He will not notice.'],
  type: ['yes', 'One second, typing.', 'Just one message.'],
  reply: ['happy', 'Ha! Good one.'],
  gawk: ['ask', 'Can I watch?'],
  aside: ['yes', 'I will wait here.'],
  excuse: ['yes', 'Oh! Excuse me.', 'Have a look, it is good.'],
  held: ['whee', 'Whoa!', 'Wheee!', 'Where are we going?'],
  high: ['happy', 'I can see everything!'],
  shaken: ['dizzy', 'Not so fast!'],
  jets: ['effort', 'Jets on!'],
  landed: ['phew', 'Phew.', 'Perfect landing.'],
  dizzy: ['dizzy', 'Everything is spinning.'],
  floor: ['ask', 'The desk looks big from here.'],
  climb: ['yes', 'Back to work.'],
  top: ['happy', 'Nice view up here.'],
  mess: ['oops', 'Oh. Right. My mess.'],
  order: ['yes', 'On it!', 'Yes, boss!'],
  lift: ['effort', 'Heavier than it looks.'],
  placed: ['happy', 'Good as new!', 'Nothing happened here.'],
  cv: ['yes', 'His CV? I know where it is.', 'One CV, coming up!'],
  dig: ['effort', 'It is in here somewhere...', 'Not this one. Not this one...'],
  found: ['happy', 'Found it!', 'Ta-da!'],
  crease: ['hmm', 'Express delivery...', 'Now the clever part...'],
  toss: ['whee', 'Catch!', 'Incoming!'],
  delivered: ['happy', 'Delivered! Hire him.', 'All yours. He is good!'],
  lap: ['whee', 'Watch this!', 'Wheee!'],
  poke: ['ask', 'Hey!', 'That tickles.'],
};

/* more of them, or others instead */
export const teach = lines => Object.assign(LINES, lines);

let now = null; // { id, text }
let id = 0;
let timer = 0;
const last = {};
const listeners = new Set();
const tell = next => {
  now = next;
  listeners.forEach(l => l());
};

export function say(what, seconds) {
  const [voice, ...lines] = LINES[what];
  const fresh = lines.filter(l => l !== last[what]);
  const text = fresh[(Math.random() * fresh.length) | 0] ?? lines[0];
  last[what] = text;
  speak(voice, text, seconds ?? 1.5 + text.length * 0.05);
}
/* a line of someone else's. `who`: robot | host (him, on the road); `to`: whom it is for */
export function speak(voice, text, seconds = 2 + text.length * 0.055, { who = 'robot', to } = {}) {
  sounds.speak(voice);
  clearTimeout(timer);
  timer = setTimeout(hush, seconds * 1000);
  tell({ id: ++id, text, who, to });
}
export function hush() {
  clearTimeout(timer);
  if (now) tell(null);
}
export const talking = () => !!now;
export const speaking = () => now;
export const useSpeech = () =>
  useSyncExternalStore(
    l => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => now
  );

/* the elements Robot.jsx moves: the bubble in the room and the one in the brain,
   and the button by the globe */
export const talk = { bubble: null, guide: null, order: null };
