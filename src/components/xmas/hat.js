/*
  A Santa hat, for his head and a smaller one for the robot's. It stands on 0, is
  1 across, and its tip hangs over to one side.
*/
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dice } from './shapes';

const SPINE = new THREE.CatmullRomCurve3(
  [[0, 0, 0], [0.01, 0.3, -0.02], [0.07, 0.62, -0.07], [0.27, 0.84, -0.15], [0.52, 0.8, -0.2], [0.66, 0.58, -0.22]].map(p => new THREE.Vector3(...p))
);

/* the felt: rings along that line, each narrower, with a few soft folds; `full` is
   how much it swells above the fur, for the hair under it */
export function felt(full = 0) {
  const [rings, sides] = [26, 26];
  const { binormals, normals } = SPINE.computeFrenetFrames(rings, false);
  const at = [];
  const index = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    SPINE.getPointAt(t, p);
    const swell = 1 + full * Math.sin(Math.PI * Math.min(1, t / 0.6));
    const r = (0.5 * (1 - t ** 1.35) ** 0.85 + 0.035) * swell;
    const flat = 1 - Math.min(1, t * 6); // the first ring lies level
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const fold = 1 + 0.045 * Math.sin(a * 5 + t * 9) * Math.min(1, t * 4) * (1 - t);
      const [c, s] = [Math.cos(a) * r * fold, Math.sin(a) * r * fold];
      const n = normals[i];
      const b = binormals[i];
      const x = n.x * c + b.x * s;
      const y = (n.y * c + b.y * s) * (1 - flat);
      at.push(p.x + x, p.y + y, p.z + n.z * c + b.z * s);
      if (i < rings && j < sides) {
        const k = i * (sides + 1) + j;
        index.push(k, k + sides + 1, k + 1, k + 1, k + sides + 1, k + sides + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/* the fur: a ring of tufts, and one ball of it at the tip */
export function fur() {
  const roll = dice(5);
  const tufts = [];
  const tuft = (r, x, y, z) => tufts.push(new THREE.IcosahedronGeometry(r, 1).rotateX(roll() * 3).rotateY(roll() * 3).translate(x, y, z));
  for (let i = 0; i < 56; i++) {
    const a = (i / 28) * Math.PI * 2;
    const up = i < 28 ? -0.035 : 0.045;
    tuft(0.088 + roll() * 0.022, Math.cos(a + up) * 0.52, up + 0.02 + (roll() - 0.5) * 0.03, Math.sin(a + up) * 0.52);
  }
  const tip = SPINE.getPointAt(1);
  for (let i = 0; i < 22; i++) {
    const y = 1 - (2 * (i + 0.5)) / 22;
    const r = Math.sqrt(1 - y * y) * 0.085;
    tuft(0.062 + roll() * 0.02, tip.x + Math.cos(i * 2.4) * r, tip.y + y * 0.085, tip.z + Math.sin(i * 2.4) * r);
  }
  const all = mergeGeometries(tufts);
  tufts.forEach(g => g.dispose());
  return all;
}
