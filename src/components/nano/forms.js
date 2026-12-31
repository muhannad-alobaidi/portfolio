/*
  The shapes the swarm can take. Each is a texture with one target per bot: xyz
  in the shape's own space, and in w the bot's tint (integer part) plus its turn
  to leave (fraction), which runs through the shape as a wave.

  The first `bots` texels are the 3D bots, the rest is dust. Bots get an even
  grid, so letters read as built rather than sprayed; dust is random.
*/
import * as THREE from 'three';
import { TINT } from './nano';

/* A fixed shuffle, so neighbours in one shape scatter across the next. */
const pack = (bots, dust, size) => {
  const data = new Float32Array(size * size * 4);
  const put = (list, from, count) => {
    // left stays left on the way to the next shape: sort by x, then hand out
    const order = Array.from({ length: count }, (_, i) => i);
    let seed = 11;
    for (let i = count - 1; i > 0; i--) {
      seed = (seed * 16807) % 2147483647;
      const j = seed % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    const range = axis => {
      let low = Infinity;
      let high = -Infinity;
      for (const p of list) {
        low = Math.min(low, p[axis]);
        high = Math.max(high, p[axis]);
      }
      return [low, high];
    };
    // roughly by x: a clean cut would tear shapes into blocks
    const [left, right] = range(0);
    const blur = (right - left) * 0.16;
    const keyed = list.map(p => [p[0] + (Math.random() - 0.5) * blur, p]);
    list = keyed.sort((a, b) => a[0] - b[0]).map(k => k[1]);
    const [low, high] = range(1);
    for (let i = 0; i < count; i++) {
      const along = order[i] / count;
      const p = list[Math.floor(along * list.length)];
      const down = (high - p[1]) / (high - low || 1);
      const turn = along * 0.56 + down * 0.14 + Math.random() * 0.3;
      data.set([p[0], p[1], p[2], (p[3] || 0) + 0.01 + 0.98 * turn], (from + i) * 4);
    }
  };
  put(bots, 0, bots.wanted);
  put(dust, bots.wanted, size * size - bots.wanted);
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
};

/* what text and drawings are made on, and its size on the page */
const SHEET = [1230, 615];
const UNIT = 8.2 / SHEET[0];

/* A drawing (drawings.js): every part on the same grid, at its own distance. */
export function drawnForm(parts, size, bots) {
  const [W, H] = SHEET;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = g.strokeStyle = '#fff';
  const layers = parts.map(([z, tint, draw]) => {
    g.clearRect(0, 0, W, H);
    g.save();
    draw(g);
    g.restore();
    return [z, tint, g.getImageData(0, 0, W, H).data];
  });
  const grid = step => {
    const out = [];
    for (const [z, tint, img] of layers)
      for (let y = step / 2; y < H; y += step)
        for (let x = step / 2; x < W; x += step)
          if (img[((y | 0) * W + (x | 0)) * 4 + 3] > 128)
            out.push([(x - W / 2) * UNIT, (H / 2 - y) * UNIT, z, tint]);
    return out;
  };
  let step = 4;
  let even = grid(step);
  while (even.length > bots) even = grid((step += 0.25));
  even.wanted = bots;
  const loose = grid(3).map(([x, y, z, tint]) => [
    x + (Math.random() - 0.5) * 0.04,
    y + (Math.random() - 0.5) * 0.04,
    z + (Math.random() - 0.5) * 0.3,
    tint,
  ]);
  return { map: pack(even, loose, size), pitch: step * UNIT };
}

/* Lines of text, centred, 8.2 wide. Also returns each letter's box. */
export function textForm(lines, size, bots) {
  const [W, H] = SHEET;
  const K = UNIT;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  let px = 280;
  do {
    px -= 4;
    // a system font: a web font may or may not be here yet, and the loading
    // screen (boot/boot.js) has to draw the same letters
    g.font = `900 ${px}px Arial, Helvetica, sans-serif`;
  } while (px > 60 && lines.some(l => g.measureText(l).width > W * 0.94));

  const letters = [];
  lines.forEach((line, n) => {
    const y = (H * (n + 1)) / (lines.length + 1);
    const x0 = (W - g.measureText(line).width) / 2;
    g.fillText(line, x0, y);
    [...line].forEach((ch, i) => {
      const a = x0 + g.measureText(line.slice(0, i)).width;
      const b = x0 + g.measureText(line.slice(0, i + 1)).width;
      letters.push([
        (a - W / 2) * K,
        (b - W / 2) * K,
        (H / 2 - y - px * 0.5) * K,
        (H / 2 - y + px * 0.5) * K,
      ]);
    });
  });

  const img = g.getImageData(0, 0, W, H).data;
  const inside = (x, y) => img[((y | 0) * W + (x | 0)) * 4 + 3] > 128;
  const grid = step => {
    const out = [];
    for (let y = step / 2; y < H; y += step)
      for (let x = step / 2; x < W; x += step)
        if (inside(x, y)) out.push([(x - W / 2) * K, (H / 2 - y) * K, 0, TINT.swarm]);
    return out;
  };
  // the finest grid the bots can still fill
  let step = 4;
  let even = grid(step);
  while (even.length > bots) even = grid((step += 0.25));
  even.forEach(p => (p[2] = (Math.random() - 0.5) * 0.03));
  even.wanted = bots;

  const loose = grid(2).map(p => [
    p[0] + (Math.random() - 0.5) * 0.03,
    p[1] + (Math.random() - 0.5) * 0.03,
    (Math.random() - 0.5) * 0.4,
    TINT.swarm,
  ]);
  return { map: pack(even, loose, size), letters, pitch: step * K };
}

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();

/* `count` points spread evenly over the surface of the meshes under `root`. */
function surface(root, count) {
  root.updateMatrixWorld(true);
  const tris = [];
  let total = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.visible || o.userData.ghost) return;
    const { index, attributes } = o.geometry;
    const n = index ? index.count : attributes.position.count;
    const tint = o.material.userData.tint ?? TINT.shell;
    for (let i = 0; i < n; i += 3) {
      const v = [A, B, C].map((p, k) =>
        p
          .fromBufferAttribute(attributes.position, index ? index.getX(i + k) : i + k)
          .applyMatrix4(o.matrixWorld)
          .toArray()
      );
      const area = B.clone().sub(A).cross(C.clone().sub(A)).length();
      // small lit parts carry the face; give them more than their share
      total += area * (tint === TINT.glow || tint === TINT.amber ? 2.5 : 1);
      tris.push({ v, tint, upTo: total });
    }
  });
  const out = [];
  let t = 0;
  for (let i = 0; i < count; i++) {
    const at = ((i + Math.random()) / count) * total;
    while (tris[t].upTo < at && t < tris.length - 1) t++;
    const { v, tint } = tris[t];
    let a = Math.random();
    let b = Math.random();
    if (a + b > 1) [a, b] = [1 - a, 1 - b];
    out.push([0, 1, 2].map(k => v[0][k] + a * (v[1][k] - v[0][k]) + b * (v[2][k] - v[0][k])).concat(tint));
  }
  return out;
}

