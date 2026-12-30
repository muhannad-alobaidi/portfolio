/*
  The digital half's wiring: traces on a grid that start at a chip or anywhere
  there is room, prefer to go straight, turn by 45 degrees and stop before they
  touch each other. Together they fill the half (folds.js).
*/
import { depth } from './folds';

export const GRID = 0.054;
const WAYS = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];

/* spots: [{ x, y, size, pins }] are kept clear; those with pins get wires */
export function route(spots) {
  let seed = 7;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const taken = new Set();
  const key = (i, j) => `${i},${j}`;
  const at = (i, j) => [(i + 0.7) * GRID, j * GRID];
  const free = (i, j) => {
    if (taken.has(key(i, j))) return false;
    const [x, y] = at(i, j);
    return depth(x, y) > GRID * 0.62;
  };
  const crossed = new Set(); // cells a diagonal already runs through

  const walk = (i, j, way) => {
    const path = [[i, j]];
    taken.add(key(i, j));
    const longest = 5 + chance() * 16;
    while (path.length < longest) {
      // straight on if it can, else a little to one side
      const lean = chance() < 0.5 ? 1 : -1;
      const tries = chance() < 0.16 ? [lean, 0, -lean] : [0, lean, -lean];
      const next = tries
        .map(turn => (way + turn + 8) % 8)
        .find(w => {
          const [di, dj] = WAYS[w];
          if (!free(i + di, j + dj)) return false;
          return !(di && dj && crossed.has(key(i + di / 2, j + dj / 2)));
        });
      if (next === undefined) break;
      way = next;
      const [di, dj] = WAYS[way];
      if (di && dj) crossed.add(key(i + di / 2, j + dj / 2));
      i += di;
      j += dj;
      taken.add(key(i, j));
      path.push([i, j]);
    }
    return path;
  };

  const starts = [];
  for (const { x, y, size, pins } of spots) {
    const r = size / 2 + GRID * 0.35;
    const i0 = Math.round(x / GRID - 0.7);
    const j0 = Math.round(y / GRID);
    const n = Math.round(r / GRID);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) taken.add(key(i0 + i, j0 + j));
    if (!pins) continue;
    for (let k = -n + 1; k < n; k++)
      starts.push(
        [i0 + n + 1, j0 + k, 0],
        [i0 - n - 1, j0 + k, 4],
        [i0 + k, j0 + n + 1, 2],
        [i0 + k, j0 - n - 1, 6]
      );
  }
  const paths = [];
  const begin = (i, j, way) => {
    if (!free(i, j)) return;
    const path = walk(i, j, way);
    if (path.length > 2) paths.push(path.map(p => at(...p)));
    else path.forEach(p => taken.delete(key(...p))); // room for another
  };
  starts.forEach(s => begin(...s));
  const rest = [];
  for (let j = -18; j <= 18; j++)
    for (let i = 0; i < 16; i++) rest.push([i, j]);
  for (let n = rest.length - 1; n > 0; n--) {
    const m = (chance() * (n + 1)) | 0;
    [rest[n], rest[m]] = [rest[m], rest[n]];
  }
  for (let again = 0; again < 4; again++)
    for (const [i, j] of rest) begin(i, j, (chance() * 8) | 0);
  return paths;
}
