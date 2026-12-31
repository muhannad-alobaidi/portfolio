/*
  Synthesised in the browser, so sound costs no download. On, unless it was
  turned off on an earlier visit. A browser only lets a page make sound after the
  first click, tap or key, so nothing is heard before that; what takes long to
  make is made earlier, or that click would freeze the page (prepare).
*/
import { useSyncExternalStore } from 'react';

let ctx = null; // not before it may be heard
let early = null; // the same one, waiting
let master = null;
let noise = null;
let space = null;
let wind = null;
let windTone = null;
let swarm = null;
let swarmTone = null;
let swarmPan = null;
let close = null;
const pours = [];
let on = true;
try {
  on = localStorage.getItem('sound') !== 'off';
} catch {
  // no storage, no memory
}
const listeners = new Set();

const RATE = 48000;
const makeNoise = () => {
  const out = new AudioBuffer({ length: RATE * 2, sampleRate: RATE });
  const data = out.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return out;
};

/* The slow parts, one at a time, whenever the page has a moment. */
const PARTS = [
  () => (early ||= new AudioContext()),
  () => (noise ||= makeNoise()),
  ...[0, 1, 2].map(i => () => (pours[i] ||= renderPour())),
];
const idle = window.requestIdleCallback || (f => setTimeout(f, 200));
function prepare(k = 0) {
  if (!on || ctx || k === PARTS.length) return;
  PARTS[k]();
  idle(() => prepare(k + 1), { timeout: 2000 });
}
if (document.readyState === 'complete') idle(() => prepare());
else window.addEventListener('load', () => idle(() => prepare()), { once: true });

function build() {
  PARTS.forEach(make => make()); // whatever is still missing
  ctx = early;
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  // a room to be in: everything soft goes through a long, dark echo
  const echo = ctx.createDelay(2);
  echo.delayTime.value = 0.62;
  const damp = ctx.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 1400;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.58;
  echo.connect(damp).connect(feedback).connect(echo);
  damp.connect(master);
  space = ctx.createGain();
  space.connect(master);
  space.connect(echo);

  // the pad: four slightly detuned pairs, each breathing at its own pace, so
  // the chord never sits still and never repeats
  const warm = ctx.createBiquadFilter();
  warm.type = 'lowpass';
  warm.frequency.value = 520;
  warm.connect(space);
  [73.42, 110, 164.81, 220].forEach((f, i) => {
    const voice = ctx.createGain();
    voice.gain.value = 0.026;
    voice.connect(warm);
    for (const detune of [-5, 5]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      o.detune.value = detune;
      o.connect(voice);
      o.start();
    }
    const breath = ctx.createOscillator();
    breath.frequency.value = 0.045 + i * 0.017;
    const depth = ctx.createGain();
    depth.gain.value = 0.02;
    breath.connect(depth).connect(voice.gain);
    breath.start();
  });

  // wind outside, louder and brighter while you travel (setWind)
  const air = ctx.createBufferSource();
  air.buffer = noise;
  air.loop = true;
  windTone = ctx.createBiquadFilter();
  windTone.type = 'bandpass';
  windTone.Q.value = 0.8;
  windTone.frequency.value = 240;
  wind = ctx.createGain();
  wind.gain.value = 0.02;
  air.connect(windTone).connect(wind).connect(master);
  air.start();

  // the nano bots: a breath of air with a far-off chord in it, heard only while
  // they travel (setSwarm)
  swarm = ctx.createGain();
  swarm.gain.value = 0;
  swarmPan = ctx.createStereoPanner();
  swarm.connect(swarmPan).connect(space);
  const rustle = ctx.createBufferSource();
  rustle.buffer = noise;
  rustle.loop = true;
  rustle.playbackRate.value = 0.7;
  swarmTone = ctx.createBiquadFilter();
  swarmTone.type = 'bandpass';
  swarmTone.Q.value = 1.6;
  swarmTone.frequency.value = 700;
  const hush = ctx.createGain();
  hush.gain.value = 0.3;
  rustle.connect(swarmTone).connect(hush).connect(swarm);
  rustle.start();
  [293.66, 440, 587.33, 659.26].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    const voice = ctx.createGain();
    voice.gain.value = 0.05;
    const shimmer = ctx.createOscillator();
    shimmer.frequency.value = 0.31 + i * 0.23;
    const depth = ctx.createGain();
    depth.gain.value = 0.04;
    shimmer.connect(depth).connect(voice.gain);
    o.connect(voice).connect(swarm);
    o.start();
    shimmer.start();
  });

  // right by your ear: no echo, and nothing sharp
  close = ctx.createBiquadFilter();
  close.type = 'lowpass';
  close.frequency.value = 5200;
  close.connect(master);

  // now and then, a single note
  const drift = () => {
    if (on && !document.hidden) sounds.note(0.03);
    setTimeout(drift, 5000 + Math.random() * 9000);
  };
  setTimeout(drift, 3000);
}

