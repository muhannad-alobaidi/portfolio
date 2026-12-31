/*
  The presents. The big one has his name on it, and something he likes in it: the
  robot opens it, takes that to him and puts it on his cabinet. Then there is another.
*/
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LIGHT, LIT, everywhere } from '../world/page';
import { Q, ball, box, fuse, rod, spring, weightless } from './shapes';

export const GIFT = new THREE.Vector3(-3.05, 0.06, -1.32);
const SIZE = 0.74;
const TALL = 0.56;
const SHELF = [2.02, 2.55, 3.08].map(x => new THREE.Vector3(x, 2.12, -0.82));

/* ── what is in it: about 0.45 across, standing on 0 ── */
function dumbbell() {
  const parts = [[rod(0.028, 0.5).rotateZ(Q).translate(0, 0.13, 0), '#c9d3da']];
  for (const s of [-1, 1]) {
    parts.push([rod(0.13, 0.055, 6).rotateZ(Q).translate(s * 0.15, 0.13, 0), '#23272d']);
    parts.push([rod(0.108, 0.05, 6).rotateZ(Q).translate(s * 0.205, 0.13, 0), '#e0a92f']);
    parts.push([rod(0.04, 0.03).rotateZ(Q).translate(s * 0.25, 0.13, 0), '#dfe6ea']);
  }
  return fuse(...parts);
}
function controller() {
  const parts = [[new RoundedBoxGeometry(0.4, 0.19, 0.075, 4, 0.036), '#eef3f6']];
  for (const s of [-1, 1]) {
    parts.push([new THREE.CapsuleGeometry(0.056, 0.12, 6, 14).rotateZ(s * 0.34).translate(s * 0.178, -0.1, 0), '#eef3f6']);
    parts.push([rod(0.04, 0.03).rotateX(Q).translate(s * 0.075, -0.042, 0.045), '#1a222b']);
    parts.push([rod(0.031, 0.02).rotateX(Q).translate(s * 0.075, -0.042, 0.066), '#3b4855']);
  }
  parts.push([box(0.086, 0.028, 0.02, -0.135, 0.035, 0.04), '#1a222b'], [box(0.028, 0.086, 0.02, -0.135, 0.035, 0.04), '#1a222b']);
  [[0, 0.033, '#5de08a'], [0.033, 0, '#ff5d6c'], [0, -0.033, '#59b6ff'], [-0.033, 0, '#ffd257']].forEach(([x, y, c]) =>
    parts.push([rod(0.0155, 0.022, 12).rotateX(Q).translate(0.135 + x, 0.035 + y, 0.041), c])
  );
  parts.push([box(0.05, 0.014, 0.01, 0, 0.045, 0.04), '#4be8ff']);
  return fuse(...parts).rotateX(-0.3).translate(0, 0.2, 0);
}
function clapper() {
  const parts = [[box(0.44, 0.28, 0.035, 0, 0.14, 0), '#171b21']];
  for (const y of [0.075, 0.135]) parts.push([box(0.38, 0.007, 0.006, 0, y, 0.019), '#c7d0d6']);
  parts.push([box(0.007, 0.075, 0.006, -0.05, 0.04, 0.019), '#c7d0d6']);
  const arm = (y, tilt) => {
    for (let i = 0; i < 7; i++)
      parts.push([box(0.0629, 0.05, 0.04, -0.189 + i * 0.063, 0, 0).translate(0.22, 0, 0).rotateZ(tilt).translate(-0.22, y, 0), i % 2 ? '#171b21' : '#f4f6f7']);
  };
  arm(0.255, 0);
  arm(0.312, 0.32);
  return fuse(...parts);
}
/* and what the robot says about each */
export const TOYS = [
  { make: dumbbell, line: 'A golden dumbbell! For after work.' },
  { make: controller, line: 'A game controller! Player one, ready?' },
  { make: clapper, line: 'A film clapper! Movie night!' },
];