export function meshForm(root, size, bots) {
  const b = surface(root, bots);
  b.wanted = bots;
  return { map: pack(b, surface(root, Math.min(9000, size * size)), size) };
}

const tinted = tint => {
  const m = new THREE.MeshBasicMaterial();
  m.userData.tint = tint;
  return m;
};

/* The reveal's projectors, one per beam emitter, each aimed at the middle. */
export function projectorForm({ emitters, center }, size, bots) {
  const shell = tinted(TINT.swarm);
  const joint = tinted(TINT.joint);
  const glow = tinted(TINT.glow);
  const amber = tinted(TINT.amber);
  const all = new THREE.Group();
  for (const e of emitters) {
    const one = new THREE.Group();
    const add = (geometry, material, z = 0) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.z = z;
      one.add(m);
      return m;
    };
    // built along +Z, which lookAt() turns toward the middle
    add(new THREE.CylinderGeometry(0.2, 0.13, 0.34, 20).rotateX(Math.PI / 2), shell, -0.24);
    add(new THREE.TorusGeometry(0.25, 0.035, 8, 40), joint, -0.05);
    add(new THREE.TorusGeometry(0.38, 0.018, 6, 48), glow, -0.12);
    add(new THREE.CircleGeometry(0.17, 24), glow, -0.03);
    add(new THREE.SphereGeometry(0.07, 12, 8), amber, -0.48);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const fin = add(new THREE.BoxGeometry(0.03, 0.2, 0.26), joint, -0.3);
      fin.position.x = Math.cos(a) * 0.27;
      fin.position.y = Math.sin(a) * 0.27;
      fin.rotation.z = a - Math.PI / 2;
    }
    one.position.copy(e);
    one.lookAt(center);
    all.add(one);
  }
  const form = meshForm(all, size, bots);
  all.traverse(o => o.geometry?.dispose());
  return form;
}

