/* eslint-disable react/prop-types */
/* eslint-disable react/no-unknown-property */
/*
  The nano bots. One swarm for the whole site:

    home     it is the name, with a few habits
    room     it flies ahead, becomes the projectors that build the workstation,
             then the little robot that lives on the desk
    brain    the robot in the corner you can ask things; while it thinks, part
             of it goes and looks around in the brain
    home     and it is the name again

  Scroll only says where to be next. The swarm sets off at that very moment, from
  wherever it is, and each bot travels at its own pace: the light ones keep up
  with the scene, the heavy ones trail behind and catch up. Nothing waits for
  them and they can be sent elsewhere at any time. Once they have settled into
  the robot, the solid one takes over (Robot) and the simulation sleeps.
*/
import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SECTIONS, band, bend } from '../../utils/sceneTransition';
import { isLowPower, prefersReducedMotion } from '../../utils/device';
import { setSwarm, sounds } from '../../utils/sound';
import { boot } from '../../utils/boot';
import { CLOCK } from '../canvas/revealMaterial';
import { HALF, LAYER, LIGHT, PLANE, everywhere, paint, toPage } from '../world/page';
import { dock, nano, spotMatrix } from './nano';
import { LIKE, POSES, buildMascot, strike } from './mascot';
import { DRAWINGS } from './drawings';
import { drawnForm, meshForm, orbitForm, projectorForm, shipForm, textForm } from './forms';
import {
  BOT_FRAG,
  BOT_VERT,
  DUST_FRAG,
  DUST_VERT,
  HERE_FRAG,
  POS_FRAG,
  QUAD_VERT,
  VEL_FRAG,
} from './swarmShaders';

const { clamp, damp, lerp } = THREE.MathUtils;
const AHEAD = new THREE.Vector3(0, 0, -1);

/* what it does with its time on the home screen: [shape, seconds] */
const HABITS = [
  ['name', 6],
  ['web', 6.5],
  ['app', 6.5],
  ['stack', 6.5],
  ['name', 7],
  ['rogue', 7.6],
  ['face', 7],
];
/* how fast the bots live: scales every trip, spring and antic together */
const SPEED = 1.15;
/* how a trip feels, at speed 1: seconds the quickest bots take, and how far out it leads */
const TRIPS = {
  scroll: { pace: 1.15, spread: 1 },
  habit: { pace: 1.7, spread: 0.5 },
  seat: { pace: 1.35, spread: 0.65 }, // projectors -> robot
  ship: { pace: 0.85, spread: 0.12 },
  back: { pace: 0.6, spread: 0.12 }, // you are out of the brain sooner than in it
  errand: { pace: 0.8, spread: 0.12 },
  arrive: { pace: 1.3, spread: 0.42 }, // from the loading screen's mark to the name
};
// the front, the middle and the tail of the swarm, by their turn to leave
const WATCHED = [0.06, 0.5, 0.95];

function botGeometry() {
  const part = (g, x, y, z, kind) => {
    g.deleteAttribute('uv');
    g.translate(x, y, z);
    g.setAttribute(
      'aPart',
      new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(kind), 1)
    );
    return g;
  };
  // a box with its face painted on: 36 corners, there are thousands of these
  const plate = (w, h) => new THREE.PlaneGeometry(w, h);
  return mergeGeometries([
    part(new THREE.BoxGeometry(1, 0.82, 0.74), 0, 0, 0, 0),
    part(plate(0.7, 0.4), 0, 0.03, 0.39, 1),
    part(plate(0.13, 0.2), -0.16, 0.04, 0.42, 2),
    part(plate(0.13, 0.2), 0.16, 0.04, 0.42, 2),
  ]);
}