function label(name) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 200;
  const g = c.getContext('2d');
  const paint = () => {
    g.clearRect(0, 0, 512, 200);
    g.fillStyle = '#fff8ea';
    g.beginPath();
    g.roundRect(6, 6, 500, 188, 26);
    g.fill();
    g.strokeStyle = '#d9a63c';
    g.lineWidth = 7;
    g.beginPath();
    g.roundRect(20, 20, 472, 160, 18);
    g.stroke();
    g.fillStyle = '#8f1524';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '500 34px Poppins, sans-serif';
    g.fillText('for', 256, 56);
    g.font = '700 74px Poppins, sans-serif';
    g.fillText(name, 256, 122);
  };
  paint();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  document.fonts?.load('700 74px Poppins').then(() => {
    paint();
    map.needsUpdate = true;
  }, () => {});
  return map;
}

/* a bow: two loops and a knot */
function bow(k) {
  const parts = [[ball(0.05 * k), '#f0c560']];
  for (const s of [-1, 1])
    parts.push([new THREE.TorusGeometry(0.085 * k, 0.026 * k, 8, 20).scale(1.25, 0.8, 1).rotateZ(s * 0.5).translate(s * 0.115 * k, 0.05 * k, 0), '#e6b144']);
  return parts;
}
function small(w, h, colour, ribbon) {
  return fuse(
    [box(w, h, w, 0, h / 2, 0), colour],
    [box(w * 1.02, h * 1.01, w * 0.16, 0, h / 2, 0), ribbon],
    [box(w * 0.16, h * 1.01, w * 1.02, 0, h / 2, 0), ribbon],
    ...bow(w * 1.5).map(([g]) => [g.translate(0, h + 0.03, 0), ribbon])
  );
}

/* one with a lid that comes off, and a name on the sides you see it from */
export function createParcel(paper, { w, tall, red, gold, name }) {
  const t = 0.02;
  const sides = [];
  for (let i = 0; i < 4; i++) {
    const turn = g => g.rotateY(i * Q);
    sides.push([turn(box(w, tall, t, 0, tall / 2, w / 2 - t / 2)), red]);
    sides.push([turn(box(w * 0.15, tall, 0.008, 0, tall / 2, w / 2 + 0.002)), gold]);
  }
  const group = new THREE.Group();
  const bottom = new THREE.Mesh(fuse(...sides, [box(w, t, w, 0, t / 2, 0), '#0b1418']), paper);
  const lid = new THREE.Group();
  const cover = w * 1.07;
  const top = new THREE.Mesh(
    fuse(
      [box(cover, 0.13, cover, 0, 0.065, 0), red],
      [box(cover * 1.005, 0.135, w * 0.15, 0, 0.066, 0), gold],
      [box(w * 0.15, 0.135, cover * 1.005, 0, 0.066, 0), gold],
      ...bow(w * 2).map(([g]) => [g.translate(0, 0.17, 0), gold])
    ),
    paper
  );
  lid.add(top);
  const map = label(name);
  const card = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.7 });
  // leaning back a little: you look down at it
  const tag = new THREE.PlaneGeometry(w * 0.92, w * 0.36).rotateX(-0.42);
  for (const a of [-Q, Q, Math.PI]) {
    const o = new THREE.Mesh(tag, card);
    o.rotation.y = a;
    o.position.set(Math.sin(a) * (w / 2 + 0.07), tall * 0.44, Math.cos(a) * (w / 2 + 0.07));
    group.add(o);
  }
  group.add(bottom, lid);
  return {
    group,
    /* the lid, that long after it was opened: over the edge, and down beside it */
    lift(since) {
      const fly = Math.min(1, since / 0.95);
      const k = w / SIZE;
      lid.position.set((-0.05 - 0.78 * fly) * k, Math.max(0.06, tall - 0.06 + 2.9 * fly - (2.34 + tall) * fly * fly), 0.12 * fly);
      lid.rotation.z = 2.65 * fly;
    },
    dispose() {
      for (const o of [bottom, top]) o.geometry.dispose();
      for (const o of [tag, card, map]) o.dispose();
    },
  };
}

