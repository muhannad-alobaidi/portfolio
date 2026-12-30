/*
  Synthesised in the browser, so sound costs no download. Off until someone
  asks for it, and nothing is created before that.
*/
import { useSyncExternalStore } from 'react';

let ctx = null;
let master = null;
let noise = null;
let space = null;
let wind = null;
let windTone = null;
let swarm = null;
let swarmTone = null;
let swarmPan = null;
let on = false;
const listeners = new Set();

function build() {
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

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

  // now and then, a single note
  const drift = () => {
    if (on && !document.hidden) sounds.note(0.03);
    setTimeout(drift, 5000 + Math.random() * 9000);
  };
  setTimeout(drift, 3000);
}

export function setSound(next) {
  on = next;
  if (on && !ctx) build();
  if (ctx) {
    ctx.resume();
    master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, on ? 0.9 : 0.2);
  }
  listeners.forEach(l => l());
}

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

export const sounds = {
  note,
  // the bots: a shape falls into place, one of them is curious, or gives up
  settle: () => [293.66, 440, 659.26].forEach((f, i) => hum(f, f, 1.6, 0.016, i * 0.16)),
  curious: () => hum(440, 587.33, 0.9, 0.012),
  sorry: () => hum(587.33, 440, 1.1, 0.01),
  nudge: () => hum(220, 247, 1.2, 0.03),
  // the robot's life on the desk: a foot, a leap, a finger on glass, something
  // pushed along, something hitting the floor, and what cats do
  step: () => hum(150 + Math.random() * 30, 92, 0.1, 0.012),
  leap: () => glide(320, 760, 0.5, 0.05),
  tap: () => hum(1050 + Math.random() * 260, 1000, 0.07, 0.006),
  slide: s => glide(240, 180, s, 0.07),
  thud: force => {
    hum(118, 52, 0.32, 0.16 * force);
    hum(560, 505, 0.4, 0.025 * force, 0.01);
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
