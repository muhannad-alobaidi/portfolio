/*
  The road the jobs stand along: how it runs, and where each of them is on it.
  Shared by path.js, which walks it, and TimeRoad.jsx, which draws it.

  `s` is the distance along it from the first job and grows with time; `lane` is
  the side of the fork, where two jobs ran next to each other. Its own units:
  x to the right, y up, and it leads away into -z.
*/
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};

/* A new job needs a place here. */
export const STOPS = {
  'SEK · TRAINEE': [0, 0],
  'SEK · WEB': [6, 0],
  'SEK · FRONTEND': [12, 0],
  BAITY: [20.5, 1],
  KASHFIA: [20.5, -1],
  'ROWAD AL HELOOL': [27, 1],
};
/* where he stands himself: `beside` the newest job, and closer once it is open */
export const HOST = { label: 'ROWAD AL HELOOL', s: 27, lane: 1, beside: [2.05, 1.25], high: 2.06 };
export const FORK = [15.4, 20];
export const GAP = [12.8, 17.4]; // the move from one city to the other
export const TODAY = 32;

const FORK_WIDE = 1.75;
const middle = s => 3.1 * Math.sin((s * Math.PI) / 12);
const rise = s => 0.085 * s;

export const spot = (s, lane = 0) => [
  middle(s) + lane * FORK_WIDE * smooth(...FORK, s),
  rise(s),
  -s,
];
/* the ground beside it, which is flat where the road is */
export const ground = (x, s) => {
  const away = smooth(1.6, 9, Math.abs(x - middle(s)) - 1.5 * smooth(...FORK, s));
  const hills =
    Math.sin(x * 0.42 + s * 0.13) * 0.55 +
    Math.sin(x * 0.17 - s * 0.31 + 2) * 0.7 +
    Math.sin(x * 0.9 + s * 0.7) * 0.12;
  return rise(s) + away * (hills + 0.25);
};
