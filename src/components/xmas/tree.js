/*
  The Christmas tree behind him: branches, a string of lights, a star, and hooks
  for decorations. A dozen hang there already; the robot adds the others, and what
  a visitor had it hang is still there on their next visit.
*/
import * as THREE from 'three';
import { LIGHT, LIT } from '../world/page';
import { isLowPower } from '../../utils/device';
import { Q, ball, box, dice, fuse, rod, spring, star } from './shapes';

export const TREE = new THREE.Vector3(-1.9, 0.05, -3.05);
const BOTTOM = 0.62;
const TOP = 4.05;
const WIDE = 1.38;
const TIERS = 7;

/* how far its branches reach, that high */
export function reach(y) {
  const t = THREE.MathUtils.clamp((y - BOTTOM) / (TOP - BOTTOM), 0, 1);
  const saw = 1 - ((t * TIERS) % 1);
  return WIDE * (1 - t) ** 0.92 * (0.8 + 0.2 * saw) + 0.03;
}

/* ── where things hang ── */
const HOOKS = 36;
const FIRST = 12;
const KEY = 'xmas-tree';
const KINDS = 5;
export const BIG = 1.3; // they have to be seen from across the room
const makeHooks = () => Array.from({ length: HOOKS }, (_, i) => {
  // even over the surface: more of them where it is wide
  const t = 1 - Math.sqrt(1 - (i + 0.5) / HOOKS);
  const y = BOTTOM + 0.12 + t * (TOP - BOTTOM) * 1.02;
  const a = i * 2.39996;
  const r = reach(y + 0.2) * 1.04 + 0.04; // the branches hang down
  return { a, y, at: new THREE.Vector3(Math.sin(a) * r, y - 0.05, Math.cos(a) * r), kind: (i * 2 + (i % 3)) % KINDS, age: -1 };
});
const saved = () => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(list)) return list.filter(i => Number.isInteger(i) && i >= 0 && i < HOOKS);
  } catch {
    // no storage, no memory
  }
  return [];
};
const save = list => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // see above
  }
};

/* baubles, a candy cane, a snowflake, and the robot's own idea of a decoration */
function shapes() {
  const cap = () => [rod(0.03, 0.04, 10).translate(0, 0.135, 0), '#e8c46a'];
  const bauble = (colour, band) =>
    fuse([ball(0.13), colour], [new THREE.TorusGeometry(0.128, 0.011, 8, 28).rotateX(Q), band], cap());
  const crook = new THREE.CatmullRomCurve3(
    [[0, -0.2], [0, 0], [0, 0.1], [0.035, 0.165], [0.09, 0.165], [0.125, 0.1], [0.125, 0.06]].map(([x, y]) => new THREE.Vector3(x - 0.04, y, 0))
  );
  const cane = new THREE.TubeGeometry(crook, 40, 0.031, 9).toNonIndexed();
  const stripes = new Float32Array(cane.attributes.position.count * 3);
  const [red, white] = [new THREE.Color('#d3202f'), new THREE.Color('#fff6ee')];
  // toNonIndexed keeps the faces in order: 9 sides, 2 triangles, 3 corners a ring
  for (let i = 0; i < stripes.length / 3; i++) (Math.floor(i / 54 / 3) % 2 ? red : white).toArray(stripes, i * 3);
  cane.setAttribute('color', new THREE.BufferAttribute(stripes, 3));
  const flake = [];
  for (let i = 0; i < 3; i++) {
    const turn = g => g.rotateZ((i * Math.PI) / 3);
    flake.push([turn(box(0.022, 0.32, 0.022)), '#e9fbff']);
    for (const s of [-1, 1])
      for (const k of [-1, 1])
        flake.push([turn(box(0.016, 0.085, 0.018).rotateZ(k * 0.9).translate(k * 0.03, s * 0.1, 0)), '#9fe9ff']);
  }
  const head = fuse(
    [new THREE.CapsuleGeometry(0.085, 0.09, 6, 16).rotateZ(Q), '#e4edf3'],
    [box(0.17, 0.09, 0.03, 0, 0, 0.075), '#06121b'],
    [box(0.026, 0.045, 0.012, -0.038, 0.004, 0.092), '#7df4ff'],
    [box(0.026, 0.045, 0.012, 0.038, 0.004, 0.092), '#7df4ff'],
    [rod(0.006, 0.05, 6).translate(0, 0.105, 0), '#93a9b8'],
    [ball(0.018, 0, 0.138, 0), '#ffb44d']
  );
  return [bauble('#c4162a', '#f3cf73'), cane, bauble('#e6ab2e', '#fff1c4'), fuse(...flake), head];
}

