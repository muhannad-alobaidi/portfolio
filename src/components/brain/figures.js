/*
  What the line in About draws: his name, then what he does off hours. Every figure
  is one stroke, from its first point to its last, as [x, y, z] around the middle,
  y up, about 6 wide at most. The names of the figures are the labels in brainText.js.
*/
const TURN = Math.PI * 2;

const bezier = ([a, b, c, d], u) => {
  const v = 1 - u;
  return [0, 1].map(k => v * v * v * a[k] + 3 * v * v * u * b[k] + 3 * v * u * u * c[k] + u * u * u * d[k]);
};
/* a pen: `to` a point, `curve` by two handles, `loop` round a middle */
const pen = (x, y, z = 0) => {
  const points = [[x, y, z]];
  const last = () => points[points.length - 1];
  const me = {
    points,
    to(X, Y, Z = last()[2]) {
      const from = last();
      const n = Math.max(2, Math.ceil(Math.hypot(X - from[0], Y - from[1], Z - from[2]) / 0.03));
      for (let i = 1; i <= n; i++) points.push([X, Y, Z].map((v, k) => from[k] + ((v - from[k]) * i) / n));
      return me;
    },
    curve(ax, ay, bx, by, X, Y, Z = last()[2]) {
      const from = last();
      for (let i = 1; i <= 26; i++) {
        const u = i / 26;
        points.push([...bezier([from, [ax, ay], [bx, by], [X, Y]], u), from[2] + (Z - from[2]) * u]);
      }
      return me;
    },
    loop(cx, cy, r, from, turns, Z = last()[2]) {
      const n = Math.ceil(Math.abs(turns) * 64);
      for (let i = 0; i <= n; i++) {
        const a = from * TURN + (i / n) * turns * TURN;
        points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, Z]);
      }
      return me;
    },
  };
  return me;
};

/* joined up writing: each letter begins on the line where the last one ended, in
   hundredths of the height of an "a" */
const LETTERS = {
  M: [205, [18, 0, 40, 130, 70, 204], [78, 224, 88, 216, 86, 196], [86, 130, 90, 70, 97, 16], [99, 0, 106, 0, 112, 16], [130, 80, 146, 140, 178, 204], [188, 222, 198, 214, 195, 196], [184, 120, 164, 0, 208, 0]],
  u: [122, [22, 0, 34, 60, 42, 100], [32, 50, 28, 0, 56, 0], [84, 0, 98, 60, 104, 100], [96, 50, 92, 0, 124, 0]],
  h: [122, [44, 22, 82, 150, 76, 204], [70, 240, 44, 214, 40, 160], [36, 100, 34, 50, 32, 4], [40, 60, 62, 102, 84, 100], [108, 96, 80, 0, 122, 0]],
  a: [124, [26, 0, 62, 62, 94, 90], [70, 114, 24, 92, 26, 42], [28, -14, 76, -4, 98, 98], [90, 44, 88, 0, 124, 0]],
  n: [120, [16, 0, 24, 98, 38, 98], [52, 98, 40, 40, 36, 4], [44, 60, 64, 102, 86, 100], [110, 96, 82, 0, 122, 0]],
  d: [128, [26, 0, 62, 62, 94, 90], [70, 114, 24, 92, 26, 42], [28, -14, 78, 0, 112, 190], [120, 232, 98, 226, 96, 180], [88, 100, 84, 0, 130, 0]],
};
const name = () => {
  const p = pen(0, 0);
  let x = 0;
  [...'Muhannad'].forEach(c => {
    const [wide, ...strokes] = LETTERS[c];
    strokes.forEach(s => p.curve(...s.map((v, i) => (i % 2 ? v : v + x))));
    x += wide;
  });
  // the flourish: out, and back below all of it
  p.curve(x + 70, 0, x + 130, 70, x + 90, 96);
  p.curve(x + 40, 116, x + 30, -40, x - 120, -72);
  p.curve(x - 330, -112, 330, -84, 170, -92);
  p.curve(60, -98, 90, -150, 220, -136);
  p.curve(420, -112, x - 260, -128, x - 70, -108);
  const k = 5.7 / x;
  return p.points.map(([X, Y]) => [
    (X + Y * 0.24 - x / 2 - 20) * k,
    (Y - 48) * k,
    0.22 * Math.sin((X / x) * 5) + Y * 0.0006,
  ]);
};

/* the bar, and round every plate on the way */
const barbell = () => {
  const p = [];
  const bar = (a, b) => {
    for (let i = 0; i <= 40; i++) p.push([a + ((b - a) * i) / 40, 0, 0]);
  };
  const plate = (x, r, wide) => {
    // out along a spoke, round one rim, across, round the other, and back
    const ring = X => {
      for (let i = 0; i <= 90; i++) {
        const a = (i / 90) * TURN + TURN / 4;
        p.push([X, Math.sin(a) * r, Math.cos(a) * r]);
      }
    };
    for (let i = 0; i <= 14; i++) p.push([x, (r * i) / 14, 0]);
    ring(x);
    for (let i = 1; i < 6; i++) p.push([x + (wide * i) / 6, r, 0]);
    ring(x + wide);
    for (let i = 14; i >= 0; i--) p.push([x + wide, (r * i) / 14, 0]);
  };
  bar(-2.75, -2.3);
  plate(-2.3, 0.72, 0.2);
  bar(-2.1, -1.98);
  plate(-1.98, 1.15, 0.3);
  bar(-1.68, 1.68);
  plate(1.68, 1.15, 0.3);
  bar(1.98, 2.1);
  plate(2.1, 0.72, 0.2);
  bar(2.3, 2.75);
  return p;
};

