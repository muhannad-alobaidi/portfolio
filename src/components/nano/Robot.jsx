/* eslint-disable react/prop-types */
/* eslint-disable react/no-unknown-property */
/*
  The robot, once the swarm has settled into it. There is one, and it is either
  in the room or at its spot on the page (the ask bot).

  In the room it never does the same thing twice in a row: every visit it picks
  another spot and another way to be there, sitting on an edge, standing or on
  its back, and flies once round the desk before it lands. It stays put for a
  moment, and then gets on with its life (life.js). You can take it by the head
  and put it somewhere else: the pointer is handled here, the rest there.
*/
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cameraHome, getStage, setStage } from '../../utils/stage';
import { prefersReducedMotion } from '../../utils/device';
import { sounds } from '../../utils/sound';
import { HALF, LAYER, LIGHT, LIT, START, everywhere, fromPage, paint } from '../world/page';
import { takeGlobe } from './globe';
import { createLife } from './life';
import { createPaper } from './paper';
import { visible, watcher } from '../canvas/sight';
import { POSES, animate, buildMascot, land, play, strike } from './mascot';
import { dock, nano, spotMatrix } from './nano';
import { rest, spring } from '../brain/spring';
import { hush, say, speaking, talk, talking } from './speech';

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;

const NAP = 40000; // ms without a visitor doing anything
const LINGER = 4.5; // seconds it stays where it landed
const SIZE = 0.95;
const CRUISE = 4.4; // units a second
const HOLD = 1.05; // from its feet to where your hand has it
const SLIP = 7; // px the pointer has to move for a click to become a grab
/* the sound of what it does, where no words come with it */
const HEARD = { wave: 'hello', dance: 'happy', hop: 'happy', stretch: 'sleepy', peek: 'ask', nod: 'yes', puzzle: 'hmm' };

/* Where it can be. A yaw of 0 faces the front of the desk; standing up it turns
   to you instead. `edge`: nothing under it for a shadow to fall on. `by`: the
   place in life.js it sets out from. */
const SPOTS = [
  { pose: 'sit', at: [2.8, 2.62, 3.25], yaw: 1.3, by: 'outer' },
  { pose: 'sit', at: [-1.9, 2.62, 4.18], yaw: 0, by: 'left' },
  { pose: 'sit', at: [1.75, 2.62, 4.18], yaw: 0.1, by: 'right' },
  { pose: 'sit', at: [0.5, 4.6, 3.12], yaw: 0, edge: true, by: 'right' },
  { pose: 'stand', at: [1.9, 2.62, 3.65], by: 'lounge' },
  { pose: 'stand', at: [-1.85, 2.62, 3.75], by: 'left' },
  { pose: 'stand', at: [2.55, 2.11, -0.1], by: 'globe' },
  { pose: 'lie', at: [1.95, 2.62, 3.62], yaw: 0.35, by: 'lounge' },
  { pose: 'lie', at: [-1.7, 2.62, 3.72], yaw: 1.35, by: 'left' },
  { pose: 'lie', at: [2.55, 2.11, 0.1], yaw: 0.5, by: 'globe' },
].map(s => ({ ...s, at: new THREE.Vector3(...s.at) }));

// the lap: an ellipse that clears the desk, the monitor and him
const LAP = { x: -0.2, z: 1.6, rx: 4.3, rz: 3.95 };
const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;
const shortest = a => Math.atan2(Math.sin(a), Math.cos(a));
const round = a => ((a % TAU) + TAU) % TAU;
const lapAngle = v => Math.atan2((v.x - LAP.x) / LAP.rx, (v.z - LAP.z) / LAP.rz);
const onLap = (a, y) =>
  new THREE.Vector3(LAP.x + Math.sin(a) * LAP.rx, y, LAP.z + Math.cos(a) * LAP.rz);

/* A way from `start` round the desk and down to `end`. */
function plan(start, end) {
  const a0 = lapAngle(start);
  const gap = round(lapAngle(end) - a0);
  // the long way round, and never a token one
  let turn = gap >= Math.PI ? gap : gap - TAU;
  if (Math.abs(turn) < 4) turn = -Math.sign(turn) * (TAU - Math.abs(turn) + TAU);
  const steps = Math.max(4, Math.round(Math.abs(turn) / 0.55));
  const wave = Math.random() * TAU;
  const points = [start.clone()];
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    points.push(onLap(a0 + turn * k, lerp(start.y, 4.1, Math.min(1, k * 3)) + Math.sin(k * 7 + wave) * 0.5));
  }
  const last = points[points.length - 1];
  const above = Math.max(end.y + 1.35, 3.9);
  points.push(last.clone().lerp(end, 0.62).setY(above));
  points.push(end.clone().setY(end.y + 0.62));
  points.push(end.clone());
  return new THREE.CatmullRomCurve3(points, false, 'centripetal');
}