function branches() {
  const low = isLowPower();
  const count = low ? 800 : 1500;
  const roll = dice(77);
  // a flat, pointed twig, along +z from where it grows
  const twig = new THREE.ConeGeometry(0.105, 1, 5, 1).rotateX(Q).translate(0, 0, 0.5).scale(1, 0.55, 1);
  const material = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  const mesh = new THREE.InstancedMesh(twig, material, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const colour = new THREE.Color();
  const [deep, fresh, snow] = ['#0c3a26', '#2b7a48', '#dcedf2'].map(c => new THREE.Color(c));
  for (let i = 0; i < count; i++) {
    const t = 1 - Math.sqrt(1 - ((i + 0.5) / count) * 0.995);
    const y = BOTTOM + t * (TOP - BOTTOM);
    const a = i * 2.39996 + roll() * 0.5;
    const r = reach(y) * (0.88 + roll() * 0.2);
    const long = Math.min(r, 0.34 + 0.32 * (1 - t));
    p.set(Math.sin(a) * (r - long), y + 0.12, Math.cos(a) * (r - long));
    e.set(0.34 + roll() * 0.3, a + (roll() - 0.5) * 0.5, 0);
    m.compose(p, q.setFromEuler(e), s.set((low ? 1.3 : 1) * (0.8 + roll() * 0.4), 1, long));
    mesh.setMatrixAt(i, m);
    colour.copy(deep).lerp(fresh, roll() * 0.9);
    if (roll() < 0.13) colour.lerp(snow, 0.75);
    mesh.setColorAt(i, colour);
  }
  mesh.computeBoundingSphere();
  return mesh;
}

/* the string of lights: round and round, each with a rhythm of its own */
function lights() {
  const COUNT = 150;
  const at = [];
  const tone = [];
  for (let i = 0; i < COUNT; i++) {
    const t = (i / COUNT) ** 0.82;
    const y = BOTTOM + 0.1 + t * (TOP - BOTTOM - 0.25);
    const a = t * Math.PI * 2 * 7.5;
    const r = reach(y) + 0.02;
    at.push(Math.sin(a) * r, y - 0.02, Math.cos(a) * r);
    tone.push((i * 0.6180339) % 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('aTone', new THREE.Float32BufferAttribute(tone, 1));
  const points = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uShow: { value: 0 }, uPulse: { value: 0 }, uFade: { value: 1 } },
      vertexShader: `
        uniform float uTime, uScale, uShow, uPulse;
        attribute float aTone;
        varying vec3 vTone;
        varying float vOn;
        void main() {
          vec3 warm = vec3(1.0, 0.72, 0.34);
          vTone = aTone < 0.55 ? warm : aTone < 0.72 ? vec3(1.0, 0.2, 0.22) : aTone < 0.88 ? vec3(0.3, 0.9, 1.0) : vec3(0.4, 1.0, 0.5);
          float beat = 0.6 + 0.4 * sin(uTime * (0.7 + aTone * 1.1) + aTone * 40.0);
          // they come on from the bottom up
          vOn = smoothstep(0.0, 0.12, uShow * 1.12 - (position.y - 0.6) / 3.6) * (beat + uPulse * 0.9);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (0.2 + 0.12 * uPulse) * uScale / -mv.z;
        }`,
      fragmentShader: `
        ${LIT}
        uniform float uFade;
        varying vec3 vTone;
        varying float vOn;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float core = smoothstep(0.26, 0.1, d);
          float glow = pow(max(0.0, 1.0 - d), 2.6) * 0.6;
          gl_FragColor = lit((mix(vTone, vec3(1.0), 0.55) * core + vTone * glow) * vOn * uFade);
        }`,
      ...LIGHT,
    })
  );
  return points;
}

