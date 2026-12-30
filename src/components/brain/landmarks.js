/*
  The two cities beside the road, as lines of light: a flat list of segments
  [x,y,z, x,y,z, ...] in the units of road.js, standing on its ground.
*/
import { ground, spot } from './road';

const TAU = Math.PI * 2;

/* collects lines; `at` moves and sizes whatever is drawn next */
function pen() {
  const out = [];
  let o = [0, 0, 0];
  let k = 1;
  let turn = [1, 0];
  const put = ([x, y, z]) =>
    out.push(
      o[0] + (x * turn[0] + z * turn[1]) * k,
      o[1] + y * k,
      o[2] + (z * turn[0] - x * turn[1]) * k
    );
  const line = (a, b) => {
    put(a);
    put(b);
  };
  const chain = pts => pts.slice(1).forEach((p, i) => line(pts[i], p));
  const circle = (x, y, z, r, n = 20) =>
    chain(
      Array.from({ length: n + 1 }, (_, i) => {
        const a = (i / n) * TAU;
        return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
      })
    );
  /* a body turned around its middle, from [radius, height] pairs */
  const turned = (x, z, profile, ribs, rings = profile.map((_, i) => i)) => {
    rings.forEach(i => circle(x, profile[i][1], z, profile[i][0]));
    for (let i = 0; i < ribs; i++) {
      const a = (i / ribs) * TAU;
      chain(profile.map(([r, y]) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r]));
    }
  };
  const box = (x, y, z, w, h, d) => {
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + (a * w) / 2, z + (b * d) / 2]);
    c.forEach(([ax, az], i) => {
      const [bx, bz] = c[(i + 1) % 4];
      line([ax, y, az], [bx, y, bz]);
      line([ax, y + h, az], [bx, y + h, bz]);
      line([ax, y, az], [ax, y + h, az]);
    });
  };
  return {
    out,
    line,
    chain,
    circle,
    turned,
    box,
    /* beside the road: `off` from its middle at `s` */
    at(s, off, scale = 1, angle = 0, sink = 0) {
      const x = spot(s)[0] + off;
      o = [x, ground(x, s) - sink, -s];
      k = scale;
      turn = [Math.cos(angle), Math.sin(angle)];
    },
  };
}

const dome = (r, y, high) =>
  Array.from({ length: 7 }, (_, i) => {
    const a = (i / 6) * (Math.PI / 2);
    return [r * Math.cos(a), y + high * Math.sin(a)];
  });

/* the white cathedral on its steps */
function cathedral(p) {
  for (let i = 0; i < 4; i++) p.box(0, i * 0.12, 0, 4.6 - i * 0.3, 0.12, 3.4 - i * 0.3);
  p.box(0, 0.48, 0, 2.5, 1.15, 1.9);
  // the porch
  for (let i = 0; i < 6; i++) {
    const x = -0.7 + i * 0.28;
    p.line([x, 0.48, 1.3], [x, 1.45, 1.3]);
  }
  p.box(0, 1.45, 1.12, 1.6, 0.14, 0.4);
  p.chain([[-0.8, 1.59, 1.32], [0, 1.98, 1.32], [0.8, 1.59, 1.32]]);
  // the dome in the middle, four small ones around it
  p.turned(0, 0, [[0.62, 1.63], [0.62, 2.3], [0.68, 2.36]], 12);
  p.turned(0, 0, dome(0.64, 2.36, 0.78), 12, [2, 4]);
  p.turned(0, 0, [[0.12, 3.12], [0.12, 3.36], [0, 3.52]], 6, [0, 1]);
  p.line([0, 3.52, 0], [0, 3.8, 0]);
  p.line([-0.08, 3.69, 0], [0.08, 3.69, 0]);
  for (const x of [-0.95, 0.95])
    for (const z of [-0.65, 0.65]) {
      p.box(x, 1.63, z, 0.42, 0.42, 0.42);
      p.turned(x, z, dome(0.2, 2.05, 0.26), 6, [0, 3]);
      p.line([x, 2.31, z], [x, 2.46, z]);
    }
}

/* the wheel at the harbour */
function wheel(p) {
  const y = 2.05;
  const rim = (r, z, n = 40) =>
    p.chain(
      Array.from({ length: n + 1 }, (_, i) => {
        const a = (i / n) * TAU;
        return [Math.cos(a) * r, y + Math.sin(a) * r, z];
      })
    );
  for (const z of [-0.12, 0.12]) {
    rim(1.6, z);
    rim(0.16, z, 12);
    p.chain([[-0.95, 0, z * 5], [0, y, z], [0.95, 0, z * 5]]);
  }
  rim(1.42, 0);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    p.line([c * 0.16, y + s * 0.16, 0], [c * 1.6, y + s * 1.6, 0]);
    p.box(c * 1.75, y + s * 1.75 - 0.12, 0, 0.17, 0.17, 0.17);
  }
}