const SPARKS = 90;

/* The light it leaves behind. */
function buildTrail() {
  const at = new Float32Array(SPARKS * 3);
  const life = new Float32Array(SPARKS);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geometry.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 1 } },
    vertexShader: `
      uniform float uScale;
      attribute float aLife;
      varying float vLife;
      void main() {
        vLife = aLife;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = aLife > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = (0.03 + 0.05 * aLife) * uScale / -mv.z;
      }`,
    fragmentShader: `
      ${LIT}
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = pow(max(0.0, 1.0 - d), 1.6) * vLife * vLife;
        gl_FragColor = lit(mix(vec3(0.16, 0.62, 0.8), vec3(0.8, 1.0, 1.0), vLife) * a);
      }`,
    ...LIGHT,
  });
  const points = everywhere(new THREE.Points(geometry, material));
  points.renderOrder = LAYER.trail;
  let next = 0;
  let alive = 0;
  return {
    points,
    drop(v, spread) {
      const i = next++ % SPARKS;
      at[i * 3] = v.x + (Math.random() - 0.5) * spread;
      at[i * 3 + 1] = v.y + (Math.random() - 0.5) * spread;
      at[i * 3 + 2] = v.z + (Math.random() - 0.5) * spread;
      life[i] = 1;
      alive = 1;
    },
    step(dt) {
      points.visible = alive > 0;
      if (!alive) return;
      alive = 0;
      for (let i = 0; i < SPARKS; i++) {
        if (life[i] <= 0) continue;
        life[i] = Math.max(0, life[i] - dt / 1.3);
        at[i * 3 + 1] -= dt * 0.16;
        alive = 1;
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aLife.needsUpdate = true;
    },
  };
}

/* Its shadow in the poses that need more than a round one: how far it reaches
   along the way it faces, and where its middle is. */
const SHADE = {
  sit: { long: 0.34, on: -0.2 }, // on an edge, only the half that is on the desk
  lie: { long: 0.72, on: -0.25 },
  loaf: { long: 0.52, on: 0.2 },
  floor: { long: 0.52, on: 0.16 },
};
const ROUND = { long: 0.34, on: 0 };

/* Three small z's, one after the other, rising from wherever it sleeps. */
function buildSnores() {
  const quads = [0, 1, 2].map(i => {
    const g = new THREE.PlaneGeometry(2, 2);
    g.setAttribute('aTurn', new THREE.Float32BufferAttribute([i, i, i, i].map(n => n / 3), 1));
    return g;
  });
  const material = new THREE.ShaderMaterial({
    uniforms: { uAt: { value: new THREE.Vector3() }, uTime: { value: 0 }, uShow: { value: 0 } },
    vertexShader: `
      uniform vec3 uAt;
      uniform float uTime;
      attribute float aTurn;
      varying vec2 vAt;
      varying float vAge;
      void main() {
        vAt = position.xy;
        vAge = fract(uTime * 0.24 + aTurn);
        vec4 mv = viewMatrix * vec4(uAt + vec3(0.0, vAge * 0.8, 0.0), 1.0);
        float tilt = 0.25 * sin(vAge * 6.0 + aTurn * 9.0);
        vec2 p = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * position.xy;
        mv.xy += p * (0.035 + 0.075 * vAge) + vec2(vAge * 0.3 + sin(vAge * 7.0) * 0.04, 0.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      ${LIT}
      uniform float uShow;
      varying vec2 vAt;
      varying float vAge;
      float seg(vec2 p, vec2 a, vec2 b) {
        vec2 d = b - a;
        return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0));
      }
      void main() {
        float d = min(seg(vAt, vec2(-0.6, 0.65), vec2(0.6, 0.65)),
          min(seg(vAt, vec2(0.6, 0.65), vec2(-0.6, -0.65)), seg(vAt, vec2(-0.6, -0.65), vec2(0.6, -0.65))));
        float a = smoothstep(0.24, 0.12, d) * smoothstep(0.0, 0.15, vAge) * smoothstep(1.0, 0.55, vAge);
        gl_FragColor = lit(vec3(0.45, 0.95, 1.0) * a * uShow);
      }`,
    ...LIGHT,
  });
  const mesh = everywhere(new THREE.Mesh(mergeGeometries(quads), material));
  quads.forEach(g => g.dispose());
  mesh.renderOrder = LAYER.trail;
  mesh.visible = false;
  return mesh;
}