/* A loose ball with a belt round it: bots at work around the brain. */
export function orbitForm(size, bots) {
  const spread = count =>
    Array.from({ length: count }, (_, i) => {
      const a = Math.random() * Math.PI * 2;
      if (i % 3) {
        const r = 1.25 + Math.random() * 0.12;
        const tilt = (i % 2 ? 0.5 : -0.6) * Math.sin(a);
        return [Math.cos(a) * r, tilt * r, Math.sin(a) * r, i % 5 ? TINT.swarm : TINT.amber];
      }
      const y = Math.random() * 2 - 1;
      const s = Math.sqrt(1 - y * y);
      return [Math.cos(a) * s, y, Math.sin(a) * s, TINT.swarm];
    });
  const b = spread(bots);
  b.wanted = bots;
  return { map: pack(b, spread(6000), size) };
}

/* The ship they build to go into his head: nose at -z, about two long. A round
   little hull with a glass cockpit, a ring about its waist, and an engine out
   on either side. */
export function shipForm(size, bots) {
  const [shell, wing, joint, glow, amber] = [
    TINT.shell,
    TINT.swarm,
    TINT.joint,
    TINT.glow,
    TINT.amber,
  ].map(tinted);
  const all = new THREE.Group();
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    all.add(m);
    return m;
  };
  // [radius, forward] pairs, turned round the way it flies
  const turned = pairs =>
    new THREE.LatheGeometry(
      pairs.map(([r, y]) => new THREE.Vector2(r, y)),
      32
    ).rotateX(-Math.PI / 2);

  add(
    turned([
      [0, 0.95],
      [0.07, 0.92],
      [0.17, 0.78],
      [0.27, 0.5],
      [0.33, 0.12],
      [0.32, -0.25],
      [0.25, -0.52],
      [0.16, -0.62],
      [0, -0.62],
    ]),
    shell
  ).scale.y = 0.82;
  add(new THREE.SphereGeometry(0.2, 24, 16), glow, 0, 0.16, -0.34).scale.set(0.9, 0.72, 1.5);
  // the ring, with a lit inner edge
  const ring = [0, 0.09, 0.16];
  add(new THREE.TorusGeometry(0.62, 0.05, 10, 72), wing, ...ring);
  add(new THREE.TorusGeometry(0.555, 0.014, 6, 72), glow, ...ring);
  add(new THREE.BoxGeometry(0.05, 0.4, 0.2), joint, 0, 0.46, 0.2);
  // main engine
  add(new THREE.TorusGeometry(0.16, 0.025, 8, 30), glow, 0, 0, 0.64);
  add(new THREE.ConeGeometry(0.12, 0.5, 16).rotateX(Math.PI / 2), glow, 0, 0, 0.9);

  for (const side of [-1, 1]) {
    const arm = add(new THREE.BoxGeometry(0.5, 0.045, 0.3), wing, side * 0.52, -0.05, 0.16);
    arm.rotation.z = side * -0.12;
    const x = side * 0.8;
    const pod = turned([
      [0, 0.42],
      [0.07, 0.36],
      [0.12, 0.18],
      [0.13, -0.1],
      [0.09, -0.34],
      [0, -0.34],
    ]);
    add(pod, shell, x, -0.09, 0.16);
    add(new THREE.TorusGeometry(0.13, 0.016, 8, 28), wing, x, -0.09, 0.12);
    add(new THREE.TorusGeometry(0.09, 0.018, 8, 24), glow, x, -0.09, 0.51);
    add(new THREE.ConeGeometry(0.065, 0.36, 14).rotateX(Math.PI / 2), glow, x, -0.09, 0.7);
    add(new THREE.SphereGeometry(0.028, 8, 6), amber, x, 0.06, 0.05);
  }
  const form = meshForm(all, size, bots);
  all.traverse(o => o.geometry?.dispose());
  return form;
}