export function setSound(next) {
  on = next;
  try {
    localStorage.setItem('sound', on ? 'on' : 'off');
  } catch {
    // see above
  }
  play();
  listeners.forEach(l => l());
}

function play() {
  if (on && !ctx) build();
  if (ctx) {
    ctx.resume();
    master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, on ? 0.9 : 0.2);
  }
}

const FIRST = ['pointerdown', 'pointerup', 'keydown'];
function wake(e) {
  // the sound button speaks for itself
  if (e.target.closest?.('[aria-label="Sound"]')) return;
  // these two don't count as a go-ahead to the browser
  if (e.key === 'Escape' || (e.type === 'pointerdown' && e.pointerType !== 'mouse')) return;
  FIRST.forEach(type => window.removeEventListener(type, wake, true));
  if (!ctx) play();
}
FIRST.forEach(type => window.addEventListener(type, wake, true));

/* `speed` in sections per second, sign ignored. */
export function setWind(speed) {
  if (!on || !ctx) return;
  const v = Math.min(1, Math.abs(speed) / 1.6);
  wind.gain.setTargetAtTime(0.02 + v * 0.16, ctx.currentTime, 0.12);
  windTone.frequency.setTargetAtTime(240 + v * 620, ctx.currentTime, 0.15);
}

/* How much of the swarm is under way (0..1) and where it is, left to right
   (-1..1). It swells and dies down more slowly than the bots do. */
export function setSwarm(amount, x = 0) {
  if (!on || !ctx) return;
  const t = ctx.currentTime;
  swarm.gain.setTargetAtTime(amount * 0.22, t, amount > 0.05 ? 0.35 : 0.8);
  swarmTone.frequency.setTargetAtTime(700 + amount * 900, t, 0.5);
  swarmPan.pan.setTargetAtTime(x * 0.6, t, 0.4);
}

document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend();
  else if (on) ctx.resume();
});

/* A band of noise gliding from one pitch to another, with a faint tone in it. */
function glide(from, to, seconds, volume) {
  if (!on || !ctx) return;
  const t = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + seconds * 0.35);
  gain.gain.linearRampToValueAtTime(0, t + seconds);
  gain.connect(space);

  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = 7;
  band.frequency.setValueAtTime(from, t);
  band.frequency.exponentialRampToValueAtTime(to, t + seconds);
  src.connect(band).connect(gain);

  const tone = ctx.createOscillator();
  const toneGain = ctx.createGain();
  toneGain.gain.value = 0.06;
  tone.frequency.setValueAtTime(from / 2, t);
  tone.frequency.exponentialRampToValueAtTime(to / 2, t + seconds);
  tone.connect(toneGain).connect(gain);

  src.start(t);
  tone.start(t);
  src.stop(t + seconds);
  tone.stop(t + seconds);
}

/* A soft struck note from a scale with no wrong notes in it. */
const SCALE = [440, 493.88, 587.33, 659.26, 880, 987.77];
function note(volume = 0.045) {
  if (!on || !ctx) return;
  const t = ctx.currentTime;
  const f = SCALE[(Math.random() * SCALE.length) | 0];
  for (const [mul, vol] of [[1, 1], [2.01, 0.18]]) {
    const o = ctx.createOscillator();
    o.frequency.value = f * mul;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume * vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    o.connect(g).connect(space);
    o.start(t);
    o.stop(t + 2.7);
  }
}

/* A tone with no edge to it: swells up, slides if asked to, fades away. */
function hum(from, to, seconds, volume, delay = 0) {
  if (!on || !ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + seconds * 0.6);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + seconds * 0.3);
  g.gain.setTargetAtTime(0, t + seconds * 0.3, seconds * 0.22);
  o.connect(g).connect(space);
  o.start(t);
  o.stop(t + seconds * 1.6);
}