export function createTree(calm) {
  const hooks = makeHooks();
  const group = new THREE.Group();
  group.position.copy(TREE);
  const twigs = branches();
  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
  const trunk = new THREE.Mesh(
    fuse(
      [new THREE.CylinderGeometry(0.1, 0.13, 0.7, 12).translate(0, 0.55, 0), '#4a2f1d'],
      // what is behind the branches
      [new THREE.ConeGeometry(WIDE * 0.66, TOP - BOTTOM - 0.2, 14).translate(0, (TOP + BOTTOM) / 2 + 0.05, 0), '#0a2c1d'],
      [new THREE.CylinderGeometry(0.36, 0.27, 0.42, 24).translate(0, 0.21, 0), '#a5182a'],
      [new THREE.TorusGeometry(0.355, 0.028, 8, 32).rotateX(Q).translate(0, 0.41, 0), '#e6b84f']
    ),
    wood
  );
  const gold = new THREE.MeshStandardMaterial({ color: '#ffcf5a', emissive: '#ff9d1e', emissiveIntensity: 0.75, roughness: 0.3, metalness: 0.5 });
  const top = new THREE.Mesh(star(0.25, 0.05), gold);
  top.position.y = TOP + 0.24;
  const string = lights();

  const shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.32 });
  const geometries = shapes();
  const sets = geometries.map((g, kind) => {
    const mine = hooks.filter(h => h.kind === kind);
    const mesh = new THREE.InstancedMesh(g, shiny, mine.length);
    mesh.frustumCulled = false;
    mine.forEach((h, i) => Object.assign(h, { mesh, index: i }));
    return mesh;
  });
  group.add(twigs, trunk, top, string, ...sets);

  const added = saved();
  hooks.forEach((h, i) => {
    // spread over all of it, whatever their number
    h.age = (i * 5) % HOOKS < FIRST || added.includes(i) ? 0 : -1;
    h.wait = 0.9 + (h.y / TOP) * 1.1;
  });

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const e = new THREE.Euler();
  let free = 0; // without gravity they drift off, each its own way
  const loosened = new THREE.Vector3();
  const hang = (h, t) => {
    const k = h.age < 0 ? 0 : calm ? 1 : spring((h.age - h.wait) / 0.9);
    e.set(0, h.a + (calm ? 0 : Math.sin(t * 0.8 + h.a) * 0.1), calm ? 0 : Math.sin(t * 1.1 + h.a * 3) * 0.05 + Math.sin(t * 9) * 0.4 * (h.swing ?? 0) + free * Math.sin(t * 0.6 + h.a * 2));
    h.mesh.setMatrixAt(h.index, m.compose(loosened.copy(h.at).addScaledVector(out.set(Math.sin(h.a), 0.9 + Math.sin(h.a * 7) * 0.5, Math.cos(h.a)), free * (0.4 + 0.12 * Math.sin(t * 0.8 + h.a))), q.setFromEuler(e), s.setScalar(Math.max(k * BIG, 1e-4))));
    h.mesh.instanceMatrix.needsUpdate = true;
  };

  let age = 0;
  let pulse = 0;
  const world = new THREE.Vector3();
  const out = new THREE.Vector3();
  return {
    group,
    geometries,
    ornament: shiny,
    get full() {
      return hooks.every(h => h.age >= 0);
    },
    /* a free hook that you can see from there, or null */
    free(from) {
      const eye = Math.atan2(from.x - TREE.x, from.z - TREE.z);
      return (
        hooks
          .filter(h => h.age < 0)
          .map(h => ({ h, score: Math.cos(h.a - eye) + Math.random() * 0.5 }))
          .sort((a, b) => b.score - a.score)[0]?.h ?? null
      );
    },
    where: h => world.copy(h.at).add(TREE),
    /* it is on it now, and swings for a moment */
    hang(h) {
      h.age = 9;
      h.swing = 1;
      const i = hooks.indexOf(h);
      if (!added.includes(i)) added.push(i);
      save(added);
    },
    /* all of its lights at once, for a moment */
    pulse: (k = 1) => (pulse = Math.max(pulse, k)),
    /* `up`: it may grow */
    step(dt, t, up, scale, fade, loose = 0) {
      free = calm ? 0 : loose;
      if (up) age += dt;
      const grown = calm ? +up : spring(age / 2.4);
      group.visible = grown > 0;
      if (!group.visible) return;
      group.scale.set(grown, Math.max(grown, 1e-3), grown);
      for (const h of hooks) {
        if (up && h.age >= 0) h.age += dt;
        if (h.swing) h.swing = Math.max(0, h.swing - dt * 0.7);
        hang(h, t);
      }
      pulse = Math.max(0, pulse - dt * 1.8);
      const u = string.material.uniforms;
      u.uTime.value = calm ? 0 : t;
      u.uScale.value = scale;
      u.uShow.value = calm ? 1 : THREE.MathUtils.smoothstep(age, 1.4, 3.6);
      u.uPulse.value = pulse;
      u.uFade.value = fade;
      top.scale.setScalar(Math.max(1e-3, calm ? 1 : spring((age - 1.9) / 1.2)) * (1 + pulse * 0.2));
      if (!calm) top.rotation.y = t * 0.5;
      gold.emissiveIntensity = 0.75 + pulse;
    },
    /* how much light it gives, 0..1 and over */
    get glow() {
      return string.material.uniforms.uShow.value * (1 + pulse * 0.8);
    },
    dispose() {
      for (const o of [twigs, trunk, top, string]) {
        o.geometry.dispose();
        o.material.dispose();
      }
      twigs.dispose();
      sets.forEach(o => o.dispose());
      geometries.forEach(g => g.dispose());
      shiny.dispose();
    },
  };
}