function createSwarm(gl) {
  const low = isLowPower();
  // An M5 draws 100,000 of them at 60 fps. This leaves room for slower machines,
  // and thin() for the slowest
  const size = low ? 96 : 192;
  const bots = low ? 6000 : 24000;
  const count = size * size;

  // half floats are a hair coarse for a robot 90 px tall, but always there
  const type = gl.extensions.has('EXT_color_buffer_float')
    ? THREE.FloatType
    : THREE.HalfFloatType;
  const target = () =>
    new THREE.WebGLRenderTarget(size, size, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      type,
      depthBuffer: false,
    });
  let pos = [target(), target()];
  let vel = [target(), target()];
  let here = [target(), target()];

  const name = textForm(['MUHANNAD', 'ALOBAIDI'], size, bots);
  const maps = {
    name,
    tag: textForm(['<MA/>'], size, bots),
    orbit: orbitForm(size, bots),
    ship: shipForm(size, bots),
    projectors: null, // once the room has been measured
  };
  for (const key in DRAWINGS) maps[key] = drawnForm(DRAWINGS[key], size, bots);
  // the robot, once for every way it can hold itself
  const bot = buildMascot();
  for (const pose in POSES) {
    if (LIKE[pose]) continue;
    strike(bot, pose);
    maps[pose] = meshForm(bot.root, size, bots);
  }
  bot.dispose();

  const u = {
    uPos: { value: null },
    uVel: { value: null },
    uFrom: { value: null },
    uTo: { value: null },
    uFromM: { value: new THREE.Matrix4() },
    uToM: { value: new THREE.Matrix4() },
    uFromSize: { value: 0.04 },
    uToSize: { value: 0.04 },
    uTime: { value: 0 },
    uDt: { value: 1 },
    uSnap: { value: 0 },
    uBegin: { value: -1 },
    uPace: { value: 1 },
    uDrag: { value: new THREE.Vector3() },
    uHalfW: { value: 1 },
    uShow: { value: 1 },
    uKeep: { value: 1 },
    uSpread: { value: 1 },
    uSwell: { value: 0 },
    uLock: { value: 0 },
    uRest: { value: new THREE.Vector2() },
    uBots: { value: bots },
    uCrowd: { value: 1 },
    uSize: { value: size },
    uScale: { value: 1 },
    uMouse: { value: new THREE.Vector3() },
    uBlast: { value: new THREE.Vector4() },
    uRogue: { value: new THREE.Vector4(9, 9, 9, 9) },
    uRogueMove: { value: new THREE.Vector4() },
  };

  u.uPos.value = pos[0].texture;
  u.uVel.value = vel[0].texture;

  // ── simulation
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const flat = new THREE.Camera();
  const pass = fragmentShader =>
    new THREE.ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader,
      uniforms: u,
      depthTest: false,
      depthWrite: false,
    });
  const velPass = pass(VEL_FRAG);
  const posPass = pass(POS_FRAG);
  const herePass = pass(HERE_FRAG);
  const run = (material, out) => {
    quad.material = material;
    gl.setRenderTarget(out);
    gl.render(quad, flat);
  };

  // ── drawing
  const refs = new Float32Array(count * 2);
  const ids = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    refs[i * 2] = ((i % size) + 0.5) / size;
    refs[i * 2 + 1] = (Math.floor(i / size) + 0.5) / size;
    ids[i] = i;
  }
  const body = botGeometry();
  const botGeo = new THREE.InstancedBufferGeometry();
  botGeo.setIndex(body.index);
  for (const key of ['position', 'normal', 'aPart']) botGeo.setAttribute(key, body.attributes[key]);
  botGeo.instanceCount = bots;
  botGeo.setAttribute('aRef', new THREE.InstancedBufferAttribute(refs.slice(0, bots * 2), 2));
  botGeo.setAttribute('aId', new THREE.InstancedBufferAttribute(ids.slice(0, bots), 1));
  // solid, but `transparent` so that they come after the veil
  const botMesh = new THREE.Mesh(
    botGeo,
    new THREE.ShaderMaterial({
      vertexShader: BOT_VERT,
      fragmentShader: BOT_FRAG,
      uniforms: u,
      transparent: true,
    })
  );
  let front = false;
  botMesh.onBeforeRender = () => {
    if (!front) return;
    gl.state.buffers.depth.setMask(true);
    gl.clearDepth();
  };
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  dustGeo.setAttribute('aRef', new THREE.BufferAttribute(refs, 2));
  dustGeo.setAttribute('aId', new THREE.BufferAttribute(ids, 1));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.ShaderMaterial({
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      uniforms: u,
      ...LIGHT,
    })
  );
  const swarm = new THREE.Group();
  swarm.add(botMesh, dust);
  swarm.children.forEach(o => (everywhere(o).renderOrder = LAYER.bots));

  return {
    u,
    maps,
    swarm,
    grain: Math.min(1, Math.sqrt(7200 / bots)), // the more, the smaller
    /* show this share of them. They are shuffled, so every shape stays whole */
    thin(crowd) {
      u.uCrowd.value = crowd;
      botGeo.instanceCount = Math.ceil(bots * crowd);
    },
    letters: name.letters,
    /* in front of everything drawn so far, whatever its depth */
    front(yes) {
      front = yes;
    },
    addProjectors(rig) {
      maps.projectors = projectorForm(rig, size, bots);
    },
    /* everyone's present spot, as a shape they can leave from */
    here() {
      run(herePass, here[1]);
      here.reverse();
      gl.setRenderTarget(null);
      return here[0].texture;
    },
    /* begin: start the trip over from there (0..1); snap: and be there */
    step(begin, snap) {
      u.uBegin.value = begin ?? -1;
      u.uSnap.value = snap ? 1 : 0;
      run(velPass, vel[1]);
      vel.reverse();
      u.uVel.value = vel[0].texture;
      run(posPass, pos[1]);
      pos.reverse();
      u.uPos.value = pos[0].texture;
      gl.setRenderTarget(null);
    },
    dispose() {
      [...pos, ...vel, ...here].forEach(t => t.dispose());
      Object.values(maps).forEach(m => m?.map.dispose());
      [velPass, posPass, herePass, botMesh.material, dust.material].forEach(m => m.dispose());
      [quad.geometry, botGeo, body, dustGeo].forEach(g => g.dispose());
    },
  };
}