/*
  The swarm falling into place, up close: a couple of hundred small beads
  clicking home one after the other, from left to right as the shape fills.
  Rendered once, two seconds long, and played back at the pace that is needed.
*/
const POUR = 2;
function renderPour() {
  const rate = RATE;
  const out = new AudioBuffer({ numberOfChannels: 2, length: rate * (POUR + 0.2), sampleRate: rate });
  const sides = [out.getChannelData(0), out.getChannelData(1)];
  const COUNT = 210;
  for (let i = 0; i < COUNT; i++) {
    const u = (i + Math.random()) / COUNT;
    const start = Math.floor(POUR * u ** 0.85 * rate);
    const ring = (0.004 + Math.random() * 0.009) * rate; // samples
    const w = ((1300 + Math.random() * 1500 + u * 700) * Math.PI * 2) / rate;
    const loud = (0.12 + 0.88 * Math.random() ** 2.5) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u * 1.05)));
    const pan = Math.min(1, Math.max(0, u * 0.8 + 0.1 + (Math.random() - 0.5) * 0.4)) * (Math.PI / 2);
    const left = Math.cos(pan) * loud * 0.4;
    const right = Math.sin(pan) * loud * 0.4;
    for (let k = 0; k < ring * 7 && start + k < out.length; k++) {
      const v =
        Math.min(1, k / 14) *
        (Math.sin(w * k) * Math.exp(-k / ring) +
          0.4 * Math.sin(w * 2.76 * k) * Math.exp(-k / (ring * 0.4)) +
          0.3 * (Math.random() * 2 - 1) * Math.exp(-k / (rate * 0.0012)));
      sides[0][start + k] += v * left;
      sides[1][start + k] += v * right;
    }
  }
  return out;
}

/* A dry knock: a pitch that drops as it dies. */
function knock(from, to, seconds, volume, delay = 0) {
  if (!on || !ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + seconds * 0.5);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  o.connect(g).connect(close);
  o.start(t);
  o.stop(t + seconds + 0.02);
}

/* Paper: a dry, uneven hiss. */
function rustle(seconds, volume) {
  if (!on || !ctx) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = 0.9;
  band.frequency.value = 2600 + Math.random() * 900;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  const bits = Math.ceil(seconds / 0.045);
  for (let i = 1; i < bits; i++)
    g.gain.linearRampToValueAtTime(
      volume * Math.sin((i / bits) * Math.PI) * (0.25 + 0.75 * Math.random()),
      t + (i / bits) * seconds
    );
  g.gain.linearRampToValueAtTime(0, t + seconds);
  src.connect(band).connect(g).connect(close);
  src.start(t, Math.random());
  src.stop(t + seconds);
}

/* Beads for that many seconds, `x` from left to right (-1..1), and a soft lock
   at the end. Returns a way to call it off. */
function pour(seconds, x = 0) {
  if (!on || !ctx) return null;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = pours[(Math.random() * pours.length) | 0];
  src.playbackRate.value = Math.min(1.35, Math.max(0.75, POUR / seconds));
  const g = ctx.createGain();
  g.gain.value = 0.3;
  const pan = ctx.createStereoPanner();
  pan.pan.value = x * 0.5;
  src.connect(g).connect(pan).connect(close);
  src.start(t);
  const lock = setTimeout(() => {
    knock(196, 92, 0.16, 0.2);
    knock(830, 610, 0.035, 0.05);
    for (const [i, f] of [293.66, 440, 587.33].entries()) hum(f, f, 1.5, 0.009, 0.05 + i * 0.07);
  }, seconds * 1000);
  return () => {
    clearTimeout(lock);
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    src.stop(ctx.currentTime + 0.8);
  };
}

/* What the robot says, without words: [from, to, seconds] a syllable, in Hz. */
const VOICE = {
  hello: [[520, 660, 0.11], [700, 900, 0.17]],
  ask: [[470, 510, 0.1], [560, 840, 0.2]],
  yes: [[650, 670, 0.07], [880, 900, 0.13]],
  happy: [[590, 660, 0.09], [740, 790, 0.09], [880, 1050, 0.18]],
  hmm: [[350, 320, 0.2], [330, 370, 0.22]],
  sneaky: [[420, 410, 0.05], [380, 370, 0.05], [420, 440, 0.08]],
  oops: [[640, 450, 0.15], [430, 290, 0.26]],
  effort: [[250, 350, 0.42]],
  sleepy: [[430, 250, 0.55]],
  whee: [[480, 1020, 0.32], [1000, 760, 0.28]],
  phew: [[720, 340, 0.42]],
  // a person, and so lower
  host: [[205, 235, 0.09], [240, 205, 0.1], [190, 225, 0.13]],
  dizzy: [[600, 420, 0.2], [420, 580, 0.2], [560, 380, 0.24], [380, 450, 0.2]],
};
let spoke = 0;
function speak(kind) {
  if (!on || !ctx || !VOICE[kind]) return;
  // one thing at a time
  if (ctx.currentTime - spoke < 0.4) return;
  spoke = ctx.currentTime;
  let t = ctx.currentTime + 0.02;
  const key = 0.96 + Math.random() * 0.08;
  // a small round mouth
  const mouth = ctx.createBiquadFilter();
  mouth.type = 'lowpass';
  mouth.Q.value = 2.5;
  mouth.connect(close);
  const far = ctx.createGain();
  far.gain.value = 0.25;
  mouth.connect(far).connect(space);
  for (const [from, to, seconds] of VOICE[kind]) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(from * key, t);
    o.frequency.exponentialRampToValueAtTime(to * key, t + seconds);
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 13;
    const depth = ctx.createGain();
    depth.gain.value = 9;
    wobble.connect(depth).connect(o.frequency);
    mouth.frequency.setTargetAtTime(1900, t, 0.03);
    mouth.frequency.setTargetAtTime(900, t + seconds * 0.6, 0.05);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.022);
    g.gain.setTargetAtTime(0, t + seconds * 0.75, seconds * 0.16);
    o.connect(g).connect(mouth);
    for (const n of [o, wobble]) {
      n.start(t);
      n.stop(t + seconds * 1.7);
    }
    t += seconds + 0.035;
  }
}

