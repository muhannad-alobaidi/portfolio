/*
  What the robot does this week: it dresses the tree, opens his presents, sings,
  makes it snow, sets off fireworks and has a snowball for you. Scripts for
  nano/life.js, made out of its verbs (`kit`).
*/
import * as THREE from 'three';
import { sounds } from '../../utils/sound';
import { FLOOR } from '../nano/hold';
import { land, play } from '../nano/mascot';
import { nano } from '../nano/nano';
import { say, speak } from '../nano/speech';
import { GIFT } from './gifts';
import { PUP, REMOTE } from './extras';
import { OWN } from './globe';
import { BIG, TREE, reach } from './tree';

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;

/* how to tell it, and the side (x, z) to see it from */
export const SIDES = {
  tree: [-1, -0.1],
  gift: [-1, 0.05],
  own: [-1, 0.05],
  pup: [-0.9, 0.44],
  remote: [-0.9, 0.44],
  snowball: null,
  snow: null,
  sing: null,
  fireworks: null,
};

/* On a phone the picture is too narrow for those two boxes behind the tree, unless
   seen from out there. */
const CORNER = [-0.74, -0.67];
const narrow = () => window.innerWidth < 640;

/* [the sound of it, ...lines], as in nano/speech.js */
export const LINES = {
  arrive: ['hello', 'Happy holidays! You can pick me up.'],
  deck: ['happy', 'This tree needs more of everything!', 'Decorating time!'],
  hang: ['hmm', 'A bit to the left...', 'This one goes here.', 'More sparkle.', 'He will love this one.'],
  decked: ['yes', 'Much better!', 'Look at that!'],
  full: ['happy', 'It is full! So, lights!'],
  gift: ['ask', 'This one has his name on it!', 'He is busy. I will open it for him.'],
  shake: ['hmm', 'What could it be?', 'It does not sound like socks.'],
  forhim: ['happy', 'Hey! This is for you!', 'Merry Christmas, boss!'],
  shelved: ['yes', 'It looks good up here.', 'There is another one, by the way.'],
  mine: ['ask', 'Wait. This one says ROBOT!', 'For me? For ME?'],
  again: ['sneaky', 'I should not. But I will.'],
  globe: ['happy', 'A snow globe! Look what is in it!'],
  tiny: ['ask', 'A tiny me, with a tiny globe...'],
  dare: ['sneaky', 'What if I shake it?'],
  storm: ['oops', 'Why is it snowing out HERE?'],
  hello: ['hello', 'Oh. Hello, me!'],
  who: ['hmm', 'So... who is holding HIM?'],
  gently: ['oops', 'I will put it down. Very gently.'],
  best: ['happy', 'Best present ever!'],
  bark: ['ask', 'Did that box just BARK?', 'Boxes do not bark. Do they?'],
  pup: ['happy', 'A PUPPY! I have a PUPPY!'],
  byte: ['yes', 'I will call you Byte. Because you do not.'],
  fetch: ['whee', 'Fetch, Byte!', 'Go get it!'],
  good: ['happy', 'Good bot! Who is a good bot?', 'You brought it back! Genius!'],
  remote: ['ask', 'A remote! With only ONE button.'],
  warn: ['hmm', 'It says DO NOT PRESS.'],
  press: ['sneaky', 'So I will press it.', 'Just once.'],
  nothing: ['hmm', 'Huh. Nothing happened.'],
  float: ['oops', 'Um. Why is everything going up?'],
  fly: ['whee', 'I can FLY! ...I could always fly.'],
  hats: ['oops', 'And now HIM?! Act normal.'],
  undo: ['effort', 'Off! Off! How do I turn it off?'],
  never: ['sneaky', 'We never speak of this.'],
  roll: ['sneaky', 'Hold still...', 'Do not move.'],
  throw: ['whee', 'Snowball!', 'Catch!'],
  hit: ['happy', 'Ha! Right in the screen!', 'Got you!'],
  snow: ['whee', 'Let it snow!', 'More snow!'],
  catch: ['happy', 'I got one on my nose. I have no nose.', 'It tickles my antenna.'],
  sing: ['happy', 'Everybody, sing!', 'I know this one!'],
  bow: ['yes', 'Thank you, thank you!', 'I am here all week.'],
  sky: ['ask', 'Watch the sky!', 'Look up!'],
  year: ['whee', 'Happy New Year!'],
};