const controller = () =>
  pen(0, 1.02)
    .curve(-0.5, 1.02, -0.8, 1.06, -1.2, 1.06)
    .curve(-2.1, 1.1, -2.35, 0.1, -2.55, -0.85)
    .curve(-2.75, -1.95, -1.95, -2, -1.5, -1.25)
    .curve(-1.25, -0.8, -1.05, -0.66, -0.7, -0.66)
    .to(0.7, -0.66)
    .curve(1.05, -0.66, 1.25, -0.8, 1.5, -1.25)
    .curve(1.95, -2, 2.75, -1.95, 2.55, -0.85)
    .curve(2.35, 0.1, 2.1, 1.1, 1.2, 1.06)
    .curve(0.8, 1.06, 0.5, 1.02, 0, 1.02)
    // the cross, the sticks, the buttons: in front of it
    .curve(-0.4, 1, -1.1, 0.95, -1.42, 0.72, 0.3)
    .to(-1.42, 0.48).to(-1.66, 0.48).to(-1.66, 0.24).to(-1.42, 0.24).to(-1.42, 0).to(-1.18, 0).to(-1.18, 0.24)
    .to(-0.94, 0.24).to(-0.94, 0.48).to(-1.18, 0.48).to(-1.18, 0.72).to(-1.42, 0.72).to(-1.18, 0.72)
    .curve(-0.7, 0.6, -0.42, 0.2, -0.44, -0.2, 0.42)
    .loop(-0.74, -0.2, 0.3, 0, 2, 0.45)
    .curve(-0.3, -0.42, 0.2, -0.42, 0.44, -0.2, 0.42)
    .loop(0.74, -0.2, 0.3, 0.5, 2, 0.45)
    .curve(0.55, 0.1, 0.8, 0.3, 0.98, 0.36, 0.3)
    .loop(1.1, 0.36, 0.12, 0.5, -1.25)
    .curve(1.1, 0.55, 1.15, 0.6, 1.2, 0.62)
    .loop(1.32, 0.62, 0.12, 0.5, -1.5)
    .curve(1.5, 0.6, 1.54, 0.52, 1.54, 0.48)
    .loop(1.54, 0.36, 0.12, 0.25, -1.25)
    .curve(1.4, 0.3, 1.36, 0.24, 1.32, 0.22)
    .loop(1.32, 0.1, 0.12, 0.25, 1).points;

/* an old camera: two reels, the box, the lens */
const camera = () =>
  pen(-1.45, 1.12, 0.12)
    .loop(-1.45, 1.12, 0.24, 0, 1.5)
    .curve(-2, 1.12, -2.3, 1.12, -2.3, 1.12)
    .loop(-1.45, 1.12, 0.85, 0.5, -1.5, 0)
    .curve(-0.55, 1.05, -0.3, 1.05, -0.24, 1.1)
    .loop(0.5, 1.1, 0.74, 0.5, -1.5, 0)
    .curve(1.1, 1.1, 0.9, 1.1, 0.72, 1.1, 0.12)
    .loop(0.5, 1.1, 0.22, 0, 1.75)
    .curve(0.5, 0.5, 0.6, 0.18, 0.9, 0.18, 0)
    .curve(1.15, 0.18, 1.2, 0.1, 1.2, -0.05)
    .to(1.2, -0.45)
    .to(2.35, -0.02).to(2.35, -1.5).to(1.2, -1.08)
    .to(1.2, -1.5)
    .curve(1.2, -1.7, 1.12, -1.76, 0.95, -1.76)
    .to(-1.95, -1.76)
    .curve(-2.15, -1.76, -2.2, -1.68, -2.2, -1.5)
    .to(-2.2, -0.08)
    .curve(-2.2, 0.1, -2.12, 0.18, -1.95, 0.18)
    .to(0.9, 0.18).points;

