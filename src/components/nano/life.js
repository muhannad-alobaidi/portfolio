/*
  What the robot gets up to in the room once it has landed: it wanders about the
  desk, reads over his shoulder, takes over his mouse, naps on the laptop, pushes the globe off the
  cabinet (and gets it back, if told to) and borrows his phone. The visitor can
  also pick it up and put it down somewhere else (hold.js).

  Every one of these is a script: a generator that gives up control once a frame
  and gets the seconds since the last one back. It reads from top to bottom, and
  can be dropped at any point, which is what happens when the visitor opens the
  phone or scrolls away.

  `me` is the robot as Robot.jsx keeps it: { pos, yaw }, plus what is set here.
*/
import * as THREE from 'three';
import { getStage, mouseProp as mouse, phoneProp, setStage } from '../../utils/stage';
import { sounds } from '../../utils/sound';
import { deliverCv } from '../../utils/cv';
import { season } from '../../utils/season';
import { FLOOR, below, carried, open, over } from './hold';
import { land, play } from './mascot';
import { nano } from './nano';
import { say } from './speech';

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;

/* ── where it can walk ─────────────────────────────────────────────────── */
const DESK = 2.62;
const CABINET = 2.11;
const LAPTOP = 2.678;
const PLACES = {
  left: [-1.97, DESK, 3.9],
  back: [-0.2, DESK, 3.93], // behind the monitor
  right: [1.6, DESK, 3.85],
  lounge: [1.85, DESK, 3.55], // room to sit down
  alley: [-1.97, DESK, 2.95], // between the monitor and the paper tray
  pad: [-1.62, DESK, 2.42],
  mouse: [-1.5, DESK, 1.5], // beside it, where his hand would come from
  laptop: [-2.232, LAPTOP, 1.893],
  gap: [1.62, DESK, 2.78], // between the monitor and the cable hole
  watch: [1.1, DESK, 2.48],
  phone: [1.74, DESK, 2.47],
  outer: [2.5, DESK, 3.5],
  side: [2.52, DESK, 2.3],
  brink: [2.42, DESK, 1.55],
  cabinet: [2.12, CABINET, 1.0],
  globe: [2.11, CABINET, 0.745],
};
const PATHS =
  'left-back back-right right-lounge lounge-outer lounge-gap left-alley alley-pad pad-laptop pad-mouse right-gap gap-watch gap-phone watch-phone outer-side side-brink brink-cabinet cabinet-globe';
const places = Object.fromEntries(
  Object.entries(PLACES).map(([name, at]) => [name, new THREE.Vector3(...at)])
);
const next = {};
for (const path of PATHS.split(' ')) {
  const [a, b] = path.split('-');
  (next[a] ??= []).push(b);
  (next[b] ??= []).push(a);
}

/* the way from one place to another, without the first */
function route(from, to) {
  const came = { [from]: null };
  const queue = [from];
  while (queue.length && !(to in came)) {
    const here = queue.shift();
    for (const n of next[here]) if (!(n in came)) (came[n] = here), queue.push(n);
  }
  const way = [];
  for (let n = to; n !== from; n = came[n]) way.unshift(n);
  return way;
}
function distance(from, to) {
  let at = from;
  return route(from, to).reduce((sum, n) => sum + places[at].distanceTo(places[(at = n)]), 0);
}

/* ── what it does, and from which side (x, z) that is best seen ────────── */
const ACTS = {
  shove: { at: 'globe', side: [0.95, -0.3] },
  text: { at: 'phone', side: [0.8, 0.6] },
  watch: { at: 'watch', side: [0.6, -0.8] },
  help: { at: 'pad', near: [mouse.home.x, DESK, mouse.home.z], side: [-0.65, -0.75] },
  nap: { at: 'laptop', side: [-0.2, -0.98] },
  wander: { at: 'back', side: [0, 1] },
};

/* what it can be told to do (BotCommands.jsx), and the side to see that from: the
   camera goes there by itself, unless the visitor is turning the room */
const COMMANDS = {
  cv: [-0.62, 0.78],
  help: ACTS.help.side,
  watch: ACTS.watch.side,
  text: ACTS.text.side,
  shove: ACTS.shove.side,
  fetch: ACTS.shove.side,
  nap: ACTS.nap.side,
  dance: null,
  lap: null,
};
const TRAY = new THREE.Vector3(-2.52, 3.22, 3.42); // on his papers, head over the middle

const PACE = 0.85; // units a second
const STEP = 0.36; // that its legs reach
const SCREEN = new THREE.Vector3(-0.19, 3.81, 3.03);
const HIS_FACE = new THREE.Vector3(0, 4.55, 0.1);
const BEHIND = 0.5; // from the middle of the mouse to its own, pushing it
const ON_LAPTOP = 0.82; // lying along it, face to the open side
/* the phone in its hands, in the frame of its body: glass towards its face */
const HAND = {
  pos: new THREE.Vector3(0, 0.23, 0.37),
  quat: new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(
      new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(0, 0.69, 0.724),
      new THREE.Vector3(0, 0.724, -0.69)
    )
  ),
};

/* and the globe, held in both arms */
const HUG = new THREE.Vector3(0, 0.1, 0.44);
/* the way round the desk in the air, clear of it, the monitor and him */
const LAP = { x: -0.2, z: 1.6, rx: 4.5, rz: 4.1 };
const lapAngle = v => Math.atan2((v.x - LAP.x) / LAP.rx, (v.z - LAP.z) / LAP.rz);

const shortest = a => Math.atan2(Math.sin(a), Math.cos(a));
const any = list => list[(Math.random() * list.length) | 0];