export const sounds = {
  pour,
  speak,
  // picked up by the head, and put down again
  grab: () => {
    knock(420, 700, 0.09, 0.06);
    glide(420, 900, 0.3, 0.04);
  },
  plop: force => {
    knock(210, 88, 0.17, 0.1 + 0.12 * force);
    knock(700, 480, 0.04, 0.03);
  },
  jet: s => glide(260, 190, s, 0.16),
  clink: () => {
    knock(1180, 1120, 0.09, 0.03);
    knock(240, 130, 0.13, 0.1);
  },
  note,
  // the bots: a shape falls into place, one of them is curious, or gives up
  settle: () => [293.66, 440, 659.26].forEach((f, i) => hum(f, f, 1.6, 0.016, i * 0.16)),
  curious: () => hum(440, 587.33, 0.9, 0.012),
  // a phone, in the next room
  ring: () => {
    for (let i = 0; i < 8; i++) hum(i % 2 ? 880 : 740, i % 2 ? 880 : 740, 0.16, 0.012, i * 0.1);
  },
  sorry: () => hum(587.33, 440, 1.1, 0.01),
  nudge: () => hum(220, 247, 1.2, 0.03),
  // the robot's life on the desk: a foot, a leap, a finger on glass, something
  // pushed along, something hitting the floor, and what cats do
  step: () => hum(150 + Math.random() * 30, 92, 0.1, 0.012),
  leap: () => glide(320, 760, 0.5, 0.05),
  tap: () => hum(1050 + Math.random() * 260, 1000, 0.07, 0.006),
  click: () => {
    knock(1900, 1500, 0.025, 0.05);
    knock(2300, 1900, 0.02, 0.03, 0.07);
  },
  // paper: handled, folded, thrown, and safely arrived
  rustle,
  crease: () => {
    rustle(0.16, 0.13);
    knock(900, 420, 0.05, 0.03, 0.12);
  },
  whoosh: () => glide(420, 1500, 0.9, 0.16),
  received: () => [587.33, 880].forEach((f, i) => hum(f, f, 1.1, 0.03, i * 0.13)),
  slide: s => glide(240, 180, s, 0.07),
  thud: force => {
    hum(118, 52, 0.32, 0.16 * force);
    hum(560, 505, 0.4, 0.025 * force, 0.01);
  },
  // Christmas: a small bell, a lid coming off, a firework far away, and a snowball
  bell: (f, volume = 0.05) => {
    for (const [mul, vol, s] of [[1, 1, 1.5], [2.76, 0.3, 0.5], [5.4, 0.12, 0.22]]) knock(f * mul, f * mul, s, volume * vol);
  },
  pop: () => {
    knock(320, 900, 0.09, 0.16);
    rustle(0.5, 0.09);
  },
  burst: () => {
    hum(90, 42, 0.7, 0.2);
    glide(1800, 500, 1.3, 0.12);
    rustle(1.4, 0.05);
  },
  bark: () => {
    knock(620, 330, 0.11, 0.14);
    setTimeout(() => knock(700, 360, 0.12, 0.12), 170);
  },
  splat: () => {
    knock(260, 70, 0.16, 0.24);
    rustle(0.35, 0.22);
  },
  purr: () => {
    for (let i = 0; i < 14; i++) hum(64, 56, 0.07, 0.03 * Math.sin(((i + 1) / 15) * Math.PI), i * 0.085);
  },
  build: s => glide(120, 900, s, 0.35),
  scan: s => glide(300, 2600, s, 0.4),
  unscan: s => glide(2600, 300, s, 0.4),
  lift: () => glide(180, 1200, 1.6, 0.3),
  drop: () => glide(1200, 180, 1.2, 0.25),
};

export const useSound = () =>
  useSyncExternalStore(
    l => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => on
  );
