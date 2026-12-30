/*
  What the robot gets up to in the room once it has landed: it wanders about the
  desk, reads over his shoulder, naps on the laptop, pushes the globe off the
  cabinet and borrows his phone.

  Every one of these is a script: a generator that gives up control once a frame
  and gets the seconds since the last one back. It reads from top to bottom, and
  can be dropped at any point, which is what happens when the visitor opens the
  phone or scrolls away.

  `me` is the robot as Robot.jsx keeps it: { pos, yaw }, plus what is set here.
*/
import * as THREE from 'three';
import { getStage, phoneProp } from '../../utils/stage';
import { sounds } from '../../utils/sound';
import { land, play } from './mascot';
import { nano } from './nano';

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
  'left-back back-right right-lounge lounge-outer lounge-gap left-alley alley-pad pad-laptop right-gap gap-watch gap-phone watch-phone outer-side side-brink brink-cabinet cabinet-globe';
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
  nap: { at: 'laptop', side: [-0.2, -0.98] },
  wander: { at: 'back', side: [0, 1] },
};

const PACE = 0.85; // units a second
const STEP = 0.36; // that its legs reach
const SCREEN = new THREE.Vector3(-0.19, 3.81, 3.03);
const HIS_FACE = new THREE.Vector3(0, 4.55, 0.1);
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

const shortest = a => Math.atan2(Math.sin(a), Math.cos(a));
const any = list => list[(Math.random() * list.length) | 0];

/* `globe()` is the one from globe.js, or null; `controls()` the camera's. */
export function createLife({ me, bot, camera, controls, globe }) {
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
        if (pose === 'lie') yield* act('stretch', 2.2);
      }
      at = by;
      if (Math.abs(places[by].y - me.pos.y) > 0.15) yield* leap(places[by]);
      else yield* stroll(places[by], false);
    },

    *wander() {
      // somewhere on your side of the desk
      const [[spot]] = ['left', 'back', 'lounge', 'outer', 'side']
        .filter(p => p !== at)
        .map(p => [p, places[p].distanceTo(camera.position) + Math.random() * 1.5])
        .sort((a, b) => a[1] - b[1]);
      yield* walk(spot);
      yield* turnTo(you());
      yield* wait(0.5);
      const what = any(['wave', 'dance', 'hop', 'stretch']);
      yield* act(what, 3);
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
      yield* read(3.4);
      yield* act('puzzle', 2.4);
      yield* read(2);
      yield* act('point', 2.1);
      // so? he looks back
      me.gaze = HIS_FACE;
      nano.notice = { at: hand.copy(me.pos).setY(me.pos.y + 0.9).clone(), until: performance.now() + 2300 };
      yield* wait(1.3);
      yield* act('nod', 1.5);
      me.gaze = line;
      yield* read(2.6);
      me.gaze = null;
      yield* wait(1);
    },

    /* a cat, on the warmest thing there is */
    *nap() {
      yield* walk('laptop');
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
      yield* wait(poked ? 0.5 : 1.2);
      me.form = 'stand';
      yield* wait(0.7);
      yield* poked ? act('puzzle', 2.4) : act('stretch', 2.6);
    },

    /* it knows it shouldn't */
    *shove() {
      const it = globe();
      yield* walk('globe');
      me.gaze = it.at;
      yield* turnTo(Math.PI / 2);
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
      yield* wait(1.9);
      me.form = 'stand';
      me.gaze = null;
      yield* turnTo(clamp(shortest(you() - Math.PI / 2), -1.2, 1.2) + Math.PI / 2);
      yield* act('shrug', 1.9);
      yield* wait(0.4);
    },

    /* his phone is more fun than its own thoughts */
    *text() {
      const phone = phoneProp.group;
      yield* walk('phone');
      me.gaze = phone.position;
      yield* turnTo(towardsYaw(phoneProp.rest.pos));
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
      yield* type(4);
      me.gaze = null;
      yield* wait(0.6);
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
  };

  /* what next: something not done lately, that you are in a place to see */
  function choose() {
    if (idle && last && !times.nap) return 'nap';
    const orbit = controls();
    const heading = Math.atan2(camera.position.x, camera.position.z);
    const best = { score: -1 };
    for (const [key, { at: place, side }] of Object.entries(ACTS)) {
      if (key === last || (key === 'nap' && !last)) continue; // it has only just arrived
      if (key === 'shove' && !globe()?.up) continue;
      if (key === 'text' && !phoneProp.group) continue;
      // the camera goes round by itself while the robot is on its way
      const later = orbit?.autoRotate ? (distance(at, place) / PACE + 4) * 0.105 : 0;
      const seen = Math.sin(heading - later) * side[0] + Math.cos(heading - later) * side[1];
      const score = ((1.25 + seen) * (0.55 + Math.random() * 0.45)) / (1 + (times[key] ?? 0) * 0.8);
      if (score > best.score) Object.assign(best, { key, score });
    }
    return best.key;
  }

  function start(what, detail) {
    // whatever it was doing, its hands are free again
    phoneProp.taken = false;
    grip = 0;
    me.asleep = false;
    name = what;
    if (what in ACTS) {
      last = what;
      times[what] = (times[what] ?? 0) + 1;
    }
    job = scripts[what](detail);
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
    stop() {
      if (!job) return;
      job = null;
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
      me.going = me.tap = 0;
      const stage = getStage();
      if (!busy) {
        if (!job) start(choose());
        else if (stage.phone && name !== 'gawk') start('gawk');
        else if (stage.monitor && name !== 'aside' && (at === 'watch' || towards === 'watch'))
          start('aside');
      }
      if (job.next(dt).done) start(choose());
    },
    /* once the robot has been posed: what it holds goes where its hands are */
    after() {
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