/* The letter that won't behave: up, over, a try upside down, back in place. */
function misbehave(u, t, box) {
  u.uRogue.value.set(...box);
  const ease = (a, b) => THREE.MathUtils.smoothstep(t, a, b);
  const up = ease(0, 1.4) - 0.7 * (ease(2.6, 3.4) - ease(3.7, 4.5)) - ease(5.6, 6.8);
  const turned = Math.PI * (ease(1, 2.4) + ease(4.3, 5.7));
  // out toward you on the way up, back behind its neighbours to have a look
  const depth = up * 0.9 - 2.2 * (ease(1.6, 2.8) - ease(4.4, 5.8));
  u.uRogueMove.value.set(0, up * 1.05, depth, turned);
}

const NanoSwarm = ({ progress }) => {
  const gl = useThree(s => s.gl);
  const swarm = useMemo(() => createSwarm(gl), [gl]);
  useEffect(() => () => swarm.dispose(), [swarm]);

  const calm = useMemo(prefersReducedMotion, []);
  const s = useMemo(
    () => ({
      habit: 0,
      habitT: 0,
      letter: 0,
      // as the loading screen leaves them, and there already
      from: 'tag',
      to: 'tag',
      trip: TRIPS.arrive,
      along: WATCHED.map(() => 1), // how far the watched ones are
      poured: true, // the sound of them falling into place, once a trip
      hushed: null,
      begin: 1, // set for one frame when a trip starts
      snap: true,
      first: true, // they have yet to spell the name
      here: null,
      heading: 0, // section they are going to
      quiet: 0, // how long the scroll has been still
      errand: null, // 'out' to the brain and 'back'
      last: 0,
      drag: 0,
      lock: 0,
      veil: 0, // reduced motion: fade out, change, fade in
      settled: 0,
      left: 'fly', // the pose it was in when it was called away
      asked: false, // it is in its corner, ready to be asked
      blast: 0,
      stir: 0, // how much of the swarm is under way
      moved: 0, // when the cursor last did
      mouse: new THREE.Vector2(9, 9),
      m: [new THREE.Matrix4(), new THREE.Matrix4()],
      scale: new THREE.Vector3(),
      at: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      spin: new THREE.Quaternion(),
      nose: new THREE.Vector3(),
      back: 0, // how far the ship has turned round, to follow you out again
      e: new THREE.Euler(),
    }),
    []
  );

  useEffect(() => {
    const place = e => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      s.mouse.set(((e.clientX / w) * 2 - 1) * HALF * (w / h), (1 - (e.clientY / h) * 2) * HALF);
    };
    const move = e => {
      place(e);
      s.moved = performance.now();
    };
    const press = e => {
      if (progress.current > 0.1 && progress.current < 2.9) return;
      if (e.target.closest?.('a, button, input')) return;
      place(e);
      s.blast = 1;
      sounds.nudge();
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', press, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', press);
    };
  }, [progress, s]);

  useFrame(({ clock, size, camera }, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const t = clock.elapsedTime;
    const { u, maps, grain } = swarm;
    const scroll = progress.current;

    /* ── where to: off as soon as the scroll moves ── */
    let moved = scroll - s.last;
    if (Math.abs(moved) > SECTIONS / 2) moved -= Math.sign(moved) * SECTIONS;
    s.last = scroll;
    const near = Math.round(scroll);
    s.quiet = Math.abs(moved) > 1e-4 ? 0 : s.quiet + dt;
    // left halfway, they go to whichever section is closer
    if (Math.abs(scroll - near) < 0.02 || s.quiet > 0.5) s.heading = near % SECTIONS;
    else if (!s.quiet)
      s.heading = (moved > 0 ? Math.ceil(scroll) : Math.floor(scroll)) % SECTIONS;
    // the page slides out from under them, and they are slow to follow
    s.drag = damp(s.drag, clamp(moved / Math.max(dt, 1e-3), -1.6, 1.6), 7, dt);
    const aspect = size.width / size.height;
    const perPx = (2 * HALF) / size.height;

    if (nano.rig && !maps.projectors) swarm.addProjectors(nano.rig);

    /* ── the shapes, each with the matrix that puts it on the page ── */
    // letters fill the same share of a phone as of a desktop
    const wide = Math.min(1, (2 * HALF * aspect * 0.94) / 8.2);
    const shape = (key, m, pose = nano.form, leaving = false) => {
      switch (key) {
        case 'here':
          m.identity();
          return { map: s.here };
        case 'name':
        case 'tag':
          m.makeScale(wide, wide, wide);
          return { map: maps[key].map, size: maps[key].pitch * wide * 0.86 };
        case 'web':
        case 'app':
        case 'stack': {
          // a little higher than the middle: the line below needs its room
          const big = wide * 0.9;
          s.e.set(Math.sin(t * 0.6) * 0.07, Math.sin(t * 0.45) * 0.34, 0);
          m.compose(s.at.set(0, 0.32, 0), s.q.setFromEuler(s.e), s.scale.setScalar(big));
          return { map: maps[key].map, size: maps[key].pitch * big * 0.86 };
        }
        case 'face': {
          const big = 2.5 * Math.min(1, aspect * 1.4);
          s.e.set(Math.sin(t * 0.8) * 0.08, Math.sin(t * 0.55) * 0.4, 0);
          m.compose(s.at.set(0, -1.05 * (big / 2.5), 0), s.q.setFromEuler(s.e), s.scale.setScalar(big));
          return { map: maps.sit.map, size: 0.044 * grain * (big / 2.5) };
        }
        case 'projectors':
          toPage(camera, m);
          return { map: maps.projectors.map, size: 0.034 * grain };
        case 'wait': {
          const big = Math.min(0.5, wide * 0.9);
          s.e.set(Math.sin(t * 0.6) * 0.07, Math.sin(t * 0.45) * 0.34, 0);
          m.compose(s.at.set(0, 0.2, 0), s.q.setFromEuler(s.e), s.scale.setScalar(big));
          return { map: maps.wait.map, size: maps.wait.pitch * big * 0.86 };
        }
        case 'ship': {
          // it waits beside him while you come closer, is in at his ear before
          // you are, lets you catch up in the tunnel, and is off to the light.
          // The way back is the same way, with its nose to you
          s.at.copy(paint.ear).applyMatrix4(toPage(camera, m));
          const ahead = Math.max(0.1, PLANE - s.at.z);
          const inside = band(scroll, 1.42, 1.52); // from here his ear is behind you
          const ex = (s.at.x / ahead) * (1 - inside);
          const ey = (s.at.y / ahead) * (1 - inside);
          const enter = band(scroll, 1.35, 1.46);
          const deep = band(scroll, 1.52, 1.64);
          const off =
            PLANE +
            34 * (band(scroll, 1.36, 1.5) - band(scroll, 1.51, 1.65)) +
            16 * band(scroll, 1.7, 1.84);
          // the tunnel bends, the more the further down it
          const [bx, by] = bend(scroll);
          const curve = (HALF / PLANE) * off * clamp((off - PLANE) / 12, 0, 1);
          const sway = deep * (1 - band(scroll, 1.68, 1.8));
          const roomy = Math.min(1, aspect * 0.62);
          s.at.set(
            lerp(2.1 * roomy, ex * off, enter) + Math.sin(scroll * 21) * 0.7 * sway * roomy + bx * curve,
            lerp(-1.25 + Math.sin(t * 1.3) * 0.06, ey * off, enter) - 0.55 * deep + by * curve,
            PLANE - off
          );
          // nose to his ear; at first you see it from the side
          s.nose.set(ex * 14 - s.at.x * (1 - deep), ey * 14 - s.at.y * (1 - deep), -14 + off * 0.4);
          s.q.setFromUnitVectors(AHEAD, s.nose.normalize());
          const side = 1 - band(scroll, 1.12, 1.36);
          s.e.set(0.12 - 0.2 * side * (1 - s.back), 0.95 * side * (1 - 1.6 * s.back) + Math.PI * s.back, 0.3 * side + Math.cos(scroll * 21) * -0.5 * sway + Math.sin(t * 0.9) * 0.05);
          s.q.multiply(s.spin.setFromEuler(s.e));
          const big = 1.15 * (0.45 + 0.55 * roomy);
          m.compose(s.at, s.q, s.scale.setScalar(big));
          return { map: maps.ship.map, size: 0.024 * grain * big };
        }
        case 'desk':
          toPage(camera, m).multiply(nano.body);
          return { map: maps[LIKE[pose] ?? pose].map, size: 0.025 * grain };
        case 'dock':
          // it leaves from wherever it was showing you something
          spotMatrix((leaving && nano.where) || dock(size.width, size.height), size, m);
          return { map: maps.float.map, size: 0.026 * grain * m.elements[0] };
        default: {
          // round the brain
          const c = nano.core || { x: size.width / 2, y: size.height / 2 };
          s.at.set((c.x - size.width / 2) * perPx, (size.height / 2 - c.y) * perPx, 0);
          s.e.set(0.25, t * 1.1, 0.2);
          m.compose(
            s.at,
            s.q.setFromEuler(s.e),
            s.scale.setScalar(Math.min(125, size.width * 0.24) * perPx)
          );
          return { map: maps.orbit.map, size: 0.026 * grain };
        }
      }
    };

    /* ── what they should be ── */
    const [front, middle, tail] = s.along;
    const home = s.heading === 0;
    boot.drawn = true;
    const whole = tail > 0.98; // everyone is where they were going
    u.uRogue.value.set(9, 9, 9, 9);
    let wanted;
    let trip = TRIPS.scroll;
    if (home) {
      const [act, lasts] = HABITS[s.habit];
      wanted = !boot.open ? 'tag' : act === 'rogue' ? 'name' : act;
      if (s.first && boot.open) {
        s.first = false;
        trip = TRIPS.arrive;
      }
      if (whole && s.to === wanted && boot.open) {
        s.habitT += dt;
        trip = TRIPS.habit;
        if (act === 'rogue') {
          const now = s.habitT * SPEED;
          misbehave(u, now, swarm.letters[s.letter]);
          const past = x => now >= x && now - dt * SPEED < x;
          if (past(0.2) || past(1.7)) sounds.curious();
          if (past(5.3)) sounds.sorry();
        }
        if (s.habitT > lasts && !calm) {
          s.habit = (s.habit + 1) % HABITS.length;
          s.habitT = 0;
          const next = HABITS[s.habit][0];
          if (next === 'rogue') s.letter = (Math.random() * swarm.letters.length) | 0;
          wanted = next === 'rogue' ? 'name' : next;
        }
      }
    } else {
      s.habit = s.habitT = 0;
      if (s.heading === 1) {
        wanted = nano.released || CLOCK.done ? 'desk' : 'projectors';
        // the room is still loading (RoomWait has the words)
        if (wanted === 'projectors' && !maps.projectors) wanted = 'wait';
        if (s.to === 'projectors') trip = TRIPS.seat;
        // out of his head again: the ship comes after you, and lands
        if (!calm && scroll > 1.17) {
          wanted = 'ship';
          trip = TRIPS.back;
        } else if (s.to === 'ship') trip = TRIPS.ship;
      } else {
        // thinking: some go and look around in the brain
        const think = nano.mood === 'think' && !calm;
        if (think && nano.solid >= 1) s.errand = 'out';
        else if (!think && s.errand === 'out') s.errand = 'back';
        else if (s.errand === 'back' && whole) s.errand = null;
        wanted = s.errand === 'out' ? 'orbit' : 'dock';
        if (s.errand) trip = TRIPS.errand;
        // on the way in they are the ship you follow
        if (!calm && scroll > 1 && scroll < 1.8) {
          wanted = 'ship';
          trip = TRIPS.ship;
        }
      }
    }
    if (s.heading !== 2) s.errand = null;

    // it turns round on the spot when you do, or is built the right way round
    s.back = s.to === 'ship' ? damp(s.back, s.heading === 1 ? 1 : 0, 3.5, dt) : +(s.heading === 1);

    /* ── a new trip, from wherever they are ── */
    if (calm) s.veil = clamp(s.veil + (wanted === s.to ? -dt : dt) / 0.25, 0, 1);
    if (wanted !== s.to && (!calm || s.veil === 1)) {
      const sat = nano.solid > 0.5 ? nano.at : null;
      s.snap = !!sat && s.errand !== 'back'; // out of the solid robot
      s.from = s.snap ? sat : whole ? s.to : 'here';
      if (s.from === 'here') s.here = swarm.here();
      s.left = nano.form;
      s.to = wanted;
      if (home) nano.onAct?.(wanted);
      if (wanted === 'desk') nano.visit?.();
      s.trip = trip;
      s.begin = 0;
      s.along.fill(0);
      s.hushed?.();
      s.hushed = null;
      s.poured = false;
      s.lock = s.settled = 0;
    }
    const { pace, spread } = s.trip;
    WATCHED.forEach((order, i) => {
      // PACE: as in the shader
      const x = s.along[i];
      const rate = clamp((1.03 - x) * 4, 0, 1) / (pace * (1 + 1.1 * order));
      s.along[i] = calm ? 1 : Math.min(1, x + rate * dt * SPEED);
    });

    /* ── and click into place, the first ones first ── */
    if (!s.poured && s.along[0] > 0.9) {
      s.poured = true;
      const side = { desk: 0.35, dock: -0.8 };
      if (!calm && !s.errand) s.hushed = sounds.pour((pace * 1.05) / SPEED + 0.25, side[s.to]);
    }

    /* ── hand over to the solid robot once everyone is in place ── */
    const there = s.along[2] > 0.98;
    const onDesk = s.to === 'desk' && there && Math.abs(scroll - 1) < 0.2;
    const inDock = (s.to === 'dock' && there && s.heading === 2) || !!s.errand;
    // the beams start with the first arrivals, the rest join while they run
    nano.assembled =
      s.to === 'desk' || (s.to === 'projectors' && middle > 0.7);
    s.settled = onDesk || inDock ? s.settled + dt : 0;
    const arrived = s.settled > (calm ? 0 : 0.7) || !!s.errand;
    const holds = ['projectors', 'desk', 'dock', 'ship'].includes(s.to);
    s.lock = holds && front > 0.98 ? Math.min(0.2, s.lock + dt / (s.to === 'ship' ? 3 : 8)) : 0;
    const was = nano.solid;
    nano.stays = onDesk || inDock;
    if (nano.stays && arrived) {
      nano.at = onDesk ? 'desk' : 'dock';
      nano.solid = Math.min(1, nano.solid + dt / 0.6);
    } else nano.solid = Math.max(0, nano.solid - dt / 0.22);
    const { solid } = nano;
    if (was < 0.5 && solid >= 0.5) sounds.settle();
    const asked = inDock && nano.at === 'dock' && solid > 0.6;
    if (asked !== s.asked) nano.onDock?.((s.asked = asked));

    /* ── what that sounds like ── */
    const busy = s.along.reduce((sum, x) => sum + (4 * x * (1 - x)) / 3, 0);
    const heard = s.stir;
    s.stir = damp(s.stir, calm || solid >= 1 ? 0 : busy, 3, dt);
    if (s.stir > 0.004 || heard > 0.004) {
      const side = { desk: 0.35, dock: -0.8 };
      const x = lerp(side[s.from] || 0, side[s.to] || 0, middle);
      setSwarm(s.stir < 0.004 ? 0 : s.stir, x);
    }

    /* ── the swarm ── */
    const awake = solid < 1 || !!s.errand;
    if (awake) {
      const A = shape(s.from, s.m[0], s.left, true);
      const B = shape(s.to, s.m[1]);
      if (Math.abs(nano.crowd - u.uCrowd.value) > 0.002)
        swarm.thin(damp(u.uCrowd.value, nano.crowd, 1.2, dt));
      const plump = 1 / Math.sqrt(u.uCrowd.value); // fewer, but no thinner
      u.uFrom.value = A.map;
      u.uTo.value = B.map;
      u.uFromM.value.copy(s.m[0]);
      u.uToM.value.copy(s.m[1]);
      // the projectors stand all round the room; it is the room that counts
      const off = (key, m) =>
        key === 'projectors' && nano.rig
          ? s.at.copy(nano.rig.center).applyMatrix4(m).z - 5
          : m.elements[14];
      u.uRest.value.set(off(s.from, s.m[0]), off(s.to, s.m[1]));
      u.uFromSize.value = (A.size ?? B.size) * plump;
      u.uToSize.value = B.size * plump;
      u.uTime.value = t;
      u.uDt.value = dt * 60 * SPEED;
      u.uPace.value = pace;
      u.uSpread.value = spread;
      u.uHalfW.value = HALF * aspect;
      u.uScale.value = (size.height * gl.getPixelRatio()) / 2 / (HALF / PLANE);
      u.uSwell.value = damp(u.uSwell.value, home && !calm ? 1 : 0, 1.5, dt);
      u.uDrag.value.set(0, s.drag * 0.6, Math.abs(s.drag) * 1.3);
      if (calm || s.errand || s.to === 'ship') u.uDrag.value.setScalar(0);
      u.uLock.value = s.lock;
      u.uKeep.value = s.errand ? 0.09 : 1;
      // they fade as they turn back, or they would fly across the answer
      if (s.errand) u.uShow.value = s.errand === 'out' ? Math.min(1, middle * 4) : 1 - middle;
      else u.uShow.value = clamp((1 - solid) * 2, 0, 1) * (1 - s.veil);
      const over = performance.now() - s.moved < 4000 && home;
      u.uMouse.value.set(s.mouse.x, s.mouse.y, over && !calm ? 1 : 0);
      u.uBlast.value.set(s.mouse.x, s.mouse.y, calm ? 0 : s.blast * 0.05, 0);
      s.blast = 0;
      // and until it has landed, or the chair would cut it in two
      swarm.front(s.to === 'ship' || (s.from === 'ship' && middle < 0.8));
      swarm.step(calm ? 1 : s.begin, calm || s.snap);
      s.begin = null;
      s.snap = false;
    }
    swarm.swarm.visible = awake;
  });

  return <primitive object={swarm.swarm} />;
};

export default NanoSwarm;