/* `globe()` is the one from globe.js, or null; `controls()` the camera's; `paper`
   the CV from paper.js. */
/* `calm`: it does nothing unless it is asked to */
export function createLife({ me, bot, camera, controls, globe, paper, calm }) {
  let job = null;
  let name = null;
  let last = null;
  let times = {};
  let at = null; // the place it is at, or came from
  let towards = null; // the one it is on its way to
  let busy = false; // in the air: not a moment to change its mind
  let grip = 0; // how far the phone is from its holder to its hands
  let poked = false;
  let idle = false;
  let wanted = false; // told to get the globe
  let asked = null; // told to do something else, as soon as it can
  let view = null; // the heading the camera is on its way to
  let swing = 0;
  let held = null; // the controls we know when the visitor takes
  let hug = 0; // how far that is into its arms
  let hugging = false;
  let shaken = 0;
  const ahead = new THREE.Vector3();
  const hand = new THREE.Vector3();
  const turned = new THREE.Quaternion();

  /* ── verbs ── */
  function* wait(seconds) {
    for (let t = 0; t < seconds; ) t += yield;
  }
  const pace = (v, dt) => {
    const was = Math.floor(bot.now.stride / Math.PI);
    bot.now.stride += (v * dt * Math.PI) / STEP;
    if (Math.floor(bot.now.stride / Math.PI) !== was) sounds.step();
  };
  function* turnTo(yaw) {
    let rate = 0;
    for (;;) {
      const off = shortest(yaw - me.yaw);
      if (Math.abs(off) < 0.03) return;
      const dt = yield;
      rate = damp(rate, clamp(off * 5, -3, 3), 9, dt);
      me.yaw += rate * dt;
      me.going = clamp(Math.abs(rate) * 0.3, 0, 0.5);
      pace(Math.abs(rate) * 0.22, dt);
    }
  }
  const towardsYaw = v => Math.atan2(v.x - me.pos.x, v.z - me.pos.z);
  function* stroll(to, stop) {
    let v = 0;
    const glance = Math.random() < 0.35;
    for (;;) {
      const x = to.x - me.pos.x;
      const z = to.z - me.pos.z;
      const d = Math.hypot(x, z);
      if (d < (stop ? 0.015 : 0.16)) return;
      const dt = yield;
      // turns as it goes, and hardly moves until it faces the right way
      const off = shortest(Math.atan2(x, z) - me.yaw);
      me.yaw += clamp(off * (1 - Math.exp(-6 * dt)), -3.2 * dt, 3.2 * dt);
      const want = PACE * Math.max(0, Math.cos(off)) ** 3 * (stop ? Math.min(1, d * 4 + 0.12) : 1);
      v = damp(v, want, 7, dt);
      const step = Math.min(d, v * dt);
      me.pos.x += (x / d) * step;
      me.pos.z += (z / d) * step;
      me.pos.y = damp(me.pos.y, to.y, 9, dt); // the laptop is a small step up
      me.floor = to.y;
      me.going = Math.max(v / PACE, clamp(Math.abs(off) * 0.4, 0, 0.4));
      pace(Math.max(v, Math.abs(off) * 0.2), dt);
      me.gaze = glance ? null : ahead.set(x / d, 0, z / d).multiplyScalar(2).add(me.pos).setY(me.pos.y + 0.5);
    }
  }
  /* on its jets, from one height to another */
  function* leap(to) {
    yield* turnTo(towardsYaw(to));
    bot.now.sink = 1.8;
    yield* wait(0.18);
    busy = true;
    sounds.leap();
    const from = me.pos.clone();
    const takes = 0.55 + from.distanceTo(to) * 0.18;
    const high = 0.34 + Math.max(0, to.y - from.y) * 0.2;
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + (yield) / takes);
      me.pos.lerpVectors(from, to, t * t * (3 - 2 * t));
      me.pos.y = lerp(from.y, to.y, t) + high * 4 * t * (1 - t);
      me.floor = t < 0.5 ? from.y : to.y;
      me.jet = 0.8 * (1 - smoothstep(t, 0.75, 1));
    }
    me.jet = 0;
    busy = false;
    land(bot);
    sounds.step();
  }
  function* walk(to) {
    if (!at) yield* rejoin();
    me.form = grip ? 'carry' : 'stand';
    const way = route(at, to);
    // it had set out for somewhere else, or strayed: first back to the path
    if (towards ? towards !== way[0] : me.pos.distanceTo(places[at]) > 0.3) way.unshift(at);
    for (const [i, n] of way.entries()) {
      towards = n;
      const place = places[n];
      if (Math.abs(place.y - me.pos.y) > 0.15) yield* leap(place);
      else {
        const then = way[i + 1];
        const jump = then && Math.abs(places[then].y - place.y) > 0.15;
        yield* stroll(place, !then || jump);
      }
      at = n;
      towards = null;
    }
    me.gaze = null;
  }
  const you = () => towardsYaw(camera.position);
  const level = v => Math.abs(v.y - me.pos.y) < 0.2;
  /* wherever it is: the nearest place it knows how to go on from */
  const nearby = () =>
    Object.keys(places)
      .filter(n => level(places[n]) && open(me.pos, places[n]))
      .sort((a, b) => places[a].distanceTo(me.pos) - places[b].distanceTo(me.pos))[0];
  const closest = () =>
    Object.keys(places)
      .filter(n => n !== 'laptop' && n !== 'globe')
      .sort((a, b) => places[a].distanceTo(me.pos) - places[b].distanceTo(me.pos))[0];

  /* through the air and round the desk, on its jets */
  function* fly(to, form = 'fly', lap = false) {
    const from = me.pos.clone();
    const cruise = Math.max(3.7, from.y + 0.9, to.y + 0.9);
    const points = [from, from.clone().setY(Math.min(cruise, from.y + 0.8))];
    const a0 = lapAngle(from);
    let turn = shortest(lapAngle(to) - a0);
    if (lap) turn += (turn < 0 ? -1 : 1) * Math.PI * 2;
    const steps = Math.max(1, Math.round(Math.abs(turn) / 0.5));
    // straight over if it is close by and nothing is in the way
    if (from.distanceTo(to) > 1.6 || Math.abs(turn) > 0.5)
      for (let i = 0; i <= steps; i++) {
        const a = a0 + (turn * i) / steps;
        points.push(new THREE.Vector3(LAP.x + Math.sin(a) * LAP.rx, cruise, LAP.z + Math.cos(a) * LAP.rz));
      }
    points.push(to.clone().setY(to.y + 0.75), to.clone());
    const path = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const takes = clamp(path.getLength() / (lap ? 3.9 : 3.1), 1.4, lap ? 9 : 5.5);
    bot.now.sink = 1.8;
    yield* wait(0.2);
    busy = true;
    sounds.leap();
    me.form = form;
    me.gaze = null;
    const way = new THREE.Vector3();
    for (let t = 0; t < 1; ) {
      const dt = yield;
      t = Math.min(1, t + dt / takes);
      const k = lerp(t, t * t * (3 - 2 * t), 0.9);
      path.getPointAt(k, me.pos);
      path.getTangentAt(k, way);
      if (Math.hypot(way.x, way.z) > 0.3)
        me.yaw += shortest(Math.atan2(way.x, way.z) - me.yaw) * (1 - Math.exp(-5 * dt));
      me.floor = below(me.pos.x, me.pos.y, me.pos.z, false).y;
      if (k > 0.93 && form === 'fly') me.form = 'stand';
      me.jet = k < 0.97 ? 0.85 : 0.4;
      me.trail = k < 0.93;
    }
    me.trail = false;
    me.jet = 0;
    me.pos.copy(to);
    me.floor = to.y;
    busy = false;
    land(bot);
    sounds.plop(0.3);
  }
  /* a jump that ends in another pose, facing another way */
  function* vault(to, yaw, form, seconds) {
    bot.now.sink = 1.8;
    yield* wait(0.16);
    busy = true;
    sounds.leap();
    const from = me.pos.clone();
    const turn = shortest(yaw - me.yaw);
    const was = me.yaw;
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + (yield) / seconds);
      if (t > 0.25) me.form = form;
      const k = t * t * (3 - 2 * t);
      me.pos.lerpVectors(from, to, k);
      me.pos.y += 0.75 * 4 * t * (1 - t);
      me.yaw = was + turn * k;
      me.floor = t < 0.5 ? from.y : to.y;
      me.jet = 0.7 * (1 - smoothstep(t, 0.5, 0.8));
    }
    me.jet = 0;
    busy = false;
  }
  /* back to a place it knows, however it got here */
  function* rejoin() {
    if (at) return;
    const n = nearby();
    if (n) yield* stroll(places[n], false);
    else {
      const to = closest();
      if (me.pos.y < 1) {
        say('climb');
        yield* fly(places[to]);
      } else yield* leap(places[to]);
    }
    at = n ?? closest();
    towards = null;
  }
  function* act(what, seconds) {
    play(bot, what);
    yield* wait(seconds);
  }
  function* reach(to, seconds) {
    const from = grip;
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + (yield) / seconds);
      grip = lerp(from, to, t * t * (3 - 2 * t));
    }
  }

  /* ── scripts ── */
  const scripts = {
    /* up from wherever the tour left it */
    *rise({ pose, by }) {
      if (pose === 'sit' && me.pos.y < 4) {
        // a step back from the edge
        me.form = 'stand';
        for (let t = 0; t < 0.6; ) {
          const dt = yield;
          t += dt;
          me.pos.x -= (Math.sin(me.yaw) * 0.36 * dt) / 0.6;
          me.pos.z -= (Math.cos(me.yaw) * 0.36 * dt) / 0.6;
          me.going = 0.5;
          pace(0.6, dt);
        }
      } else {
        me.form = 'stand';
        yield* wait(0.8);
        if (pose === 'lie') {
          say('stretch');
          yield* act('stretch', 2.2);
        }
      }
      at = by;
      if (Math.abs(places[by].y - me.pos.y) > 0.15) yield* leap(places[by]);
      else yield* stroll(places[by], false);
    },

    *wander(what = any(['wave', 'dance', 'hop', 'stretch'])) {
      // somewhere on your side of the desk
      const [[spot]] = ['left', 'back', 'lounge', 'outer', 'side']
        .filter(p => p !== at)
        .map(p => [p, places[p].distanceTo(camera.position) + Math.random() * 1.5])
        .sort((a, b) => a[1] - b[1]);
      yield* walk(spot);
      yield* turnTo(you());
      yield* wait(0.5);
      say(what);
      yield* act(what, 3);
      yield* wait(0.8);
    },

    *dance() {
      yield* scripts.wander('dance');
      yield* act('hop', 1.2);
    },

    /* once round everything, for the fun of it */
    *lap() {
      if (me.form !== 'stand') {
        me.form = 'stand';
        yield* wait(0.5);
      }
      say('lap');
      const [to] = ['left', 'back', 'lounge', 'outer', 'side'].sort(
        (a, b) => places[a].distanceTo(camera.position) - places[b].distanceTo(camera.position)
      );
      yield* fly(places[to], 'fly', true);
      at = to;
      towards = null;
      yield* turnTo(you());
      say('landed');
      yield* act('dust', 1.6);
      yield* wait(0.6);
    },

    /* The CV is in the tray with his papers: head first in after it, a fold here
       and there, and it goes by air. */
    *cv() {
      if (me.form !== 'stand') {
        me.form = 'stand';
        yield* wait(0.45);
      }
      me.gaze = null;
      say('cv');
      yield* turnTo(you());
      yield* act('nod', 1.1);
      if (me.pos.distanceTo(places.left) > 1.7) {
        yield* fly(places.left);
        at = 'left';
        towards = null;
      } else yield* walk('left');
      me.gaze = TRAY;
      yield* turnTo(towardsYaw(TRAY));
      yield* wait(0.45);

      // in
      me.edge = true; // nothing flat there for a shadow
      me.gaze = null;
      at = towards = null;
      const mess = TRAY.clone().setX(TRAY.x - 0.35);
      yield* vault(TRAY, -Math.PI / 2, 'dive', 0.75);
      paper.scatter(mess, 3);
      say('dig');
      for (const [seconds, count] of [[0.7, 2], [0.65, 2], [0.75, 2]]) {
        for (let t = 0; t < seconds; ) {
          const dt = yield;
          t += dt;
          me.kick = damp(me.kick, 0.85, 7, dt);
        }
        paper.scatter(mess, count);
      }
      me.kick = 0;
      yield* wait(0.3);

      // and out again, with it
      paper.take();
      yield* vault(places.left, you(), 'carry', 0.8);
      at = 'left';
      me.edge = false;
      land(bot);
      sounds.plop(0.4);
      say('found');
      yield* turnTo(you());
      yield* wait(1.9);

      me.gaze = paper.at;
      paper.turn('fold');
      yield* wait(0.55);
      say('crease');
      for (let i = 0; i < 4; i++) {
        paper.crease();
        bot.now.sink = 0.7;
        yield* wait(0.46);
      }
      yield* wait(0.25);

      // past him, once round, and to you
      const past = new THREE.Vector3(-2.9, 4.3, 2.1);
      me.gaze = past;
      yield* turnTo(towardsYaw(past));
      me.form = 'windup';
      paper.turn('aim');
      yield* wait(0.75);
      say('toss');
      me.form = 'pitch';
      yield* wait(0.13);
      paper.throw(camera);
      sounds.whoosh();
      me.gaze = paper.at;
      yield* wait(0.6);
      me.form = 'stand';
      yield* wait(1.3);
      yield* turnTo(you());
      while (paper.away) yield;
      me.gaze = null;
      say('delivered');
      me.form = 'bow';
      yield* wait(1.1);
      me.form = 'stand';
      yield* wait(0.5);
      yield* act('wave', 2.4);
      yield* wait(0.8);
    },

    /* what is he writing? */
    *watch() {
      yield* walk('watch');
      me.gaze = SCREEN;
      yield* turnTo(towardsYaw(SCREEN));
      const line = new THREE.Vector3();
      me.gaze = line;
      const read = function* (seconds) {
        for (let t = 0; t < seconds; ) {
          // along the line, and back to the start of the next
          const k = (t * 0.7) % 1;
          line.set(lerp(0.75, -1.1, Math.min(1, k * 1.2)), 4.2 - Math.floor(t * 0.7) * 0.16, 3.03);
          t += yield;
        }
      };
      say('watch');
      yield* read(3.4);
      say('puzzle');
      yield* act('puzzle', 2.4);
      yield* read(2);
      say('point');
      yield* act('point', 2.1);
      // so? he looks back
      me.gaze = HIS_FACE;
      nano.notice = { at: hand.copy(me.pos).setY(me.pos.y + 0.9).clone(), until: performance.now() + 2300 };
      yield* wait(1.3);
      say('told');
      yield* act('nod', 1.5);
      me.gaze = line;
      yield* read(2.6);
      me.gaze = null;
      yield* wait(1);
    },

    /* it can do that for him */
    *help() {
      yield* walk('pad');
      me.gaze = HIS_FACE;
      yield* turnTo(towardsYaw(HIS_FACE));
      say('offer');
      nano.helping = true;
      yield* act('wave', 2.2);
      // his hands are out of the way by now
      yield* walk('mouse');
      const spot = new THREE.Vector3();
      const behind = () => spot.set(mouse.home.x + mouse.x, DESK, mouse.home.z + mouse.z - BEHIND);
      yield* stroll(behind(), true);
      me.gaze = SCREEN;
      yield* turnTo(0);
      me.form = 'steer';
      yield* wait(0.8);
      mouse.held = true;
      const steer = function* (x, z, seconds) {
        const from = { ...mouse };
        sounds.slide(seconds);
        for (let t = 0; t < 1; ) {
          const dt = yield;
          t = Math.min(1, t + dt / seconds);
          const k = t * t * (3 - 2 * t);
          mouse.x = lerp(from.x, x, k);
          mouse.z = lerp(from.z, z, k);
          mouse.yaw = lerp(from.yaw, (x - from.x) * 0.5 * Math.sin(t * Math.PI), k);
          me.pos.copy(behind());
          const v = (6 * t * (1 - t) * Math.hypot(x - from.x, z - from.z)) / seconds;
          me.going = Math.min(0.6, v * 1.6);
          pace(v, dt);
        }
      };
      say('steer');
      yield* steer(-0.24, 0.1, 1.3);
      yield* wait(0.35);
      yield* steer(0.14, 0.03, 1.5);
      yield* wait(0.5);
      say('aim');
      yield* steer(-0.06, 0.13, 1.2);
      yield* wait(0.8);
      say('click');
      for (let i = 0; i < 2; i++) {
        bot.now.sink = 1.5;
        sounds.click();
        yield* wait(0.24);
      }
      yield* wait(1);
      yield* steer(0, 0, 1);
      mouse.held = false;
      me.form = 'stand';
      me.gaze = HIS_FACE;
      yield* wait(0.5);
      yield* turnTo(towardsYaw(HIS_FACE));
      say('helped');
      nano.thanked = performance.now() + 700;
      yield* act('dust', 1.6);
      // and from under his hands before they come back
      yield* walk('pad');
      nano.helping = false;
      yield* turnTo(you());
      yield* wait(1.2);
    },

    /* a cat, on the warmest thing there is */
    *nap() {
      yield* walk('laptop');
      say('nap');
      // round and round before it lies down
      const from = me.yaw;
      const total = shortest(ON_LAPTOP - from) + Math.PI * 2;
      me.gaze = null;
      for (let t = 0; t < 1; ) {
        const dt = yield;
        const was = t * t * (3 - 2 * t);
        t = Math.min(1, t + dt / 3.4);
        const now = t * t * (3 - 2 * t);
        me.yaw += (now - was) * total;
        me.going = 0.5 * Math.sin(t * Math.PI);
        pace((((now - was) * total) / Math.max(dt, 1e-3)) * 0.2, dt);
      }
      me.form = 'loaf';
      const home = places.laptop;
      for (let t = 0; t < 1.2; ) {
        const dt = yield;
        t += dt;
        // its middle on the middle of the keyboard
        me.pos.x = damp(me.pos.x, home.x - Math.sin(ON_LAPTOP) * 0.2, 4, dt);
        me.pos.z = damp(me.pos.z, home.z - Math.cos(ON_LAPTOP) * 0.2, 4, dt);
      }
      me.asleep = true;
      poked = false;
      let purr = 1.5;
      for (let t = 0; !poked && (t < 15 || (idle && t < 32)); ) {
        const dt = yield;
        t += dt;
        purr -= dt;
        if (purr < 0) {
          purr = 3.3;
          sounds.purr();
        }
      }
      me.asleep = false;
      if (poked) say('woken');
      yield* wait(poked ? 0.5 : 1.2);
      me.form = 'stand';
      yield* wait(0.7);
      if (!poked) say('rested');
      yield* poked ? act('puzzle', 2.4) : act('stretch', 2.6);
    },

    /* it knows it shouldn't */
    *shove() {
      const it = globe();
      yield* walk('globe');
      me.gaze = it.at;
      yield* turnTo(Math.PI / 2);
      say('shove');
      yield* wait(1);
      me.gaze = null;
      yield* wait(0.9);
      const nudge = function* (d, seconds) {
        me.form = 'push';
        me.gaze = it.at;
        yield* wait(0.45);
        sounds.slide(seconds);
        for (let done = 0; done < d; ) {
          const dt = yield;
          const step = Math.min(d - done, (d / seconds) * dt);
          done += step;
          it.push(step);
          me.pos.x += step;
          me.going = 0.55;
          pace(d / seconds, dt);
        }
      };
      yield* nudge(0.2, 0.6);
      yield* wait(0.25);
      // is anyone looking?
      me.gaze = null;
      say('sneak');
      yield* wait(1.1);
      yield* nudge(0.26, 0.6);
      yield* wait(0.2);
      me.form = 'stand';
      me.gaze = null;
      yield* wait(1.3);
      yield* nudge(3.47 - it.at.x, 0.75);
      it.fall();
      me.form = 'stand';
      yield* wait(0.22);
      me.form = 'peer';
      for (let t = 0; t < 0.4; ) {
        const dt = yield;
        t += dt;
        me.pos.x += 0.35 * dt;
        me.going = 0.4;
        pace(0.4, dt);
      }
      yield* wait(0.5);
      say('oops');
      yield* wait(1.4);
      me.form = 'stand';
      me.gaze = null;
      yield* turnTo(clamp(shortest(you() - Math.PI / 2), -1.2, 1.2) + Math.PI / 2);
      say('shrug');
      yield* act('shrug', 1.9);
      yield* wait(0.4);
    },

    /* his phone is more fun than its own thoughts */
    *text() {
      const phone = phoneProp.group;
      yield* walk('phone');
      me.gaze = phone.position;
      yield* turnTo(towardsYaw(phoneProp.rest.pos));
      say('borrow');
      yield* wait(0.4);
      me.form = 'push';
      yield* wait(0.45);
      phoneProp.taken = true;
      sounds.tap();
      yield* reach(1, 0.8);
      me.form = 'carry';
      yield* wait(0.5);
      yield* walk('lounge');
      yield* turnTo(you());
      me.form = 'floor';
      me.gaze = phone.position;
      yield* wait(0.9);
      const type = function* (seconds) {
        let tick = 0.2;
        me.gaze = phone.position;
        for (let t = 0; t < seconds; ) {
          const dt = yield;
          t += dt;
          me.tap = 1;
          tick -= dt;
          if (tick < 0) {
            tick = 0.14 + Math.random() * 0.3;
            sounds.tap();
          }
        }
      };
      say('type');
      yield* type(4);
      me.gaze = null;
      yield* wait(0.6);
      say('reply');
      yield* act('nod', 1.4);
      yield* type(4.5);
      yield* wait(0.5);
      me.form = 'carry';
      yield* wait(0.6);
      yield* walk('phone');
      me.gaze = phone.position;
      yield* turnTo(towardsYaw(phoneProp.rest.pos));
      me.form = 'push';
      yield* reach(0, 0.9);
      phoneProp.taken = false;
      me.form = 'stand';
      yield* wait(0.5);
    },

    /* the visitor took the phone: it follows with its eyes */
    *gawk() {
      if (me.form !== 'stand') {
        me.form = 'stand';
        yield* wait(0.5);
      }
      yield* rejoin();
      me.gaze = phoneProp.group.position;
      yield* wait(1.4);
      // the words about the app are where it stands
      if (me.pos.x > 0 && me.pos.z > 3) yield* walk('phone');
      yield* turnTo(you());
      while (getStage().phone) yield;
      yield* wait(0.8);
    },

    /* the visitor is at the monitor: out of the picture */
    *aside() {
      yield* walk('phone');
      me.gaze = SCREEN;
      yield* turnTo(-Math.PI / 2 - 0.35);
      while (getStage().monitor) yield;
    },

    /* the visitor wants to see the laptop, and it is in the way */
    *excuse() {
      say('excuse');
      // over the top: on foot it would cross the picture
      yield* fly(places.back);
      at = 'back';
      towards = null;
      me.gaze = null;
      yield* turnTo(you());
      while (getStage().laptop) yield;
      yield* wait(0.6);
    },

    /* in your hand, until you let go; and what becomes of it then */
    *held() {
      busy = true;
      shaken = 0;
      me.form = 'held';
      me.jet = 0;
      me.gaze = null;
      bot.now.act = null;
      const v = new THREE.Vector3();
      const to = new THREE.Vector3();
      const was = new THREE.Vector3();
      let line = 0.25;
      let said = 0;
      const heading = new THREE.Vector3();
      while (me.grabbed) {
        const dt = yield;
        const up = !!globe()?.up;
        carried(me.ray(), me.pos, camera, up, to);
        // up before it goes sideways, over whatever is in between
        const wall = Math.max(over(me.pos.x, me.pos.z), over(to.x, to.z), over((me.pos.x + to.x) / 2, (me.pos.z + to.z) / 2));
        const high = Math.max(to.y, wall);
        const go = me.pos.y < wall - 0.5 ? 0.25 : 1;
        was.copy(me.pos);
        me.pos.x = damp(me.pos.x, to.x, 10 * go, dt);
        me.pos.z = damp(me.pos.z, to.z, 10 * go, dt);
        me.pos.y = damp(me.pos.y, high, 12, dt);
        was.subVectors(me.pos, was).divideScalar(Math.max(dt, 1e-3));
        // every change of mind counts
        shaken = Math.max(0, shaken - dt * 0.25);
        if (was.length() > 2 && was.dot(heading) <= 0) {
          if (heading.lengthSq()) shaken = Math.min(1.7, shaken + 0.34);
          heading.copy(was);
        }
        v.lerp(was, 1 - Math.exp(-12 * dt));
        me.speed.copy(v);
        me.yaw += shortest(you() - me.yaw) * (1 - Math.exp(-4 * dt));
        me.floor = below(me.pos.x, me.pos.y, me.pos.z, up).y;
        me.kick = damp(me.kick, 0.4 + 0.6 * clamp(v.length() / 3, 0, 1), 4, dt);
        me.wide = damp(me.wide, 1, 6, dt);
        line -= dt;
        if (line < 0) {
          const next = shaken > 1 ? 'shaken' : me.pos.y > 4.4 ? 'high' : 'held';
          line = 1;
          if (said < 4 && next !== said) {
            say(next);
            line = 3.5;
          }
          said = next === 'held' ? 4 : next; // that one once
        }
      }

      /* down: it falls, and if it is far it has jets for that */
      const up = !!globe()?.up;
      const spot = below(
        me.pos.x + clamp(v.x, -4, 4) * 0.16, me.pos.y, me.pos.z + clamp(v.z, -4, 4) * 0.16, up
      );
      const drop = me.pos.y - spot.y;
      const jets = drop > 1.3;
      const force = clamp(drop / 1.3, 0.25, 1);
      me.form = 'fall';
      let fall = Math.min(0, v.y);
      if (jets) {
        say('jets');
        sounds.jet(0.5 + drop * 0.35);
      }
      for (let t = 0; me.pos.y > spot.y; ) {
        const dt = yield;
        t += dt;
        fall -= 10 * dt;
        const left = me.pos.y - spot.y;
        if (jets && t > 0.18) {
          fall = damp(fall, -(0.35 + 1.5 * left), 9, dt);
          me.jet = 0.6 + 0.4 * clamp(left, 0, 1);
          me.trail = left > 0.4;
        }
        me.pos.y = Math.max(spot.y, me.pos.y + fall * dt);
        me.pos.x = damp(me.pos.x, spot.x, 9, dt);
        me.pos.z = damp(me.pos.z, spot.z, 9, dt);
        me.kick = damp(me.kick, jets ? 0.2 : 0.8, 6, dt);
        me.floor = spot.y;
        if (left < 0.25) me.form = 'stand';
      }
      me.trail = false;
      me.jet = 0;
      me.pos.set(spot.x, spot.y, spot.z);
      bot.now.sink = 1.4 + 2.2 * force;
      sounds.plop(jets ? 0.3 : force);
      me.landed();
      me.form = spot.on === 'monitor' ? 'sit' : 'stand';
      for (let t = 0; t < 0.45; t += yield) {
        me.kick = damp(me.kick, 0, 9, 1 / 60);
        me.wide = damp(me.wide, 0, 6, 1 / 60);
      }
      me.kick = me.wide = 0;
      at = towards = null;
      busy = false;

      if (shaken > 0.9) {
        say('dizzy');
        yield* act('dizzy', 2.8);
      }
      const it = globe();
      if (it?.down && spot.on === 'floor' && me.pos.distanceTo(it.at) < 2.2) {
        // it knows why it is here
        me.gaze = it.at;
        yield* turnTo(towardsYaw(it.at));
        say('mess');
        name = 'fetch';
        yield* act('nod', 1.5);
        yield* scripts.fetch(false);
        return;
      }
      if (spot.on === 'monitor') {
        me.edge = true;
        yield* turnTo(Math.cos(Math.atan2(camera.position.x, camera.position.z)) > 0 ? 0 : Math.PI);
        say('top');
        yield* wait(4.5);
        if (calm) return;
        me.form = 'stand';
        me.edge = false;
        yield* wait(0.6);
        yield* rejoin();
        return;
      }
      // next to something it likes, it can't help itself
      const near = calm
        ? null
        : Object.entries(ACTS)
            .filter(
              ([key]) =>
                key !== 'wander' && (key !== 'shove' || it?.up) && (key !== 'text' || phoneProp.group)
            )
            .map(([key, { at: place, near: by = PLACES[place] }]) => [key, hand.fromArray(by).distanceTo(me.pos)])
            .filter(([, d]) => d < 0.6)
            .sort((a, b) => a[1] - b[1])[0]?.[0];
      if (near) {
        yield* wait(0.3);
        last = near;
        times[near] = (times[near] ?? 0) + 1;
        yield* rejoin();
        yield* scripts[near]();
        return;
      }
      yield* turnTo(you());
      say(spot.on === 'floor' ? 'floor' : 'landed');
      yield* act(any(['wave', 'dust']), 2.4);
      yield* wait(0.6);
    },

    /* told to, or because it knows it should */
    *fetch(asked = true) {
      const it = globe();
      if (!it?.down) return;
      if (me.form !== 'stand') {
        me.form = 'stand';
        yield* wait(0.5);
      }
      if (asked) {
        say('order');
        me.gaze = null;
        yield* act('nod', 1.2);
      }
      // beside it, where you see them both
      const eye = Math.atan2(camera.position.x - it.at.x, camera.position.z - it.at.z);
      const spots = [1.35, -1.35, 0.8, -0.8, 2, -2, 0, Math.PI]
        .map((a, i) => {
          const v = new THREE.Vector3(it.at.x + Math.sin(eye + a) * 0.62, FLOOR, it.at.z + Math.cos(eye + a) * 0.62);
          const real = below(v.x, FLOOR, v.z, false);
          return { v, off: Math.hypot(real.x - v.x, real.z - v.z) * 9 + i * 0.12 + v.distanceTo(me.pos) * 0.15 };
        })
        .sort((a, b) => a.off - b.off);
      const { v: spot } = spots[0];
      if (me.pos.y < 1 && open(me.pos, spot)) yield* stroll(spot, true);
      else yield* fly(spot);
      at = towards = null;
      me.gaze = it.at;
      yield* turnTo(towardsYaw(it.at));
      me.form = 'stoop';
      yield* wait(0.75);
      if (!it.down) return;
      say('lift');
      it.take();
      hug = 0;
      hugging = true;
      sounds.clink();
      const embrace = function* (from, to, seconds) {
        for (let t = 0; t < 1; ) {
          t = Math.min(1, t + (yield) / seconds);
          hug = lerp(from, to, t * t * (3 - 2 * t));
        }
      };
      yield* embrace(0, 0.35, 0.5);
      me.form = 'haul';
      yield* embrace(0.35, 1, 0.8);
      me.gaze = null;
      yield* wait(0.35);
      yield* fly(places.globe, 'haul');
      yield* turnTo(Math.PI / 2);
      me.gaze = it.home;
      yield* wait(0.25);
      // and down again, exactly where it was
      it.take();
      hug = 0;
      hugging = 'home';
      me.form = 'push';
      yield* embrace(0, 1, 0.8);
      hugging = false;
      it.release();
      sounds.clink();
      me.form = 'stand';
      at = 'globe';
      yield* wait(0.35);
      yield* act('dust', 1.5);
      me.gaze = null;
      yield* turnTo(clamp(shortest(you() - Math.PI / 2), -1.6, 1.6) + Math.PI / 2);
      say('placed');
      yield* act('wave', 2.4);
      yield* wait(0.8);
    },
  };

  /* and whatever the season adds, made of the same verbs */
  let extra = null;
  const kit = {
    me, bot, camera, places, wait, turnTo, stroll, walk, fly, act, you, towardsYaw,
    /* off the paths, where only rejoin() finds the way back from */
    astray: () => (at = towards = null),
    arrived: n => ((at = n), (towards = null)),
    /* in the air: not to be interrupted */
    aloft: yes => (busy = yes),
    /* there is something else to do */
    called: () => !!asked,
    /* the camera's next side, if it is following at all */
    see: (x, z) => name === getStage().command && (view = Math.atan2(x, z)),
  };
  const script = what => scripts[what] ?? (extra ??= season.scripts?.(kit))?.[what];
  const acts = () => ({ ...ACTS, ...season.acts });

  /* what next: something not done lately, that you are in a place to see */
  function choose() {
    if (idle && last && !times.nap) return 'nap';
    const orbit = controls();
    const heading = Math.atan2(camera.position.x, camera.position.z);
    const best = { score: -1 };
    for (const [key, { at: place, side }] of Object.entries(acts())) {
      if (key === last || season.acts?.[key]?.not() || (key === 'nap' && !last)) continue; // it has only just arrived
      if (key === 'shove' && !globe()?.up) continue;
      if (key === 'text' && !phoneProp.group) continue;
      // the camera goes round by itself while the robot is on its way
      const later = orbit?.autoRotate ? (distance(at ?? closest(), place) / PACE + 4) * 0.105 : 0;
      const seen = Math.sin(heading - later) * side[0] + Math.cos(heading - later) * side[1];
      const score = ((1.25 + seen) * (0.55 + Math.random() * 0.45)) / (1 + (times[key] ?? 0) * 0.8);
      if (score > best.score) Object.assign(best, { key, score });
    }
    return best.key;
  }

  /* whatever happens to it, the globe doesn't stay in the air */
  function dropGlobe() {
    if (!hugging) return;
    const it = globe();
    hugging = false;
    it?.release(below(it.at.x, it.at.y, it.at.z, false).y < 1);
  }

  /* it was on its way with the CV, and won't get there: here it is, then */
  function drop() {
    if (name !== 'cv' || paper.away) return;
    paper.hide();
    deliverCv();
  }
  const told = what => getStage().command !== what && setStage({ command: what });

  /* the camera goes round to where a command is best seen */
  function follow(dt) {
    const orbit = controls();
    if (!orbit) return;
    if (held !== orbit) {
      held = orbit;
      orbit.addEventListener('start', () => (view = null));
    }
    if (view === null || !orbit.enabled) return;
    const { position } = camera;
    const x = position.x - orbit.target.x;
    const z = position.z - orbit.target.z;
    swing = damp(swing, clamp(shortest(view - Math.atan2(x, z)) * 0.9, -0.75, 0.75), 2.2, dt);
    const a = swing * dt;
    position.x = orbit.target.x + x * Math.cos(a) + z * Math.sin(a);
    position.z = orbit.target.z + z * Math.cos(a) - x * Math.sin(a);
  }

  function start(what, detail) {
    drop();
    if (getStage().command !== what && !asked) {
      told(null);
      view = null;
    }
    // whatever it was doing, its hands are free again
    nano.helping = mouse.held = false;
    phoneProp.taken = false;
    grip = 0;
    dropGlobe();
    season.drop?.();
    me.asleep = me.edge = me.trail = false;
    me.jet = me.kick = me.wide = 0;
    busy = false;
    name = what;
    if (what in acts()) {
      last = what;
      times[what] = (times[what] ?? 0) + 1;
    }
    job = script(what)(detail);
    job.next();
  }

  return {
    /* `spot` is where the tour ended: { pose, by } */
    begin(spot) {
      at = spot.by;
      towards = null;
      busy = false;
      times = {};
      me.form = spot.pose;
      me.floor = me.pos.y;
      start('rise', spot);
    },
    /* from now on it is in your hand; it lands when me.grabbed is over */
    grab() {
      sounds.grab();
      start('held');
    },
    /* sent to pick up the globe */
    fetch() {
      if (globe()?.down && name !== 'fetch') wanted = true;
    },
    /* a command from the visitor */
    ask(what) {
      const sides = { ...COMMANDS, ...season.sides };
      if (!(what in sides)) return;
      asked = what;
      told(what);
      const side = sides[what];
      view = side && Math.atan2(...side);
      swing = 0;
    },
    get asked() {
      return !!asked;
    },
    get fetching() {
      return wanted || asked === 'fetch' || hugging || (job && name === 'fetch');
    },
    /* `again`: it is only on its way in, and will still do as it was told */
    stop(again) {
      wanted = false;
      if (!again) {
        asked = view = null;
        told(null);
      }
      drop();
      if (!job) return;
      job = null;
      name = null;
      busy = false;
      dropGlobe();
      season.drop?.();
      nano.helping = mouse.held = false;
      me.edge = me.trail = false;
      me.kick = me.wide = 0;
      if (phoneProp.taken) phoneProp.taken = false;
      grip = 0;
      me.asleep = false;
      me.gaze = null;
    },
    /* a click: true if it takes care of it */
    poke() {
      if (!job || !me.asleep) return false;
      poked = true;
      return true;
    },
    step(dt, dozing) {
      idle = dozing;
      follow(dt);
      me.going = me.tap = 0;
      const stage = getStage();
      if (!busy) {
        if (asked) {
          const what = asked;
          asked = null;
          start(what);
        } else if (wanted && globe()?.down) {
          wanted = false;
          start('fetch');
        } else if (!job && !calm) start(choose());
        else if (!job) return;
        else if (stage.phone && name !== 'gawk') start('gawk');
        else if (stage.monitor && name !== 'aside' && (at === 'watch' || towards === 'watch'))
          start('aside');
        else if (stage.laptop && name !== 'excuse' && [at, towards].some(n => n === 'laptop' || n === 'pad'))
          start('excuse');
      }
      if (!job.next(dt).done) return;
      if (calm) {
        job = name = null;
        told(null);
        view = null;
        me.done();
      } else start(choose());
    },
    /* once the robot has been posed: what it holds goes where its hands are */
    after() {
      season.after?.(bot);
      if (hugging === 'home') globe().carry(globe().home, hug);
      else if (hugging) {
        const { body } = bot.parts;
        body.updateWorldMatrix(true, false);
        globe().carry(hand.copy(HUG).applyMatrix4(body.matrixWorld), hug);
      }
      const { group, taken } = phoneProp;
      if (!taken || !job) return;
      const { body } = bot.parts;
      body.updateWorldMatrix(true, false);
      group.position.lerpVectors(phoneProp.rest.pos, hand.copy(HAND.pos).applyMatrix4(body.matrixWorld), grip);
      group.quaternion.slerpQuaternions(
        phoneProp.rest.quat,
        body.getWorldQuaternion(turned).multiply(HAND.quat),
        grip
      );
    },
  };
}