/* Jingle Bells (James Pierpont, 1857): [semitones above C5, beats] */
const E = [4, 1];
const TUNE = [
  ['Jingle bells, jingle bells,', [E, E, [4, 2], E, E, [4, 2]]],
  ['jingle all the way!', [E, [7, 1], [0, 1.5], [2, 0.5], [4, 4]]],
  ['Oh, what fun it is to ride', [[5, 1], [5, 1], [5, 1.5], [5, 0.5], [5, 1], E, E, [4, 0.5], [4, 0.5]]],
  ['in a one-horse open sleigh!', [[7, 1], [7, 1], [5, 1], [2, 1], [0, 4]]],
];
const BEAT = 0.3;
const note = n => 523.25 * 2 ** (n / 12);

const YEAR = '2027';
const HANDS = new THREE.Vector3(0, 0.22, 0.42);
const LOW = new THREE.Vector3(0, -0.06, 0.47); // its face is over it
const REACH = new THREE.Vector3(0, 0.06, 0.4);
const ease = t => t * t * (3 - 2 * t);
const shortest = a => Math.atan2(Math.sin(a), Math.cos(a));

/*
  `hands.o` is what it holds, and `hands.k` how far that is from hands.from into
  its hands. drop() empties them, whatever it was in the middle of.
*/
export function createSeason({ tree, gifts, own, extras, weather, ornament }) {
  const hands = { o: null, k: 0, from: new THREE.Vector3(), was: null, at: HANDS, shake: 0 };
  let show = false; // its big moment: nothing in front of that
  const at = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  let flying = null; // the snowball, on its way

  const hold = (o, from) => {
    hands.o = o;
    hands.k = from ? 0 : 1;
    hands.at = HANDS;
    if (from) hands.from.copy(from);
    hands.was = o.quaternion.clone();
  };

  const scripts = kit => {
    const { me, bot, camera, places, wait, turnTo, walk, fly, act, you, towardsYaw } = kit;
    const stand = function* () {
      if (me.form === 'stand') return;
      me.form = 'stand';
      yield* wait(0.5);
    };
    /* on your side of the desk, facing you */
    const front = function* () {
      yield* stand();
      const [spot] = ['left', 'back', 'lounge', 'outer', 'side'].sort(
        (a, b) => places[a].distanceTo(camera.position) - places[b].distanceTo(camera.position)
      );
      // on foot it would take a while, and you are waiting
      if (me.pos.distanceTo(places[spot]) > 1.2) {
        yield* fly(places[spot]);
        kit.arrived(spot);
      } else yield* walk(spot);
      me.gaze = null;
      yield* turnTo(you());
    };
    const take = function* (seconds) {
      for (let t = 0; t < 1; ) {
        t = Math.min(1, t + (yield) / seconds);
        hands.k = ease(t);
      }
    };
    /* out of its hands, to there */
    const put = function* (to, yaw, seconds, end = 1) {
      const { o } = hands;
      const from = o.position.clone();
      const was = o.quaternion.clone();
      const then = new THREE.Quaternion().setFromAxisAngle(UP, yaw);
      const size = o.scale.x;
      hands.o = null;
      for (let t = 0; t < 1; ) {
        t = Math.min(1, t + (yield) / seconds);
        o.position.lerpVectors(from, to, ease(t)).y += 0.1 * Math.sin(t * Math.PI);
        o.quaternion.slerpQuaternions(was, then, ease(t));
        o.scale.setScalar(lerp(size, end, t));
      }
    };
    const lights = function* () {
      for (const n of [0, 4, 7, 12, 7, 12, 16, 19]) {
        sounds.bell(note(n), 0.04);
        tree.pulse(1);
        yield* wait(0.2);
      }
    };

    return {
      *tree() {
        yield* stand();
        const spot = new THREE.Vector3(-3.72, FLOOR, -2.95);
        yield* fly(spot);
        kit.astray();
        const top = at.copy(TREE).setY(3).clone();
        me.gaze = top;
        yield* turnTo(towardsYaw(TREE));
        if (tree.full) {
          say('full');
          yield* act('hop', 1.1);
          yield* lights();
          me.gaze = null;
          yield* turnTo(you());
          yield* act('dance', 3.4);
          return;
        }
        say('deck');
        yield* act('dust', 1.6);

        // up, and round it: angle, distance and height of its own
        kit.aloft(true);
        me.form = 'float';
        me.edge = true;
        sounds.leap();
        const now = { a: Math.atan2(spot.x - TREE.x, spot.z - TREE.z), r: spot.distanceTo(TREE), y: spot.y };
        const glide = function* (a, r, y, face, seconds) {
          const from = { ...now };
          const was = me.yaw;
          for (let t = 0; t < 1; ) {
            const dt = yield;
            t = Math.min(1, t + dt / seconds);
            const k = ease(t);
            now.a = lerp(from.a, a, k);
            now.r = lerp(from.r, r, k);
            now.y = lerp(from.y, y, k);
            me.pos.set(TREE.x + Math.sin(now.a) * now.r, now.y, TREE.z + Math.cos(now.a) * now.r);
            me.yaw = was + shortest(face - was) * k;
            me.floor = FLOOR;
            me.jet = damp(me.jet, 0.75, 6, dt);
          }
        };
        // never between the tree and him: there is no room
        const reachable = a => clamp(shortest(a + 1.75), -1.9, 1.35) - 1.75;
        for (let i = 0; i < 4 && !tree.full && !kit.called(); i++) {
          const hook = tree.free(camera.position);
          if (!hook) break;
          const goal = tree.where(hook).clone();
          // beside it, so that you see what it hangs there
          const eye = Math.atan2(camera.position.x - TREE.x, camera.position.z - TREE.z);
          const a = reachable(shortest(hook.a + (shortest(hook.a - eye) > 0 ? 0.55 : -0.55)));
          const low = Math.abs(shortest(a + 0.59)) < 0.6 || a < -1.7 ? 0.95 : 0.2; // over the presents
          const y = Math.max(low, goal.y - 0.62);
          const r = Math.max(reach(y + 0.1), reach(y + 0.6)) + 0.5;
          const there = at.set(TREE.x + Math.sin(a) * r, y, TREE.z + Math.cos(a) * r).clone();
          me.gaze = goal;
          // it has them with it
          const o = ornament(hook.kind);
          o.scale.setScalar(0.01);
          o.visible = true;
          hold(o);
          sounds.tap();
          const far = Math.abs(a - now.a) * r + Math.abs(y - now.y);
          const grow = (function* () {
            for (let t = 0; t < 1; ) {
              t = Math.min(1, t + (yield) / 0.5);
              o.scale.setScalar(BIG * ease(t));
            }
          })();
          grow.next();
          const move = glide(a, r, y, Math.atan2(goal.x - there.x, goal.z - there.z), clamp(0.7 + far * 0.45, 1.1, 2.6));
          for (let step = move.next(); !step.done; ) {
            const dt = yield;
            grow.next(dt);
            step = move.next(dt);
          }
          if (i) say('hang');
          yield* wait(0.55);
          yield* put(goal, hook.a, 0.6, BIG);
          o.visible = false;
          tree.hang(hook);
          tree.pulse(0.45);
          sounds.bell(note([0, 4, 7, 12][i]), 0.05);
          yield* wait(0.5);
        }

        // down again, where it came from
        me.gaze = top;
        const a = reachable(-1.45);
        yield* glide(a, 1.95, FLOOR, a + Math.PI, 1.6);
        me.jet = 0;
        me.form = 'stand';
        me.edge = false;
        kit.aloft(false);
        land(bot);
        sounds.plop(0.3);
        yield* wait(0.4);
        yield* lights();
        me.gaze = null;
        yield* turnTo(you());
        say('decked');
        yield* act('wave', 2.4);
        yield* wait(0.5);
      },

      *gift() {
        yield* stand();
        yield* fly(new THREE.Vector3(GIFT.x - 0.02, FLOOR, GIFT.z + 0.82));
        kit.astray();
        const inside = GIFT.clone().setY(0.5);
        me.gaze = inside;
        yield* turnTo(towardsYaw(GIFT));
        while (!gifts.shut) yield;
        say('gift');
        yield* act('nod', 1.4);
        yield* wait(0.5);
        me.form = 'push';
        yield* wait(0.4);
        say('shake');
        for (let t = 0; t < 1.3; ) {
          gifts.shake(Math.sin((t / 1.3) * Math.PI));
          if (Math.floor(t * 6) !== Math.floor((t += yield) * 6)) sounds.tap();
        }
        gifts.shake(0);
        me.form = 'stand';
        yield* wait(0.9);

        const { toy, line } = gifts;
        gifts.open();
        sounds.pop();
        [0, 4, 7, 12].forEach((n, i) => setTimeout(() => sounds.bell(note(n), 0.035), 120 + i * 110));
        me.gaze = toy.position;
        me.wide = 1;
        bot.now.sink = 1.6;
        yield* act('hop', 1.1);
        yield* wait(1);
        speak('happy', line);
        yield* wait(1.5);
        me.wide = 0;
        gifts.take();
        me.form = 'haul';
        hold(toy, toy.position);
        yield* take(0.9);
        me.gaze = null;
        yield* turnTo(you());
        yield* wait(1.4);

        // to him, by air: he should see it first
        const shelf = gifts.shelf();
        const beside = new THREE.Vector3(shelf.x, places.cabinet.y, shelf.z + 0.66);
        kit.see(0.93, -0.36);
        yield* fly(beside, 'haul');
        const him = new THREE.Vector3(0.2, 4.4, 0.1);
        me.gaze = him;
        yield* turnTo(towardsYaw(him));
        say('forhim');
        nano.notice = { at: beside.clone().setY(beside.y + 0.8), until: performance.now() + 3400 };
        yield* wait(1.5);
        nano.thanked = performance.now();
        yield* wait(1.9);
        me.gaze = shelf;
        yield* turnTo(towardsYaw(shelf));
        me.form = 'push';
        yield* wait(0.3);
        yield* put(shelf, gifts.facing(), 0.8);
        gifts.deliver();
        sounds.clink();
        me.form = 'stand';
        yield* act('dust', 1.5);
        me.gaze = null;
        yield* turnTo(you());
        say('shelved');
        yield* act('wave', 2.4);
        yield* wait(0.6);
      },

      /* its own: a globe with this room in it, and what comes of shaking that */
      *own() {
        yield* stand();
        yield* fly(new THREE.Vector3(OWN.x + 0.05, FLOOR, OWN.z + 0.78));
        kit.astray();
        me.gaze = OWN.clone().setY(0.5);
        yield* turnTo(towardsYaw(OWN));
        while (!own.ready) yield;
        const { globe } = own;
        if (own.opened) {
          say('again');
          yield* wait(1.2);
        } else {
          say('mine');
          yield* act('hop', 1.1);
          yield* act('nod', 1.3);
          me.form = 'push';
          yield* wait(0.35);
          for (let t = 0; t < 0.9; t += yield) own.shake(Math.sin((t / 0.9) * Math.PI));
          me.form = 'stand';
          own.open();
          sounds.pop();
          [0, 4, 7, 11, 14].forEach((n, i) => setTimeout(() => sounds.bell(note(n), 0.035), 120 + i * 120));
          me.gaze = globe.position;
          me.wide = 1;
          yield* wait(1.7);
          say('globe');
          yield* act('hop', 1.2);
        }
        me.form = own.opened && globe.position.y < 0.2 ? 'stoop' : 'haul';
        yield* wait(0.4);
        hold(globe, globe.position);
        hands.at = LOW;
        own.take();
        yield* take(0.8);
        me.form = 'haul';
        me.wide = 0;
        yield* wait(0.3);

        // to you, as close as it gets
        show = true;
        const [spot] = ['left', 'back', 'lounge', 'outer', 'side'].sort(
          (a, b) => places[a].distanceTo(camera.position) - places[b].distanceTo(camera.position)
        );
        yield* fly(places[spot], 'haul');
        kit.astray();
        kit.aloft(true);
        me.edge = true;
        sounds.leap();
        const from = me.pos.clone();
        const near = new THREE.Vector3();
        let come = 0;
        let back = false;
        let turn = 0;
        /* stays before your eyes, wherever you turn the room */
        const hover = function* (seconds, each) {
          for (let t = 0; t < seconds && !kit.called(); ) {
            const dt = yield;
            t += dt;
            come = clamp(come + (back ? -dt / 1.3 : dt / 1.7), 0, 1);
            camera.getWorldDirection(near).multiplyScalar(1.95).add(camera.position).y -= 0.62 - Math.sin(performance.now() / 900) * 0.03;
            me.pos.lerpVectors(from, near, ease(come));
            me.yaw += shortest(you() + turn - me.yaw) * (1 - Math.exp(-5 * dt));
            me.jet = damp(me.jet, 0.75, 6, dt);
            me.floor = FLOOR;
            each?.(t / seconds);
          }
        };
        me.gaze = null;
        yield* hover(2.2);
        me.gaze = globe.position;
        say('tiny');
        yield* hover(3);
        me.gaze = null;
        say('dare');
        yield* hover(1.7);
        me.gaze = globe.position;
        sounds.whoosh();
        weather.heavy(15);
        weather.stir();
        own.storm(1);
        let rattle = 0;
        yield* hover(2.4, k => {
          hands.shake = Math.sin(k * Math.PI);
          own.shake(hands.shake);
          if (Math.floor(k * 12) === rattle) return;
          rattle = Math.floor(k * 12);
          sounds.bell(note([12, 7, 16, 11, 19, 14][rattle % 6]), 0.02);
        });
        hands.shake = 0;
        own.shake(0);
        me.gaze = camera.position;
        me.wide = 1;
        say('storm');
        if (!kit.called()) own.loom(bot);
        yield* hover(2.5);
        // there is something behind it
        me.gaze = own.face;
        turn = Math.PI * 0.8;
        yield* hover(2);
        sounds.ring();
        say('hello');
        if (!kit.called()) play(bot, 'wave');
        yield* hover(2.7);
        me.gaze = null;
        turn = 0;
        yield* hover(1.3);
        say('who');
        yield* hover(1.2);
        own.wonder();
        yield* hover(2.3);
        own.hush();
        me.wide = 0;
        say('gently');
        yield* hover(1.6);
        own.storm(0);
        back = true;
        yield* hover(1.3);

        me.form = 'haul';
        me.edge = false;
        kit.aloft(false);
        kit.see(...SIDES.own);
        yield* fly(new THREE.Vector3(OWN.x + 0.05, FLOOR, OWN.z + 0.78), 'haul');
        show = false;
        me.gaze = OWN;
        yield* turnTo(towardsYaw(OWN));
        me.form = 'stoop';
        yield* wait(0.6);
        yield* put(OWN, 0, 0.8);
        own.putDown();
        sounds.clink();
        me.form = 'stand';
        yield* wait(0.5);
        me.gaze = null;
        yield* turnTo(you());
        say('best');
        yield* act('dance', 3.6);
      },

      /* a dog, and what one does with that */
      *pup() {
        yield* stand();
        const { kennel, pup, toy } = extras;
        if (narrow()) kit.see(...CORNER);
        const here = new THREE.Vector3(-4.42, FLOOR, -2.92);
        yield* fly(here);
        kit.astray();
        me.gaze = PUP.clone().setY(0.4);
        if (!kennel.opened) {
          yield* turnTo(towardsYaw(PUP));
          while (!kennel.ready) yield;
          const rumble = function* (seconds) {
            sounds.bark();
            for (let t = 0; t < seconds; t += yield) kennel.shake = Math.sin((t / seconds) * Math.PI);
            kennel.shake = 0;
          };
          yield* rumble(0.8);
          me.wide = 1;
          yield* wait(0.5);
          say('bark');
          yield* act('puzzle', 2.4);
          yield* rumble(1.1);
          kennel.open();
          pup.appear(PUP);
          pup.leap(new THREE.Vector3(-4.95, FLOOR, -2.35), 1.2, 0.95);
          bot.now.sink = 1.8;
          yield* wait(1.1);
          me.gaze = pup.root.position;
          pup.bark();
          say('pup');
          yield* act('hop', 1.1);
          // round and round the robot
          for (let i = 1; i <= 9; i++) {
            const a = Math.atan2(-0.53, 0.57) + i * 0.8;
            pup.run(at.set(here.x + Math.sin(a) * 0.7, FLOOR, here.z + Math.cos(a) * 0.62).clone(), 2.8);
            if (i === 5) pup.bark();
            while (pup.busy) {
              const dt = yield;
              me.yaw += clamp(shortest(towardsYaw(pup.root.position) - me.yaw), -5 * dt, 5 * dt);
              me.going = 0.35;
            }
          }
          me.wide = 0;
          say('byte');
          yield* act('nod', 1.4);
          yield* wait(1);
        } else {
          me.gaze = pup.root.position;
          pup.run(new THREE.Vector3(-4.95, FLOOR, -2.35));
          yield* turnTo(towardsYaw(pup.root.position));
          pup.bark();
          yield* act('wave', 1.8);
        }

        for (let i = 0; i < 2 && !kit.called(); i++) {
          const far = new THREE.Vector3([-5, -4.5][i], FLOOR + 0.075, [-0.1, 0.35][i]);
          toy.visible = true;
          toy.scale.setScalar(1);
          hold(toy);
          yield* turnTo(towardsYaw(far));
          me.form = 'windup';
          yield* wait(0.7);
          if (!i) say('fetch');
          me.form = 'pitch';
          yield* wait(0.13);
          hands.o = null;
          sounds.whoosh();
          const from = toy.position.clone();
          pup.run(far, 2.7);
          me.gaze = pup.root.position;
          for (let t = 0; t < 1.5; ) {
            t += yield;
            const k = Math.min(1, t / 1.25);
            // two bounces, and it rolls to a stop
            const hop = k < 0.5 ? 1 - (k / 0.5) ** 2 : 0.28 * Math.abs(Math.sin(((k - 0.5) / 0.5) * Math.PI * 2)) * (1 - k);
            toy.position.lerpVectors(from, far, 1 - (1 - k) ** 1.6);
            toy.position.y = far.y + (from.y - far.y + 0.25 * Math.sin(Math.min(1, k * 2) * Math.PI)) * hop;
          }
          me.form = 'stand';
          while (pup.busy) yield;
          sounds.tap();
          const back = here.clone().lerp(far, 0.2);
          pup.run(back, 2.2);
          while (pup.busy) {
            yield;
            pup.mouth(toy.position);
          }
          const down = back.clone().setY(FLOOR + 0.075);
          const drop = toy.position.clone();
          for (let t = 0; t < 1; ) {
            t = Math.min(1, t + (yield) / 0.25);
            toy.position.lerpVectors(drop, down, t * t);
          }
          pup.bark();
          if (i) break;
          say('good');
          yield* act('hop', 1.1);
          hold(toy, toy.position);
          me.form = 'stoop';
          yield* take(0.7);
          me.form = 'haul';
          yield* wait(0.3);
        }
        say('good');
        play(bot, 'dance');
        for (let i = 0; i < 3; i++) {
          pup.leap(pup.root.position.clone(), 0.35, 0.5);
          yield* wait(0.85);
        }
        toy.visible = false;
        pup.free();
        me.gaze = null;
        yield* turnTo(you());
        yield* act('wave', 2.4);
      },

      /* one button, and it says not to */
      *remote() {
        yield* stand();
        const { secret, remote, pup } = extras;
        if (narrow()) kit.see(...CORNER);
        const spot = new THREE.Vector3(REMOTE.x - 0.72, FLOOR, REMOTE.z - 0.12);
        yield* fly(spot);
        kit.astray();
        me.gaze = REMOTE.clone().setY(0.4);
        yield* turnTo(towardsYaw(REMOTE));
        while (!secret.ready) yield;
        const thing = remote.o;
        const first = !secret.opened;
        if (first) {
          yield* act('nod', 1.2);
          secret.open();
          [0, 4, 8, 12].forEach((n, i) => setTimeout(() => sounds.bell(note(n), 0.035), 120 + i * 120));
          me.gaze = thing.position;
          yield* wait(1.8);
        } else {
          me.form = 'stoop';
          yield* wait(0.5);
        }
        hold(thing, thing.position);
        hands.at = REACH;
        extras.take();
        yield* take(0.8);
        me.form = 'carry';
        me.gaze = null;
        yield* turnTo(you());
        if (first) {
          say('remote');
          yield* wait(2.4);
          me.gaze = thing.position;
          say('warn');
          yield* wait(2.2);
          me.gaze = null; // at you
          yield* wait(0.9);
        }
        const push = function* () {
          me.gaze = thing.position;
          bot.now.sink = 0.9;
          remote.press();
          sounds.click();
          yield* wait(0.35);
        };
        say('press');
        yield* wait(1.3);
        yield* push();
        yield* wait(0.9);
        me.gaze = null;
        say('nothing');
        extras.gravity(false);
        kit.see(...SIDES.remote); // where he can be seen, too
        sounds.lift();
        yield* wait(2.4);

        // up it goes, with everything else
        kit.aloft(true);
        me.edge = true;
        me.form = 'held';
        me.wide = 1;
        let high = 0;
        const drift = function* (seconds) {
          for (let t = 0; t < seconds && !kit.called(); ) {
            const dt = yield;
            t += dt;
            high += dt;
            me.pos.y = damp(me.pos.y, spot.y + 1.35 + 0.16 * Math.sin(high * 1.1), 0.8, dt);
            me.pos.x = spot.x + Math.sin(high * 0.5) * 0.3;
            me.yaw += dt * 0.35 * Math.sin(high * 0.4);
            me.kick = damp(me.kick, 0.75, 3, dt);
          }
        };
        say('float');
        yield* drift(2.8);
        if (pup.root.visible) pup.bark();
        say('fly');
        yield* drift(2.8);
        const him = new THREE.Vector3(0.3, 5.6, 0.1);
        me.gaze = him;
        nano.notice = { at: him.clone().setY(6.2), until: performance.now() + 4200 };
        say('hats');
        yield* drift(2.8);
        say('undo');
        for (let i = 0; i < 4; i++) {
          yield* push();
          yield* drift(0.25);
        }
        // and down
        extras.gravity(true);
        me.form = 'fall';
        for (let v = 0; me.pos.y > spot.y; ) {
          const dt = yield;
          v += 8 * dt;
          me.pos.y = Math.max(spot.y, me.pos.y - v * dt);
        }
        me.pos.x = spot.x;
        me.kick = me.wide = 0;
        me.edge = false;
        kit.aloft(false);
        me.form = 'carry';
        land(bot);
        sounds.plop(0.8);
        yield* wait(1);
        nano.thanked = performance.now();
        yield* turnTo(you());
        me.gaze = null;
        say('never');
        yield* wait(2.4);
        me.gaze = REMOTE;
        yield* turnTo(towardsYaw(REMOTE));
        me.form = 'stoop';
        yield* wait(0.5);
        yield* put(REMOTE, -1.1, 0.7);
        extras.putDown();
        sounds.clink();
        me.form = 'stand';
        yield* act('dust', 1.5);
        me.gaze = null;
        yield* turnTo(you());
        yield* act('shrug', 1.7);
      },

      *snowball() {
        yield* front();
        const { ball } = weather;
        say('roll');
        me.form = 'stoop';
        yield* wait(0.5);
        ball.visible = true;
        ball.scale.setScalar(0.01);
        hold(ball);
        for (let t = 0; t < 1.5; ) {
          t += yield;
          ball.scale.setScalar(Math.min(1.25, 0.2 + t * 0.75));
          me.tap = 1;
        }
        me.form = 'windup';
        yield* turnTo(you());
        yield* wait(0.75);
        say('throw');
        me.form = 'pitch';
        yield* wait(0.13);
        sounds.whoosh();
        flying = { t: 0, from: ball.position.clone(), to: new THREE.Vector3() };
        hands.o = null;
        while (flying) yield;
        me.form = 'stand';
        yield* wait(0.7);
        say('hit');
        yield* act('hop', 1.2);
        yield* act('dance', 2.6);
        yield* wait(0.4);
      },

      *snow() {
        yield* front();
        say('snow');
        weather.heavy(26);
        yield* act('stretch', 2.6);
        const up = new THREE.Vector3();
        me.gaze = up;
        for (let t = 0; t < 2.6; t += yield) up.set(me.pos.x + Math.sin(t * 1.6), me.pos.y + 3, me.pos.z + Math.cos(t * 1.1));
        say('catch');
        yield* wait(2);
        me.gaze = null;
        yield* act('dance', 3.6);
        yield* wait(0.5);
      },

      *sing() {
        yield* front();
        say('sing');
        yield* act('nod', 1.7);
        for (const [words, notes] of TUNE) {
          const beats = notes.reduce((sum, [, b]) => sum + b, 0);
          speak(null, words, beats * BEAT + 0.4);
          play(bot, 'dance');
          for (const [n, beat] of notes) {
            sounds.bell(note(n), 0.055);
            if (beat >= 2) sounds.bell(note(n - 12), 0.03);
            tree.pulse(0.35 + 0.2 * beat);
            yield* wait(beat * BEAT);
          }
        }
        bot.now.act = null;
        yield* wait(0.3);
        say('bow');
        me.form = 'bow';
        yield* wait(1.3);
        me.form = 'stand';
        yield* wait(1);
      },

      *fireworks() {
        yield* front();
        say('sky');
        yield* act('point', 1.3);
        const up = new THREE.Vector3();
        // over your shoulder: it sees them too, behind it
        up.copy(camera.position).multiplyScalar(-0.6).setY(7);
        me.gaze = up;
        yield* turnTo(towardsYaw(up));
        for (const [x, y, then] of [[-2.2, 5.5, 0.75], [2.1, 5.9, 0.6], [0.2, 6.3, 0.95], [-3, 6.1, 0.35], [2.9, 5.4, 0.9]]) {
          weather.launch(camera, x, y);
          yield* wait(then);
        }
        yield* wait(0.9);
        weather.write(camera, YEAR, 5.7);
        yield* wait(1.5);
        me.gaze = null;
        yield* turnTo(you());
        say('year');
        play(bot, 'dance');
        yield* wait(0.5);
        weather.launch(camera, -3.1, 4.9);
        yield* wait(0.4);
        weather.launch(camera, 3.1, 4.9);
        yield* wait(2.8);
        yield* act('wave', 2.4);
      },
    };
  };

  return {
    scripts,
    get show() {
      return show;
    },
    /* how far the room is out of true, while its globe is being shaken */
    get sway() {
      return hands.shake;
    },
    drop() {
      const { o } = hands;
      hands.o = null;
      flying = null;
      weather.ball.visible = false;
      gifts.shake(0);
      gifts.deliver();
      own.putDown();
      extras.putDown();
      hands.shake = 0;
      show = false;
      if (o) o.visible = gifts.owns(o) || o === own.globe || extras.owns(o);
      ornament(-1); // none of those in the air either
    },
    after(bot) {
      const { o } = hands;
      if (!o) return;
      const { body } = bot.parts;
      body.updateWorldMatrix(true, false);
      at.copy(hands.at).applyMatrix4(body.matrixWorld);
      o.position.lerpVectors(hands.from, at, hands.k);
      if (hands.k === 1) o.position.copy(at);
      o.quaternion.slerpQuaternions(hands.was, body.getWorldQuaternion(turned), hands.k);
      if (!hands.shake) return;
      const t = performance.now() / 1000;
      o.position.add(at.set(Math.sin(t * 17) * 0.09, Math.sin(t * 23) * 0.04, 0).applyQuaternion(turned).multiplyScalar(hands.shake));
    },
    step(dt, camera) {
      if (!flying) return;
      const { ball } = weather;
      flying.t = Math.min(1, flying.t + dt / 0.75);
      const { t, from, to } = flying;
      camera.getWorldDirection(to).multiplyScalar(0.45).add(camera.position);
      ball.position.lerpVectors(from, to, t).y += 0.9 * Math.sin(t * Math.PI) * (1 - 0.4 * smoothstep(t, 0.6, 1));
      ball.rotation.x += dt * 9;
      if (t < 1) return;
      flying = null;
      ball.visible = false;
      weather.hit();
      sounds.splat();
    },
  };
}