const BITS = 130;
/* paper confetti: thrown up once, it turns as it comes down */
export function confetti() {
  const roll = Math.random;
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(0.055, 0.035);
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  const dir = [];
  const tone = [];
  for (let i = 0; i < BITS; i++) {
    const a = roll() * Math.PI * 2;
    const out = 0.25 + roll() * 1.15;
    dir.push(Math.sin(a) * out, 2.6 + roll() * 2.4, Math.cos(a) * out, roll());
    new THREE.Color(['#ff4d5e', '#ffd257', '#4be8ff', '#62de8a', '#ffffff'][i % 5]).toArray(tone, i * 3);
  }
  g.setAttribute('aDir', new THREE.InstancedBufferAttribute(new Float32Array(dir), 4));
  g.setAttribute('aTone', new THREE.InstancedBufferAttribute(new Float32Array(tone), 3));
  const mesh = everywhere(
    new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        uniforms: { uAge: { value: 9 } },
        vertexShader: `
          uniform float uAge;
          attribute vec4 aDir;
          attribute vec3 aTone;
          varying vec3 vTone;
          varying float vShow;
          void main() {
            // up fast, then as slowly as paper falls
            float up = aDir.y * (1.0 - exp(-2.4 * uAge)) / 2.4 - 0.42 * uAge * uAge / (1.0 + 0.35 * uAge);
            float out_ = (1.0 - exp(-1.5 * uAge)) / 1.0;
            vec3 at = vec3(aDir.x * out_, max(up, -0.55), aDir.z * out_);
            at.xz += 0.09 * vec2(sin(uAge * 3.0 + aDir.w * 40.0), cos(uAge * 2.6 + aDir.w * 50.0));
            float a = uAge * (4.0 + aDir.w * 6.0) * step(-0.55, up) + aDir.w * 9.0;
            vec3 p = position;
            p.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.yz;
            p.xy = mat2(cos(a * 0.6), sin(a * 0.6), -sin(a * 0.6), cos(a * 0.6)) * p.xy;
            vTone = aTone * (0.65 + 0.35 * abs(cos(a)));
            vShow = 1.0 - smoothstep(3.6, 4.8, uAge);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(at + p, 1.0);
          }`,
        fragmentShader: 'varying vec3 vTone; varying float vShow; void main() { gl_FragColor = vec4(vTone * vShow, vShow); }',
        premultipliedAlpha: true,
      })
    )
  );
  mesh.visible = false;
  return mesh;
}