/* What it does to whatever it lands on: a soft shadow, and a ring of light. */
function buildGround() {
  const disc = (fragment, uniforms, blending) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
          varying vec2 vAt;
          void main() {
            vAt = position.xz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `varying vec2 vAt; ${fragment}`,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        ...blending,
      })
    );
    m.renderOrder = LAYER.trail;
    m.visible = false;
    return m;
  };
  const shadow = () =>
    disc(
      `uniform float uDark;
       void main() {
         float a = smoothstep(1.0, 0.1, length(vAt)) * uDark;
         gl_FragColor = vec4(0.0, 0.01, 0.02, a);
       }`,
      { uDark: { value: 0 } }
    );
  return {
    shadow: shadow(),
    fallen: shadow(), // of the globe
    // where it will land when you let go
    mark: disc(
      `${LIT}
       uniform float uShow;
       void main() {
         float r = length(vAt);
         float a = 0.55 * smoothstep(0.045, 0.0, abs(r - 0.8)) + 0.16 * smoothstep(0.85, 0.0, r);
         gl_FragColor = lit(vec3(0.29, 0.91, 1.0) * a * uShow);
       }`,
      { uShow: { value: 0 } },
      LIGHT
    ),
    ring: disc(
      `${LIT}
       uniform float uAge;
       void main() {
         float r = length(vAt);
         float w = 0.05 + 0.10 * uAge;
         float a = exp(-pow((r - 0.2 - 0.7 * uAge) / w, 2.0)) * pow(1.0 - uAge, 1.5);
         gl_FragColor = lit(vec3(0.29, 0.91, 1.0) * a);
       }`,
      { uAge: { value: 1 } },
      LIGHT
    ),
  };
}