/* a pencil, and what comes out of it */
const pencil = () => {
  const along = [0.72, 0.694]; // where its back end points
  const across = [-along[1], along[0]];
  const tip = [-0.85, -0.95];
  const q = (l, s) => [0, 1].map(k => tip[k] + along[k] * l + across[k] * s);
  const p = pen(...q(3.55, 0.3), 0.1);
  p.curve(...q(3.95, 0.3), ...q(3.95, -0.3), ...q(3.55, -0.3)); // rubber
  p.to(...q(3.55, 0.3)).to(...q(3.25, 0.3)).to(...q(3.25, -0.3)).to(...q(3.55, -0.3)).to(...q(3.25, -0.3));
  p.to(...q(0.75, -0.3));
  p.curve(...q(0.9, -0.2), ...q(0.9, -0.14), ...q(0.75, -0.1));
  p.to(...q(3.25, -0.1)).to(...q(3.25, 0.1)).to(...q(0.75, 0.1));
  p.curve(...q(0.9, 0.14), ...q(0.9, 0.2), ...q(0.75, 0.3));
  p.to(...q(3.25, 0.3)).to(...q(0.75, 0.3)).to(...q(0.2, 0.08)).to(...q(0.2, -0.08)).to(...q(0.75, -0.3)).to(...q(0, 0));
  // loops that calm down into a line
  const [x0, y0] = [tip[0] - 1.55, tip[1] - 0.62];
  const coil = u => {
    const a = u * 6.5 * TURN - TURN / 4;
    const r = 0.52 * (1 - u) ** 0.8;
    return [x0 + 4.3 * u + Math.cos(a) * r * 0.62, y0 + 0.52 + Math.sin(a) * r - 0.5 * u, 0];
  };
  const first = coil(0);
  p.curve(tip[0] - 0.35, tip[1] - 0.4, first[0] + 0.9, first[1] - 0.02, first[0], first[1], 0);
  // the other way round, so that it goes on as it came
  for (let i = 1; i <= 420; i++) {
    const [x, y, z] = coil(i / 420);
    p.points.push([2 * (x0 + (4.3 * i) / 420) - x, y, z]);
  }
  return p.points;
};

/* a rose: petals round each other, the stem, a leaf on either side */
const rose = () => {
  const p = [];
  const [cx, cy] = [0, 0.95];
  const turns = 4.6;
  for (let i = 0; i <= 560; i++) {
    const u = i / 560;
    const a = u * turns * TURN + 0.6;
    // every turn has petals, and each of them ends inside the next
    const petal = Math.abs(Math.sin(a * 1.27 + 0.4)) ** 0.7;
    const r = 0.1 + 1.12 * u ** 0.85 * (0.84 + 0.22 * petal);
    p.push([cx + Math.cos(a) * r * 1.06, cy + Math.sin(a) * r * 0.94, 0.55 * (1 - u) - 0.12 * petal * u]);
  }
  const [x, y, z] = p[p.length - 1];
  const stem = pen(x, y, z)
    .curve(x - 0.1, y - 0.5, 0.3, 0, 0.06, -0.28, -0.1)
    .curve(-0.04, -0.7, -0.02, -0.9, 0.02, -1.15, 0)
    .curve(0.5, -0.5, 1.2, -0.45, 1.65, -0.5, 0.25)
    .curve(1.5, -1.05, 0.8, -1.4, 0.02, -1.15, 0)
    .curve(0.5, -1, 0.9, -0.8, 1.2, -0.7, 0.2)
    .curve(0.9, -0.85, 0.4, -1.05, 0.02, -1.15, 0)
    .curve(0.04, -1.35, 0, -1.5, -0.03, -1.62, 0)
    .curve(-0.4, -1.05, -1, -0.9, -1.5, -1, 0.25)
    .curve(-1.35, -1.5, -0.7, -1.85, -0.03, -1.62, 0)
    .curve(-0.05, -1.9, -0.1, -2.2, -0.3, -2.5, 0);
  return [...p, ...stem.points.slice(1)];
};

/* evenly spaced, with its corners a little rounded, as a hand would */
export const STEP = 0.022; // between two points
const even = points => {
  const out = [points[0]];
  let left = STEP;
  for (let i = 1; i < points.length; i++) {
    let from = points[i - 1];
    const to = points[i];
    let gap = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    while (gap >= left && gap > 0) {
      from = from.map((v, k) => v + ((to[k] - v) * left) / gap);
      out.push(from);
      gap -= left;
      left = STEP;
    }
    left -= gap;
  }
  let soft = out;
  for (let n = 0; n < 3; n++)
    soft = soft.map((p, i) => {
      const [a, b] = [soft[Math.max(0, i - 1)], soft[Math.min(soft.length - 1, i + 1)]];
      return p.map((v, k) => v * 0.5 + (a[k] + b[k]) * 0.25);
    });
  return soft;
};

const DRAW = {
  NAME: name,
  GYM: barbell,
  GAMES: controller,
  FILMS: camera,
  DRAWING: pencil,
  TATTOOS: rose,
};

/* how big each one is, and what puts it in the middle */
const FIT = {
  NAME: [0.86, 0, 0.1],
  GYM: [0.76, 0.05, 0],
  GAMES: [0.78, 0, 0.3],
  FILMS: [0.76, 0, -0.05],
  DRAWING: [0.82, 0.15, 0.1],
  TATTOOS: [0.86, 0, 0.25],
};
const done = {};
export const figure = key => {
  if (!done[key]) {
    const [size, x, y] = FIT[key];
    done[key] = even(DRAW[key]().map(p => [p[0] * size + x, p[1] * size + y, p[2] * size]));
  }
  return done[key];
};
/* how far each is turned toward its side, as only some are flat */
export const YAW = { GYM: -0.5, GAMES: -0.16, FILMS: -0.18, DRAWING: -0.1, TATTOOS: -0.12 };
