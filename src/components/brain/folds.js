/*
  The form of the twin brain (TwinBrain.jsx), seen from above: two halves with a
  gap between them. One half is described here, its flat side along x = 0 and
  1 tall either way; the other is its mirror image.

  Both halves have the same folds. They are one closed line, grown inside the
  outline until it had folded itself all over it, the way coral does.
*/

/* the outline, from the bottom of the flat side round and back */
const SHAPE = [
  [0, -0.88],
  [0, -0.45],
  [0, 0],
  [0, 0.45],
  [0, 0.88],
  [0.045, 0.965],
  [0.13, 1],
  [0.27, 0.965],
  [0.45, 0.86],
  [0.62, 0.67],
  [0.745, 0.43],
  [0.83, 0.17],
  [0.865, -0.07],
  [0.85, -0.3],
  [0.775, -0.52],
  [0.63, -0.72],
  [0.45, -0.87],
  [0.27, -0.965],
  [0.13, -0.995],
  [0.045, -0.96],
];

/* the line: x, y, x, y... in thousandths */
// prettier-ignore
const LINE = [
  553, -83, 586, -68, 622, -72, 650, -95, 667, -128, 682, -162, 705, -191,
  737, -208, 773, -205, 796, -178, 803, -141, 803, -104, 800, -67, 796, -30,
  792, 7, 781, 42, 759, 71, 724, 83, 687, 82, 650, 79, 613, 75, 576, 75, 539,
  79, 505, 94, 481, 122, 477, 157, 497, 188, 530, 203, 566, 209, 604, 210,
  641, 212, 677, 218, 710, 235, 728, 266, 724, 302, 703, 331, 670, 347, 633,
  349, 596, 346, 558, 345, 521, 347, 485, 357, 453, 374, 423, 397, 396, 422,
  367, 446, 337, 468, 305, 486, 272, 504, 242, 525, 218, 554, 204, 588, 196,
  624, 191, 661, 192, 698, 202, 733, 230, 755, 266, 746, 296, 724, 319, 695,
  339, 664, 361, 634, 387, 608, 416, 584, 444, 560, 471, 534, 499, 510, 531,
  490, 567, 482, 603, 488, 623, 518, 619, 554, 603, 587, 581, 617, 557, 645,
  532, 673, 506, 700, 481, 728, 457, 756, 432, 783, 406, 810, 378, 835, 348,
  856, 315, 874, 282, 890, 247, 903, 212, 915, 175, 923, 138, 924, 104, 912,
  80, 884, 68, 849, 62, 812, 60, 775, 59, 738, 58, 701, 58, 663, 60, 626, 62,
  589, 64, 552, 66, 515, 69, 478, 81, 443, 105, 416, 138, 399, 173, 388, 209,
  376, 243, 361, 275, 343, 304, 320, 328, 292, 340, 257, 327, 223, 296, 205,
  259, 206, 224, 217, 190, 233, 156, 247, 119, 254, 84, 244, 66, 212, 64,
  176, 77, 142, 104, 116, 136, 99, 172, 87, 207, 77, 243, 67, 279, 58, 315,
  48, 349, 33, 376, 8, 391, -25, 382, -60, 352, -81, 316, -87, 279, -83, 243,
  -74, 207, -63, 172, -52, 135, -45, 99, -47, 70, -68, 62, -104, 72, -139,
  97, -166, 130, -183, 165, -195, 200, -206, 236, -217, 272, -224, 309, -228,
  347, -231, 382, -242, 408, -267, 410, -303, 391, -334, 365, -360, 338,
  -386, 314, -414, 289, -442, 259, -463, 224, -463, 201, -435, 189, -399,
  175, -365, 151, -338, 116, -327, 82, -337, 63, -368, 58, -405, 59, -442,
  61, -479, 62, -516, 64, -553, 70, -590, 91, -620, 125, -633, 162, -633,
  199, -629, 236, -629, 270, -641, 295, -668, 298, -704, 277, -734, 246,
  -754, 210, -766, 174, -773, 137, -778, 102, -789, 75, -812, 65, -848, 75,
  -883, 102, -908, 137, -919, 175, -919, 211, -912, 247, -902, 282, -889,
  315, -873, 348, -856, 380, -836, 410, -814, 439, -792, 469, -770, 500,
  -749, 531, -729, 562, -707, 589, -681, 608, -650, 609, -614, 583, -589,
  547, -581, 510, -586, 474, -595, 438, -592, 413, -567, 412, -530, 428,
  -497, 454, -470, 485, -450, 520, -439, 557, -438, 593, -447, 628, -458,
  664, -469, 701, -469, 732, -452, 748, -418, 744, -383, 720, -355, 688,
  -337, 654, -321, 621, -305, 591, -283, 567, -255, 549, -222, 536, -188,
  529, -151, 534, -114,
];