const Robot = ({ progress }) => {
  const gl = useThree(s => s.gl);
  const scene = useThree(s => s.scene);
  const camera = useThree(s => s.camera);
  const get = useThree(s => s.get);
  const calm = useMemo(prefersReducedMotion, []);
  const bot = useMemo(buildMascot, []);
  const trail = useMemo(buildTrail, []);
  const ground = useMemo(buildGround, []);
  const snores = useMemo(buildSnores, []);
  const paper = useMemo(createPaper, []);
  const place = useRef(null);
  const mouse = useRef({ x: 0, y: 0, moved: 0, stirred: 0 });
  const press = useRef(null); // the pointer that is on it: { id, x, y, since }

  const s = useMemo(
    () => ({
      spot: null,
      path: null,
      takes: 6, // seconds
      t: 0, // into the tour
      rest: 0, // seconds since it landed
      begun: false, // with its own life
      yaw: 0,
      bank: 0,
      // what life.js asks of it
      form: 'stand',
      floor: 0, // height of what it is on
      gaze: null, // where it looks, or at you
      asleep: false,
      going: 0, // how much of a walk, 0..1
      tap: 0,
      jet: 0,
      // and in your hand
      grabbed: false,
      loose: false, // its life goes on although it never got to begin (reduced motion)
      ray: null,
      speed: new THREE.Vector3(),
      swing: new THREE.Vector2(),
      swung: new THREE.Vector2(),
      hang: 0, // 1: it turns about your hand and not about its feet
      kick: 0,
      wide: 0,
      trail: false,
      edge: false,
      visits: 0,
      shade: { ...ROUND },
      sparks: 0,
      on: {}, // the page: springs for where it is there, see guide.js
      ring: 1,
      was: null, // where it was solid last
      pos: new THREE.Vector3(),
      way: new THREE.Vector3(),
      look: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      lean: new THREE.Quaternion(),
      e: new THREE.Euler(0, 0, 0, 'YXZ'),
      scale: new THREE.Vector3(),
      m: new THREE.Matrix4(),
      page: new THREE.Matrix4(),
    }),
    []
  );

  const globe = useRef(null);
  const inSight = useMemo(watcher, []);
  const life = useMemo(
    () =>
      createLife({
        me: s, bot, camera, calm, paper, controls: () => get().controls, globe: () => globe.current,
      }),
    [s, bot, camera, calm, paper, get]
  );

  useEffect(() => {
    bot.root.traverse(o => (o.renderOrder = LAYER.robot));

    nano.visit = () => {
      // in the room it is this camera; on the way there, the one it will be
      const here = Math.abs(progress.current - 1) < 0.03;
      const home = cameraHome.current ?? START;
      const eye = here ? camera.position : home.pos;
      const facing = Math.atan2(eye.x, eye.z);

      const other = SPOTS.filter(o => o !== s.spot && o.pose !== s.spot?.pose);
      // not with its back to you, if that can be helped
      const seen = other.filter(o => o.yaw === undefined || Math.cos(o.yaw - facing) > -0.1);
      const list = seen.length ? seen : other;
      s.spot = list[(Math.random() * list.length) | 0];
      life.stop(true);
      s.floor = s.spot.at.y;
      s.gaze = null;
      s.asleep = s.begun = s.loose = s.edge = s.trail = false;
      s.kick = s.wide = s.hang = 0;
      s.swing.set(0, 0);
      s.swung.set(0, 0);
      s.going = s.tap = s.jet = 0;
      s.facing = s.spot.yaw ?? facing;

      // it gathers close by, a little to the left, and leaves from there
      const ahead = s.way.copy(home.look).sub(eye).normalize();
      const start = eye.clone().addScaledVector(ahead, 4.3);
      start.x -= Math.cos(facing) * 1.5;
      start.z += Math.sin(facing) * 1.5;
      start.y += 0.35;
      s.path = calm ? null : plan(start, s.spot.at);
      s.takes = s.path ? clamp(s.path.getLength() / CRUISE, 5, 9) : 0;
      s.t = 0;
      s.rest = calm ? 9 : 0;
      s.bank = 0;
      s.pos.copy(calm ? s.spot.at : start);
      s.yaw = calm ? s.facing : facing;
      nano.form = calm ? s.spot.pose : 'fly';
      put();
    };
    const put = () => {
      s.e.set(0, s.yaw, s.bank);
      s.q.setFromEuler(s.e);
      if (s.hang > 0.001) {
        // its feet trail behind your hand
        const { x, y } = s.swing;
        s.lean.setFromEuler(s.e.set(x * s.hang, 0, y * s.hang));
        s.q.premultiply(s.lean);
        s.way.set(0, HOLD, 0).applyQuaternion(s.lean);
        s.look.copy(s.pos).sub(s.way).y += HOLD;
      } else s.look.copy(s.pos);
      nano.body.compose(s.look, s.q, s.scale.setScalar(SIZE));
    };
    s.put = put;
    nano.cheer = () => play(bot, 'hop');
    nano.order = () => life.fetch();
    nano.command = what => {
      if (!what) return life.stop();
      life.ask(what);
      if (what === 'cv') paper.load(gl);
      if (calm) s.loose = true;
    };
    bot.heard = act => HEARD[act] && sounds.speak(HEARD[act]);
    s.landed = () => {
      s.ring = 0;
      ground.ring.position.copy(s.pos).y += 0.012;
    };
    // with reduced motion it stays as you leave it
    s.done = () => {
      s.loose = false;
      s.facing = s.yaw;
      s.spot = { pose: s.form, at: s.pos.clone(), edge: s.edge, by: 'right' };
    };

    /* the hand */
    const pointer = new THREE.Vector2();
    const caster = new THREE.Raycaster();
    s.ray = () => {
      caster.setFromCamera(pointer, camera);
      return caster.ray;
    };
    // not so far out that the rest of it would be off the page
    const aim = e =>
      pointer.set(
        clamp((e.clientX / window.innerWidth) * 2 - 1, -0.93, 0.93),
        clamp(1 - (e.clientY / window.innerHeight) * 2, -0.72, 0.86)
      );
    const grab = () => {
      const p = press.current;
      if (p.held || !nano.stays || nano.at !== 'desk') return;
      p.held = true;
      s.t = 1; // the tour is over, if it was still on it
      s.rest = LINGER + 1;
      s.begun = s.loose = s.grabbed = true;
      s.bank = 0;
      document.body.style.cursor = 'grabbing';
      life.grab();
    };
    const release = () => {
      const p = press.current;
      if (!p) return;
      press.current = null;
      clearTimeout(p.timer);
      s.grabbed = false;
      document.body.style.cursor = 'auto';
      const { controls } = get();
      if (controls) controls.enabled = true;
      return p;
    };
    s.release = release;
    s.press = e => {
      aim(e);
      get().controls.enabled = false; // the room stays put meanwhile
      press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, held: false, timer: setTimeout(grab, 260) };
    };
    const drag = e => {
      const p = press.current;
      if (!p || e.pointerId !== p.id) return;
      aim(e);
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLIP) grab();
    };
    let dropped = 0;
    const drop = e => {
      if (!press.current || e.pointerId !== press.current.id) return;
      const { held } = release();
      if (held) dropped = performance.now();
      else if (e.type === 'pointerup') s.poke();
    };
    // the click that comes after isn't meant for whatever it was dropped on
    const noClick = e => {
      if (performance.now() - dropped < 60) e.stopPropagation();
    };
    // nor is the finger that holds it scrolling the page
    const noScroll = e => press.current && e.cancelable && e.preventDefault();
    const canvas = gl.domElement;
    window.addEventListener('pointermove', drag);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
    window.addEventListener('click', noClick, true);
    canvas.addEventListener('touchstart', noScroll, { passive: false });
    canvas.addEventListener('touchmove', noScroll, { passive: false });
    s.poke = () => {
      if (life.poke()) return;
      say('poke');
      const hands = { lie: 'wave', floor: 'nod', carry: 'nod', push: 'nod', loaf: 'nod', stoop: 'nod', haul: 'nod' };
      play(bot, hands[nano.form] ?? 'hop');
    };

    const stir = () => (mouse.current.stirred = performance.now());
    const move = e => {
      const m = mouse.current;
      m.x = ((e.clientX / window.innerWidth) * 2 - 1) * HALF * (window.innerWidth / window.innerHeight);
      m.y = (1 - (e.clientY / window.innerHeight) * 2) * HALF;
      m.moved = m.stirred = performance.now();
    };
    stir();
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('scroll', stir, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('scroll', stir);
      release();
      window.removeEventListener('pointermove', drag);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', drop);
      window.removeEventListener('click', noClick, true);
      canvas.removeEventListener('touchstart', noScroll);
      canvas.removeEventListener('touchmove', noScroll);
      life.stop();
      hush();
      setStage({ globe: 'up' });
      globe.current?.reset();
      globe.current?.dispose();
      globe.current = null;
      nano.visit = nano.cheer = nano.order = nano.command = null;
      nano.solid = 0;
      nano.at = null;
    };
  }, [bot, calm, camera, get, gl, ground, life, paper, progress, s]);

  useEffect(
    () => () => {
      bot.dispose();
      paper.dispose();
      for (const o of [trail.points, ground.shadow, ground.fallen, ground.ring, ground.mark, snores]) {
        o.geometry.dispose();
        o.material.dispose();
      }
    },
    [bot, trail, ground, snores, paper]
  );

  /* so that its entrance isn't a hitch: once the room's lights are there, its
     shaders are compiled with them */
  const warmed = useRef(false);
  const spark = useMemo(() => v => trail.drop(v, 0.05), [trail]);

  useFrame(({ clock, size }, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const t = clock.elapsedTime;
    const { solid } = nano;
    const root = place.current;
    if (!warmed.current && scene.environment) {
      warmed.current = true;
      root.visible = true;
      gl.compile(root, camera, scene);
      gl.compile(paper.group, camera, scene);
    }

    trail.step(dt);
    paper.step(dt, camera, spark);
    const it = globe.current;
    if (it) {
      if (paint.room <= 0) it.reset();
      else it.step(dt);
      const { fallen } = ground;
      const high = it.height;
      fallen.visible = !it.up;
      fallen.position.set(it.at.x, it.at.y - high + 0.01, it.at.z);
      fallen.scale.setScalar(0.3 + high * 0.12);
      fallen.material.uniforms.uDark.value = 0.6 * paint.room * (1 - smoothstep(high, 0, 1.8));
    }
    const inRoom = nano.at === 'desk' && solid > 0;
    if (press.current && (!nano.stays || !inRoom)) s.release(); // called away
    const state = !it || it.up || paint.room <= 0 ? 'up' : life.fetching ? 'fetch' : it.down ? 'down' : 'up';
    if (state !== getStage().globe) setStage({ globe: state });
    if (state === 'down' && talk.order) {
      // over the globe, for as long as that can be seen
      const seen = visible(s.way.copy(it.at), camera);
      s.way.setY(it.at.y + 0.42).project(camera);
      const onPage = s.way.z < 1 && Math.abs(s.way.x) < 0.96 && Math.abs(s.way.y) < 0.96;
      talk.order.dataset.seen = inSight(seen && onPage, dt);
      const x = clamp(((s.way.x + 1) / 2) * size.width, 76, size.width - 76 - (size.width > 767 ? 70 : 0));
      const y = clamp(((1 - s.way.y) / 2) * size.height, 110, size.height - 96);
      talk.order.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
    const { mark } = ground;
    const shown = mark.material.uniforms.uShow;
    shown.value = damp(shown.value, inRoom && s.grabbed ? 0.8 : 0, 9, dt);
    mark.visible = shown.value > 0.01;
    s.ring = Math.min(1, s.ring + dt / 0.8);
    ground.ring.visible = s.ring < 1 && paint.room > 0;
    ground.ring.material.uniforms.uAge.value = s.ring;
    ground.shadow.visible = inRoom && !s.edge && (s.begun || !s.spot.edge);

    root.visible = solid > 0;
    nano.touring = inRoom && solid >= 1 && !!s.path && s.t < 1;
    snores.visible = false;
    if (!root.visible || !nano.stays || (nano.at !== 'desk' && !nano.guide)) if (talking()) hush();
    if (!root.visible) {
      s.was = null;
      return;
    }
    bot.solid.value = solid;
    const fresh = s.was !== nano.at;
    s.was = nano.at;

    /* ── on the page: the ask bot ── */
    if (nano.at === 'dock') {
      const { guide } = nano;
      const goal = guide || dock(size.width, size.height);
      const { on } = s;
      if (fresh) {
        strike(bot, 'float', t);
        for (const key of ['x', 'y', 'unit', 'z']) on[key] = rest(goal[key] || 0);
        on.yaw = on.stand = 0;
      }
      // from its corner to whatever it is showing you, and back
      const glide = calm ? 0.01 : guide?.walk === undefined && !guide?.pull ? 1.05 : 0.35;
      const px = spring(on.x, goal.x, dt, glide);
      const py = spring(on.y, goal.y, dt, glide);
      const unit = spring(on.unit, goal.unit, dt, glide);
      // in front of the pictures, which are solid
      const z = spring(on.z, guide ? 1 : 0, dt, glide);
      nano.where = { x: px, y: py, unit, z };
      nano.near = Math.hypot(px - goal.x, py - goal.y) < unit * 0.4;
      const going = Math.hypot(on.x.s, on.y.s) / unit; // its own lengths a second
      const walks = guide?.walk !== undefined;
      const flies = walks && guide.fly; // over the gap in the road
      const moving = walks ? +flies : smoothstep(going, 0.6, 2.2);
      const pose = !guide ? 'float' : guide.pull ? 'push' : walks && !flies ? 'stand' : moving > 0.5 ? 'fly' : guide.pose || 'float';
      const stands = pose === 'stand';
      on.stand = damp(on.stand, stands ? 1 : 0, 6, dt);

      // held up by its jets: it rises on a push, sinks, and never quite hangs level
      const air = 1 - on.stand;
      const push = calm ? 0 : Math.sin(t * 1.4) * air;
      spotMatrix(nano.where, size, s.m, push * 4 * solid);
      s.pos.setFromMatrixPosition(s.m);
      root.matrix.multiplyMatrices(fromPage(camera, s.page), s.m);
      if ((flies || (going > 1.5 && !walks)) && !calm) {
        s.sparks += dt * 40;
        while (s.sparks > 1) {
          s.sparks--;
          trail.drop(s.way.copy(s.pos).applyMatrix4(s.page), 0.08);
        }
      }
      let heading = 0.5;
      if (guide) {
        heading = guide.dir * 0.55;
        if (guide.pull) heading = guide.dir * 1.05;
        else if (walks) heading = lerp(heading, guide.heading, guide.walk);
        else heading = lerp(heading, Math.sign(on.x.s) * 0.95, moving);
      }
      on.yaw = calm ? heading - POSES[pose].turn : damp(on.yaw, heading - POSES[pose].turn, 5, dt);
      if (guide?.tilt) root.matrix.multiply(s.page.makeRotationX(guide.tilt));
      if (!calm)
        root.matrix.multiply(
          s.page.makeRotationZ((Math.sin(t * 0.9) * 0.05 * air - clamp(on.x.s / unit, -4, 4) * 0.07 * moving) * solid)
        );
      root.matrix.multiply(s.page.makeRotationY(on.yaw));

      const m = mouse.current;
      if (guide && (guide.fresh || moving > 0.5)) {
        // at what it is about, and then at you
        s.look.set((guide.look[0] - px) / unit, (py - guide.look[1]) / unit - 0.7, 1.7);
      } else if (performance.now() - m.moved < 5000) {
        s.look.set(m.x - s.pos.x, m.y - s.pos.y - 0.4, 2.4);
      } else s.look.set(guide ? 0 : 0.8, 0.12, 2.2);
      s.look.applyAxisAngle(UP, -on.yaw);
      if (nano.act) {
        if (!calm) play(bot, nano.act);
        nano.act = null;
      }
      bot.lamp.value = 1.15;
      const jets = solid < 1 || stands ? 0 : 0.75 + 0.35 * moving + 0.2 * (calm ? 0 : Math.cos(t * 1.4));
      bot.now.jet = damp(bot.now.jet, jets, 5, dt);
      bot.now.walk = damp(bot.now.walk, walks && !flies ? guide.walk : 0, 8, dt);
      bot.now.stride += 11.5 * bot.now.walk * dt;
      const line = speaking();
      const his = line?.who === 'host' && guide?.host;
      const mood = !guide ? nano.mood : line && !his ? 'talk' : 'busy';
      animate(bot, calm ? 0 : t, calm ? 1 : dt, { pose, look: s.look, mood });
      root.matrixWorldNeedsUpdate = true;
      if (guide && talking() && talk.guide) {
        // away from what it is about, its tail stays over its head
        const half = (talk.guide.lastElementChild?.offsetWidth ?? 180) / 2;
        const [tx, top, feet] = his || [px, py - unit * 1.42, guide.host?.[2] ?? py + 4];
        const x = clamp(tx + (his ? guide.dir : -guide.dir) * (half - 26), half + 8, size.width - half - 8 - (size.width > 767 ? 70 : 0));
        const y = guide.under ? feet : Math.max(70, top);
        talk.guide.dataset.under = !!guide.under;
        talk.guide.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        talk.guide.style.setProperty('--tail', `${clamp(tx - x, 18 - half, half - 18).toFixed(1)}px`);
      }
      return;
    }

    /* ── in the room ── */
    if (fresh) {
      strike(bot, nano.form, t);
      s.sparks = 0;
      globe.current ??= takeGlobe(scene, (at, force) => {
        sounds.thud(force);
        if (force > 0.35) {
          s.ring = 0;
          ground.ring.position.set(at.x, 0.075, at.z);
          nano.notice = { at: at.clone(), until: performance.now() + 2200 };
        }
      });
    }
    const idle = performance.now() - mouse.current.stirred > NAP;
    let living = false;
    let speed = 0;
    if (s.path && s.t < 1 && solid >= 1 && nano.stays) {
      s.t = Math.min(1, s.t + dt / s.takes);
      // off gently, and down more gently still
      const k = lerp(s.t, s.t * s.t * (3 - 2 * s.t), 0.8);
      const before = s.look.copy(s.pos);
      s.path.getPointAt(k, s.pos);
      speed = s.pos.distanceTo(before) / Math.max(dt, 1e-3);
      s.path.getTangentAt(k, s.way);
      const landing = smoothstep(k, 0.8, 0.93);
      const ahead = Math.atan2(s.way.x, s.way.z);
      const turn = shortest(ahead + shortest(s.facing - ahead) * landing - s.yaw);
      const step = turn * (1 - Math.exp(-5 * dt));
      s.yaw += step;
      s.bank = damp(s.bank, clamp((-step / Math.max(dt, 1e-3)) * 0.32, -0.55, 0.55) * (1 - landing), 4, dt);

      // straightens up as it comes down
      if (k > 0.94) nano.form = s.spot.pose === 'sit' ? 'sit' : 'stand';
      if (s.t >= 1) {
        land(bot);
        s.ring = 0;
        ground.ring.position.copy(s.spot.at).y += 0.012;
        sounds.settle();
        bot.now.next = t + 3.5;
        say(s.visits++ ? 'back' : 'arrive', s.visits > 1 ? undefined : 4);
      }

      s.sparks += dt * 46 * clamp(speed / CRUISE, 0, 1);
      while (s.sparks > 1) {
        s.sparks--;
        trail.drop(s.pos, 0.16);
      }
    } else if (!s.path || s.t >= 1) {
      s.bank = damp(s.bank, 0, 6, dt);
      s.rest += dt;
      living = s.loose || (!calm && s.rest > (life.asked ? 0.6 : LINGER));
      if (!living) {
        s.yaw += shortest(s.facing - s.yaw) * (1 - Math.exp(-6 * dt));
        // it lands on its feet, and only then lies down
        if (s.rest > 0.7) nano.form = s.spot.pose;
      } else if (nano.stays) {
        if (!s.begun) life.begin(s.spot);
        s.begun = true;
        life.step(dt, idle);
        nano.form = s.form;
        if (s.trail) {
          s.sparks += dt * 34;
          while (s.sparks > 1) {
            s.sparks--;
            trail.drop(s.pos, 0.16);
          }
        }
        bot.now.tap = damp(bot.now.tap, s.tap, 8, dt);
      } else {
        // called away: hands off everything
        life.stop();
        s.going = s.jet = 0;
        s.edge = false;
      }
      bot.now.walk = damp(bot.now.walk, s.going, 10, dt);
    }
    // hanging, it swings: a pendulum pulled along by its top
    s.hang = damp(s.hang, s.grabbed ? 1 : 0, s.grabbed ? 9 : 5, dt);
    const { swing, swung } = s;
    const pull = s.grabbed ? 0.16 : 0;
    swung.x += ((clamp(s.speed.z * pull, -0.8, 0.8) - swing.x) * 62 - swung.x * 6.5) * dt;
    swung.y += ((clamp(-s.speed.x * pull, -0.8, 0.8) - swing.y) * 62 - swung.y * 6.5) * dt;
    swing.addScaledVector(swung, dt);
    bot.now.kick = s.kick;
    bot.now.wide = s.wide;
    s.put();
    mark.position.set(s.pos.x, s.floor + 0.012, s.pos.z);
    mark.scale.setScalar(0.42);
    root.matrix.copy(nano.body);
    root.matrixWorldNeedsUpdate = true;

    const height = Math.max(0, s.pos.y - s.floor);
    const { shadow } = ground;
    const { shade } = s;
    const aim = (s.rest > 0.7 && SHADE[nano.form]) || ROUND;
    shade.long = damp(shade.long, aim.long, 5, dt);
    shade.on = damp(shade.on, aim.on, 5, dt);
    shadow.position.set(
      s.pos.x + Math.sin(s.yaw) * shade.on,
      s.floor + 0.008,
      s.pos.z + Math.cos(s.yaw) * shade.on
    );
    shadow.rotation.y = s.yaw;
    shadow.scale.set(0.34 + height * 0.1, 1, shade.long + height * 0.1);
    shadow.material.uniforms.uDark.value =
      0.55 * solid * paint.room * (1 - smoothstep(height, 0.1, s.grabbed ? 2.6 : 1.2));

    // it looks where it is going, and at you as often as it can
    const eyes = 0.7 * SIZE;
    s.look.copy(s.gaze ?? camera.position).applyMatrix4(s.m.copy(nano.body).invert());
    s.look.y -= eyes;
    const aloft = s.path && s.t < 1;
    const thrust = aloft && height > 0.12 ? 0.5 + 0.6 * clamp(speed / CRUISE, 0, 1) : s.jet;
    bot.now.jet = damp(bot.now.jet, thrust, 7, dt);
    bot.lamp.value = 0.2;
    animate(bot, calm ? 0 : t, calm ? 1 : dt, {
      pose: nano.form,
      look: s.look,
      // in its own life it does nothing by itself
      mood: talking() ? 'talk' : living ? 'busy' : 'idle',
      sleepy: s.asleep || (!calm && !aloft && !living && idle && !getStage().phone),
    });
    life.after();
    paper.held(nano.body, camera, dt);

    if (talking() && talk.bubble) {
      bot.parts.antenna.updateWorldMatrix(true, false);
      s.way.setFromMatrixPosition(bot.parts.antenna.matrixWorld);
      // over its feet, when those are up
      s.way.y = Math.max(s.way.y + 0.24, nano.form === 'dive' ? s.pos.y + 1.15 : 0);
      s.way.project(camera);
      const x = ((s.way.x + 1) / 2) * size.width;
      const y = Math.max(64, ((1 - s.way.y) / 2) * size.height);
      // it gives way at the edges, and its tail stays where it is
      const half = (talk.bubble.lastElementChild?.offsetWidth ?? 120) / 2;
      const at = clamp(x, half + 10, size.width - half - 10 - (size.width > 767 ? 70 : 0));
      talk.bubble.style.transform = `translate(${at.toFixed(1)}px, ${y.toFixed(1)}px)`;
      talk.bubble.style.setProperty('--tail', `${clamp(x - at, 18 - half, half - 18).toFixed(1)}px`);
    }

    const drowsy = bot.now.sleepy * solid * paint.room;
    if (drowsy > 0.05) {
      snores.visible = true;
      snores.material.uniforms.uTime.value = t;
      snores.material.uniforms.uShow.value = drowsy;
      bot.parts.head.updateWorldMatrix(true, false);
      snores.material.uniforms.uAt.value.setFromMatrixPosition(bot.parts.head.matrixWorld).y += 0.5;
    }
  });

  const awake = () =>
    nano.at === 'desk' && nano.solid >= 1 && nano.stays && !getStage().phone && !getStage().monitor && !getStage().laptop;
  return (
    <>
      <group ref={place} matrixAutoUpdate={false} visible={false}>
        <primitive object={bot.root} />
        {/* what you take hold of: simpler than the robot, and easier to hit */}
        <mesh
          visible={false}
          position={[0, 0.62, 0]}
          onPointerDown={e => {
            if (!awake() || !e.isPrimary || e.button) return;
            e.stopPropagation();
            s.press(e);
          }}
          onClick={e => awake() && e.stopPropagation()}
          onPointerOver={e => {
            if (!awake()) return;
            e.stopPropagation();
            document.body.style.cursor = 'grab';
          }}
          onPointerOut={() => {
            if (!press.current) document.body.style.cursor = 'auto';
          }}
        >
          <boxGeometry args={[0.8, 1.2, 0.62]} />
        </mesh>
      </group>
      <primitive object={paper.group} />
      <primitive object={trail.points} />
      <primitive object={ground.shadow} />
      <primitive object={ground.fallen} />
      <primitive object={ground.mark} />
      <primitive object={snores} />
      <primitive object={ground.ring} />
    </>
  );
};

export default Robot;