function pine(p, high) {
  p.line([0, 0, 0], [0, high, 0]);
  for (let i = 0; i < 4; i++) {
    const y = high * (0.2 + i * 0.19);
    const r = high * (0.27 - i * 0.055);
    p.turned(0, 0, [[r, y], [0, y + high * 0.27]], 7, [0]);
  }
}

/* a mosque with its two towers */
function mosque(p) {
  p.box(0, 0, 0, 3.4, 1.25, 2.4);
  const arch = (x, w, h, z) =>
    p.chain([
      [x - w, 0, z], [x - w, h * 0.55, z], [x - w * 0.72, h * 0.82, z], [x, h, z],
      [x + w * 0.72, h * 0.82, z], [x + w, h * 0.55, z], [x + w, 0, z],
    ]);
  p.box(0, 0, 1.24, 1.1, 1.6, 0.12);
  arch(0, 0.36, 1.32, 1.31);
  for (const x of [-1.32, -0.86, 0.86, 1.32]) arch(x, 0.16, 0.85, 1.21);
  p.turned(0, 0, [[0.72, 1.25], [0.72, 1.6]], 14);
  p.turned(
    0, 0,
    [[0.74, 1.6], [0.86, 1.85], [0.86, 2.1], [0.7, 2.42], [0.4, 2.74], [0.12, 2.98], [0, 3.16]],
    14, [0, 2, 3, 4]
  );
  p.line([0, 3.16, 0], [0, 3.42, 0]);
  for (const x of [-2.15, 2.15]) {
    p.turned(x, 0.9, [[0.2, 0], [0.16, 2.5], [0.27, 2.62], [0.27, 2.78], [0.13, 2.8], [0.13, 3.3]], 7);
    p.turned(x, 0.9, [[0.16, 3.3], [0.17, 3.45], [0.08, 3.65], [0, 3.8]], 7, [0, 1]);
  }
}

function palm(p, high, lean) {
  const trunk = Array.from({ length: 7 }, (_, i) => {
    const u = i / 6;
    return [lean * u * u, high * u, 0];
  });
  for (const w of [-0.05, 0.05]) p.chain(trunk.map(([x, y, z], i) => [x + w * (1.4 - i / 9), y, z]));
  const [x, y] = trunk[6];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + high;
    const long = high * (0.38 + 0.06 * Math.sin(i * 5));
    const up = 0.16 + 0.12 * Math.sin(i * 3 + high);
    const leaf = Array.from({ length: 7 }, (_, k) => {
      const u = k / 6;
      return [
        x + Math.cos(a) * long * u,
        y + high * (up * Math.sin(u * 2.2) - 0.34 * u * u),
        Math.sin(a) * long * u,
      ];
    });
    p.chain(leaf);
    leaf.slice(2).forEach(([lx, ly, lz]) => p.line([lx, ly, lz], [lx * 0.98 + x * 0.02, ly - high * 0.07, lz]));
  }
}

/* arches in a row, as along an old market street */
function arcade(p) {
  p.box(0, 0, 0, 5.2, 1.5, 0.5);
  for (let i = 0; i < 6; i++) {
    const x = -2.1 + i * 0.84;
    for (const w of [0.33, 0.27])
      p.chain([[x - w, 0, 0.26], [x - w, 0.8, 0.26], [x - w * 0.7, 1.08, 0.26], [x, 1.26 - (0.33 - w), 0.26], [x + w * 0.7, 1.08, 0.26], [x + w, 0.8, 0.26], [x + w, 0, 0.26]]);
  }
}

export function cities() {
  const p = pen();
  p.at(14.5, -10.2, 1.55, 0.42);
  cathedral(p);
  p.at(11.5, 6.6, 1.3, -0.5);
  wheel(p);
  for (const [s, off, high] of [
    [1.5, -5.2, 1.5], [3.2, -7.4, 2.1], [4.6, 5.4, 1.9], [6.4, 7.6, 2.4], [7.6, -6.6, 1.7],
    [8.8, 9.6, 1.8], [9.4, -9.4, 2.3], [2.4, 8.2, 2.2], [0.4, 6.1, 1.4], [17, 9.8, 1.9],
    [5.6, -10.4, 2.5], [11.6, -5.2, 1.4], [15.6, 6.4, 1.6],
  ]) {
    p.at(s, off, 1, off);
    pine(p, high);
  }
  p.at(33.5, 9.2, 1.5, -0.42);
  mosque(p);
  p.at(31, -9.4, 1.25, 0.6);
  arcade(p);
  for (const [s, off, high, lean] of [
    [20, -6.6, 2.4, 0.3], [22.4, 6.6, 2.9, -0.4], [24, -6.2, 3.1, 0.5], [25.2, 8.4, 2.3, 0.2],
    [27.4, -7.6, 2.5, -0.3], [28.4, 5.8, 3, 0.4], [29.6, -5.4, 2.3, 0.2], [35, 3.9, 2.7, 0.3],
    [35.6, -4.6, 3.1, -0.4], [38, -8.6, 2.8, 0.3],
  ]) {
    p.at(s, off, 1, s);
    palm(p, high, lean);
  }
  return new Float32Array(p.out);
}