export const FOLD = 0.07; // half the width of a fold
const DEPTH = 0.4; // of a half, at its deepest
const RELIEF = 0.058; // of the folds on it

const spline = (points, n) =>
  points.flatMap((_, i) => {
    const [a, b, c, d] = [-1, 0, 1, 2].map(
      k => points[(i + k + points.length) % points.length]
    );
    return Array.from({ length: n }, (_, j) => {
      const t = j / n;
      return [0, 1].map(
        k =>
          0.5 *
          (2 * b[k] +
            (c[k] - a[k]) * t +
            (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
            (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)
      );
    });
  });

const outline = spline(SHAPE, 6);
const knots = Array.from({ length: LINE.length / 2 }, (_, i) => [
  LINE[i * 2] / 1000,
  LINE[i * 2 + 1] / 1000,
]);
export const line = spline(knots, 4); // evenly spaced, near enough

/* the closest point of a closed line: distance, how far along (0..1), side */
function nearest(path, x, y) {
  let best = Infinity;
  let along = 0;
  let side = 1;
  for (let i = 0; i < path.length; i++) {
    const a = path[i];
    const b = path[(i + 1) % path.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const px = x - a[0];
    const py = y - a[1];
    const t = Math.max(
      0,
      Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy))
    );
    const d = (px - dx * t) ** 2 + (py - dy * t) ** 2;
    if (d < best) {
      best = d;
      along = (i + t) / path.length;
      side = dx * py - dy * px > 0 ? 1 : -1;
    }
  }
  return [Math.sqrt(best), along, side];
}

export function inside(x, y) {
  let odd = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, ay] = outline[i];
    const [bx, by] = outline[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
      odd = !odd;
  }
  return odd;
}
/* how far inside the outline, negative outside */
export const depth = (x, y) =>
  nearest(outline, x, y)[0] * (inside(x, y) ? 1 : -1);

/* a half as a pillow, before it is folded */
export function dome(x, y) {
  const e = Math.max(0, Math.min(1, depth(x, y) / 0.42));
  return DEPTH * Math.sqrt(1 - (1 - e) ** 2) - 0.1 * (x * x + 0.5 * y * y);
}
/* and which way it slopes there */
export function slope(x, y) {
  const d = 0.02;
  return [
    (dome(x + d, y) - dome(x - d, y)) / (2 * d),
    (dome(x, y + d) - dome(x, y - d)) / (2 * d),
  ].map(s => Math.max(-3, Math.min(3, s)));
}
/* where a spot is on the folds: how high (0 in a furrow, 1 on a crest), how far
   along the line and how far across it (-1..1) */
export function fold(x, y) {
  const [d, along, side] = nearest(line, x, y);
  const across = Math.min(1, d / (FOLD * 1.22));
  return {
    crest: Math.sqrt(1 - across * across),
    along,
    across: across * side,
  };
}
export const height = (x, y) => dome(x, y) + RELIEF * fold(x, y).crest;

/* The surface of a half, as a grid from its flat side to its rim. */
export function skin(columns = 76, rows = 168) {
  const rim = [];
  for (let j = 0; j <= rows; j++) {
    // closer together toward the ends, where the outline turns
    const y = -Math.cos((j / rows) * Math.PI) * 0.998;
    const cuts = [];
    for (let i = 0, k = outline.length - 1; i < outline.length; k = i++) {
      const [ax, ay] = outline[i];
      const [bx, by] = outline[k];
      if (ay > y !== by > y) cuts.push(((bx - ax) * (y - ay)) / (by - ay) + ax);
    }
    rim.push(
      cuts.length > 1
        ? [y, Math.min(...cuts), Math.max(...cuts)]
        : [y, 0.13, 0.131]
    );
  }
  const position = [];
  const paint = []; // crest, along, across
  for (const [y, from, to] of rim)
    for (let i = 0; i <= columns; i++) {
      const x =
        from + (to - from) * (0.5 - 0.5 * Math.cos((i / columns) * Math.PI));
      const f = fold(x, y);
      position.push(x, y, dome(x, y) + RELIEF * f.crest);
      paint.push(f.crest, f.along, f.across);
    }
  const index = [];
  const w = columns + 1;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const a = j * w + i;
      index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
  return { position, paint, index };
}
