/*
  Holding the robot by its head: where the hand is in the room, given only where
  the cursor is on the screen, and what lies below for it to land on.

  Everything here is measured from the room as it stands (see Desk.jsx for the
  units): flat tops it can stand on, and the things on them it can't.
*/
import * as THREE from 'three';

const { clamp } = THREE.MathUtils;

export const FLOOR = 0.06;
const DESK = 2.62;
const CABINET = 2.11;
const LAPTOP = { x: -2.232, y: 2.678, z: 1.893 };
const MONITOR = 4.6;

/* boxes as [x0, x1, z0, z1] */
const inside = ([a, b, c, d], x, z, grow = 0) =>
  x > a - grow && x < b + grow && z > c - grow && z < d + grow;

const DESK_TOP = [-4.3, 2.95, 1.05, 4.3];
const DESK_FREE = [-3.6, 2.66, 1.35, 3.98];
const ON_DESK = [
  [-1.9, 1.5, 2.72, 3.62], // monitor
  [-3.9, -2.12, 2.4, 4.3], // papers
  [-0.85, 1.36, 1.0, 2.14], // keyboard, and his hands
  [-1.3, -0.72, 1.55, 2.32], // mouse
  [1.42, 2.0, 1.72, 2.32], // phone
];
const BY_LAPTOP = [-3.8, -1.86, 1.1, 2.42];
const CABINET_TOP = [1.6, 3.45, -1.25, 1.05];
const CABINET_FREE = [1.86, 3.22, -0.98, 0.86];
const GLOBE = [2.25, 3.1, 0.36, 1.1];
const MONITOR_TOP = [-1.45, 1.05, 2.98, 3.26];
/* on the floor: the furniture, him and his chair */
const FURNITURE = [
  [-4.85, 3.85, 0.7, 4.65],
  [-1.85, 3.85, -2.05, 0.8],
];
/* something else on the floor, for as long as it is there: returns how to take it away */
export function block(box) {
  FURNITURE.push(box);
  return () => FURNITURE.splice(FURNITURE.indexOf(box), 1);
}
const MIDDLE = { x: -0.2, z: 1.3, r: 6.2 };
/* what it has to be lifted over */
const TALL = [
  { box: [-1.75, 1.4, 2.8, 3.45], y: MONITOR + 0.05 },
  { box: [-1.25, 1.25, -1.5, 0.95], y: 5.05 },
  { box: [-3.9, -2.2, 2.5, 4.3], y: 3.6 },
];

const free = (boxes, x, z) => !boxes.some(b => inside(b, x, z, -1e-4));

/* the nearest spot within `area` (if any) that is in none of the boxes */
function clear(x, z, boxes, area) {
  if (area) {
    x = clamp(x, area[0], area[1]);
    z = clamp(z, area[2], area[3]);
  }
  if (free(boxes, x, z)) return { x, z };
  const xs = [x, ...boxes.flatMap(b => [b[0], b[1]])];
  const zs = [z, ...boxes.flatMap(b => [b[2], b[3]])];
  let best = null;
  let near = Infinity;
  for (const a of xs)
    for (const b of zs) {
      const d = (a - x) ** 2 + (b - z) ** 2;
      if (d < near && free(boxes, a, b) && (!area || inside(area, a, b, 1e-3))) {
        near = d;
        best = { x: a, z: b };
      }
    }
  return best ?? { x, z };
}

/* What is under a robot at x, z, `y` high: where exactly it would come to stand,
   and on what. `globe`: the globe is still in its place. */
export function below(x, y, z, globe) {
  if (y > MONITOR - 0.1 && inside(MONITOR_TOP, x, z, 0.2))
    return { x: clamp(x, MONITOR_TOP[0], MONITOR_TOP[1]), y: MONITOR, z: 3.12, on: 'monitor' };
  if (y > DESK - 0.4 && inside(DESK_TOP, x, z)) {
    if (inside(BY_LAPTOP, x, z)) return { ...LAPTOP, on: 'laptop' };
    return { ...clear(x, z, ON_DESK, DESK_FREE), y: DESK, on: 'desk' };
  }
  if (y > CABINET - 0.4 && inside(CABINET_TOP, x, z))
    return { ...clear(x, z, globe ? [GLOBE] : [], CABINET_FREE), y: CABINET, on: 'cabinet' };
  const dx = x - MIDDLE.x;
  const dz = z - MIDDLE.z;
  const k = Math.min(1, MIDDLE.r / Math.max(1e-3, Math.hypot(dx, dz)));
  return { ...clear(MIDDLE.x + dx * k, MIDDLE.z + dz * k, FURNITURE), y: FLOOR, on: 'floor' };
}

/* can it walk from one spot to another, both on the same level? */
export function open(from, to) {
  const boxes = from.y < 1 ? FURNITURE : from.y > DESK - 0.1 ? ON_DESK : [];
  for (let k = 0.1; k < 1; k += 0.05) {
    const x = from.x + (to.x - from.x) * k;
    const z = from.z + (to.z - from.z) * k;
    if (boxes.some(b => inside(b, x, z, -0.12))) return false;
  }
  return true;
}

/* how high its feet have to be to pass over x, z */
export const over = (x, z) =>
  TALL.reduce((y, t) => (inside(t.box, x, z, 0.2) ? Math.max(y, t.y) : y), 0);

const HOVER = 0.34;
const REACH = 0.95; // from its feet to where it is held
const TOPS = [
  { y: MONITOR, box: MONITOR_TOP },
  { y: DESK, box: DESK_TOP },
  { y: CABINET, box: CABINET_TOP },
];
const ahead = new THREE.Vector3();

/* Where its feet should be for its head to be under the cursor. Over a surface it
   hovers just above that; anywhere else it is lifted, as far away as it was. */
export function carried(ray, last, camera, globe, out) {
  const { origin: o, direction: d } = ray;
  let hit = Infinity;
  for (const { y, box } of TOPS) {
    const t = (y + HOVER + REACH - o.y) / d.y;
    if (t > 0 && t < hit && inside(box, o.x + d.x * t, o.z + d.z * t, 0.12)) hit = t;
  }
  if (hit === Infinity && d.y < 0) {
    // the floor, but only on this side of the desk
    const t = (FLOOR + HOVER + REACH - o.y) / d.y;
    const x = o.x + d.x * t;
    const z = o.z + d.z * t;
    const near = (x - MIDDLE.x) * o.x + (z - MIDDLE.z) * o.z > -0.6 * Math.hypot(o.x, o.z);
    if (near && Math.hypot(x - MIDDLE.x, z - MIDDLE.z) < MIDDLE.r + 0.6) hit = t;
  }
  if (hit < Infinity) {
    const spot = below(o.x + d.x * hit, o.y + d.y * hit - REACH, o.z + d.z * hit, globe);
    return out.set(spot.x, spot.y + HOVER, spot.z);
  }
  camera.getWorldDirection(ahead).setY(0).normalize();
  const t = Math.max(1, ((last.x - o.x) * ahead.x + (last.z - o.z) * ahead.z) / (d.x * ahead.x + d.z * ahead.z));
  out.copy(o).addScaledVector(d, t);
  const dx = out.x - MIDDLE.x;
  const dz = out.z - MIDDLE.z;
  const k = Math.min(1, MIDDLE.r / Math.max(1e-3, Math.hypot(dx, dz)));
  out.set(MIDDLE.x + dx * k, out.y - REACH, MIDDLE.z + dz * k);
  const spot = below(out.x, Math.max(out.y, FLOOR), out.z, globe);
  out.y = clamp(out.y, spot.y + HOVER, 5.2);
  return out;
}