export function createGifts(calm) {
  const group = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12, side: THREE.DoubleSide });
  const others = [
    [small(0.46, 0.34, '#1b6f7f', '#dff8ff'), [-0.72, -1.42, 0.35]],
    [small(0.34, 0.46, '#e9e4da', '#b81c2f'), [-3.42, -2.55, -0.3]],
    [small(0.38, 0.24, '#24613f', '#f0c560'), [-1.72, -1.55, 0.8]],
  ].map(([g, [x, z, turn]]) => {
    const o = new THREE.Mesh(g, paper);
    o.position.set(x, 0.06, z);
    o.rotation.y = turn;
    return o;
  });
  const light = others.map((o, i) => weightless(o, o.position, i));
  group.add(...light.map(l => l.pivot));

  const parcel = createParcel(paper, { w: SIZE, tall: TALL, red: '#a31026', gold: '#e6b144', name: 'Muhannad' });
  const { group: big } = parcel;
  big.position.copy(GIFT);
  big.rotation.y = 0.16;
  const w = SIZE;
  // what shines out of it
  const shine = new THREE.Mesh(
    new THREE.CylinderGeometry(w * 0.78, w * 0.4, 1.5, 28, 1, true).translate(0, 0.75 + TALL * 0.6, 0),
    new THREE.ShaderMaterial({
      ...LIGHT,
      side: THREE.DoubleSide,
      uniforms: { uShow: { value: 0 } },
      vertexShader: 'varying float vUp; void main() { vUp = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `${LIT} uniform float uShow; varying float vUp; void main() { gl_FragColor = lit(vec3(1.0, 0.74, 0.32) * pow(1.0 - vUp, 1.8) * 0.55 * uShow); }`,
    })
  );
  shine.visible = false;
  big.add(shine);
  const bits = confetti();
  bits.position.copy(GIFT).y += TALL;
  light.push(weightless(big, GIFT, 3));
  group.add(light.at(-1).pivot, bits);

  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.35 });
  const toys = TOYS.map(({ make }) => {
    const o = new THREE.Mesh(make(), metal);
    o.visible = false;
    group.add(o);
    return o;
  });

  let age = 0;
  let grown = 0;
  let first = true;
  let next = 0; // which of the toys is in it
  let state = 'shut'; // shut | open | held
  let since = 0;
  let shake = 0;
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const turned = n => Q - 0.5 + n * 0.12;
  const place = n => {
    toys[n].position.copy(SHELF[n]);
    toys[n].rotation.set(0, turned(n), 0);
    toys[n].scale.setScalar(1);
    toys[n].visible = true;
  };
  const wrap = () => {
    state = 'shut';
    since = 0;
    age = 0; // another one pops up
    next = (next + 1) % toys.length;
  };
  return {
    group,
    light,
    get toy() {
      return toys[next];
    },
    get line() {
      return TOYS[next].line;
    },
    get shut() {
      return state === 'shut' && age > 0.9;
    },
    shake: k => (shake = k),
    /* off with the lid, and up it comes */
    open() {
      // he has them all: they get wrapped again
      if (next === 0) toys.forEach(o => (o.visible = false));
      state = 'open';
      since = 0;
      shake = 0;
      bits.material.uniforms.uAge.value = 0;
      from.copy(GIFT).y += 0.1;
      to.copy(GIFT).y += 1.25;
    },
    take: () => (state = 'held'),
    shelf: () => SHELF[next],
    facing: () => turned(next),
    owns: o => toys.includes(o),
    /* where it belongs, however it got there */
    deliver() {
      if (state === 'shut') return;
      place(next);
      wrap();
    },
    step(dt, up, fade) {
      if (up) age += dt;
      since += dt;
      others.forEach((o, i) => {
        const k = calm ? +up : Math.max(spring((grown - 1.6 - i * 0.18) / 0.9), 0);
        o.visible = k > 0;
        o.scale.setScalar(k);
      });
      if (up) grown += dt;
      const k = calm ? +up : spring((age - (first ? 2.2 : 0.3)) / 0.9);
      if (first && age > 3.4) first = false;
      const away = state === 'shut' ? 0 : THREE.MathUtils.smoothstep(since, 6, 6.6);
      big.visible = k > 0 && away < 1;
      big.scale.setScalar(Math.max(1e-3, k * (1 - away)));
      big.rotation.z = Math.sin(since * 31) * 0.05 * shake;
      big.position.y = GIFT.y + Math.abs(Math.sin(since * 15)) * 0.05 * shake;
      const open = state === 'shut' ? 0 : since;
      parcel.lift(open);
      shine.visible = open > 0 && open < 5;
      shine.material.uniforms.uShow.value = fade * THREE.MathUtils.smoothstep(open, 0, 0.3) * (1 - THREE.MathUtils.smoothstep(open, 2.4, 4.6));
      if (state === 'open') {
        const toy = toys[next];
        const r = THREE.MathUtils.smoothstep(open, 0.15, 1.5);
        toy.visible = true;
        toy.position.lerpVectors(from, to, r).y += calm ? 0 : Math.sin(since * 2) * 0.04 * r;
        toy.rotation.set(0, since * 1.6, 0);
        toy.scale.setScalar(0.3 + 1.05 * r);
      }
      const u = bits.material.uniforms.uAge;
      u.value = Math.min(9, u.value + dt);
      bits.visible = u.value < 4.8;
    },
    dispose() {
      parcel.dispose();
      for (const o of [...others, shine, bits, ...toys]) o.geometry.dispose();
      for (const m of [paper, metal, shine.material, bits.material]) m.dispose();
    },
  };
}
