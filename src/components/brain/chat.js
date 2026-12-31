/*
  What the two of them talk about at the last stop of the road, once you stay for a
  while: first with each other, then about you. The robot goes too far, he calls it
  back. All in good fun, and nothing that is not true: what it says about you is only
  the hour, and how long ago you last clicked.

  A line: [who, to whom, the sound of it (VOICE in sound.js), the words].
*/
const BOT = 'robot';
const HIM = 'host';
const YOU = 'you';

const hourly = ({ hour }) =>
  hour < 5 || hour > 22
    ? 'It is past bedtime where you are. Interesting choice.'
    : hour < 11
      ? 'Good morning! Is this your coffee break?'
      : hour < 18
        ? 'So, is this work? Or are we the break?'
        : 'Good evening! Nothing good on TV?';

const TALKS = [
  [
    [BOT, HIM, 'ask', 'Do you ever put that laptop down?'],
    [HIM, BOT, 'host', 'When the build is done.'],
    [BOT, YOU, 'hmm', 'So, no.'],
  ],
  [
    [HIM, BOT, 'host', 'Ha, fixed it. One bug less.'],
    [BOT, HIM, 'sneaky', 'And how many new ones?'],
    [HIM, BOT, 'host', 'Two. But small ones.'],
  ],
  [
    [BOT, HIM, 'ask', 'Why do developers love dark mode?'],
    [HIM, BOT, 'host', 'Go on.'],
    [BOT, YOU, 'happy', 'Because light attracts bugs!'],
    [HIM, BOT, 'host', 'I can still switch you off, you know.'],
  ],
  // now there is someone listening
  [
    [BOT, HIM, 'sneaky', 'Psst. They are still here.'],
    [HIM, BOT, 'host', 'Be nice. They might be hiring.'],
    [BOT, YOU, 'happy', 'Hello! You look like a wonderful boss.'],
  ],
  [
    [BOT, YOU, 'ask', hourly],
    [HIM, BOT, 'host', 'Says the one who never sleeps.'],
  ],
  [
    [BOT, HIM, 'ask', 'Arabic first means right to left?'],
    [HIM, BOT, 'host', 'Exactly.'],
    [BOT, YOU, 'happy', 'Finally, my moonwalk makes sense!'],
  ],
  // and it gets cheeky
  [
    [BOT, YOU, 'sneaky', ({ idle, touch }) => `${idle} seconds without a ${touch ? 'tap. Did your thumb' : 'click. Did your mouse'} fall asleep?`],
    [HIM, BOT, 'host', 'Maybe they are reading.'],
    [BOT, HIM, 'hmm', 'Reading what? The sign has nine words.'],
  ],
  [
    [BOT, YOU, 'sneaky', 'I have seen loading bars with more ambition.'],
    [HIM, BOT, 'host', 'Hey! That is a guest.'],
    [BOT, HIM, 'yes', 'A guest who does not blink. I checked.'],
  ],
  [
    [BOT, YOU, 'ask', 'Forty tabs open, right? And one is playing music.'],
    [HIM, YOU, 'host', 'Forty is fine. I have more.'],
    [BOT, YOU, 'sneaky', 'You two deserve each other.'],
  ],
  [
    [BOT, YOU, 'sneaky', 'I bet you click “remind me tomorrow” on every update.'],
    [HIM, BOT, 'host', 'Enough! They could still say no.'],
    [BOT, YOU, 'yes', 'Fine. You have excellent taste in websites.'],
  ],
  [
    [HIM, YOU, 'host', 'Sorry about the robot. I trained it myself.'],
    [BOT, YOU, 'happy', 'Hire my boss! The Contact page is one click away.'],
  ],
  [[BOT, YOU, 'sleepy', 'Still here? All right. I am out of jokes.']],
];
const AWAY = [
  [BOT, YOU, 'ask', 'And? Was the other tab nicer than us?'],
  [HIM, BOT, 'host', 'Let them live.'],
];

const FIRST = 2600; // ms of quiet before they begin,
const REPLY = 420; // before an answer,
const TOPIC = 3200; // and before the next thing

export function createChat() {
  let topic = 0;
  let line = 0;
  let talk = TALKS[0];
  let teased = false;
  let wait = FIRST;

  return {
    /* you went somewhere else: they drop it, and begin with something new next time */
    drop() {
      if (line > 0) {
        if (talk !== AWAY) topic++;
        line = 0;
      }
      talk = TALKS[topic];
      wait = FIRST;
    },
    /* you are back from another tab */
    back() {
      if (teased || topic === 0) return;
      teased = true;
      if (line > 0) topic++;
      talk = AWAY;
      line = 0;
      wait = 900;
    },
    /* after so many ms of quiet: the next line, or nothing yet */
    next(quiet, about) {
      if (!talk || quiet < wait) return null;
      const [who, to, voice, words] = talk[line++];
      wait = REPLY;
      if (line >= talk.length) {
        if (talk !== AWAY) topic++;
        talk = TALKS[topic];
        line = 0;
        wait = TOPIC;
      }
      return { who, to, voice, text: typeof words === 'function' ? words(about) : words };
    },
  };
}
