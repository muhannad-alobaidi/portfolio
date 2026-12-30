/*
  Where the skills grow: a root at the bottom, two limbs, and a group of skills at
  the end of every branch. Shared by stars.js, which hangs the constellations in
  it, and SkillTree.jsx, which draws the branches.

  Everything is given as it is seen, [x, y] on the page and z for how deep it is
  (world/page.js), and turned into a place by `deep`.
*/
import { PLANE } from '../world/page';

/* at: place, depth, size. by: what its branch goes past on the way from the limb */
const WIDE = {
  root: [0, -2.5, 1.1],
  fork: [0, -2.05, 0.5],
  limbs: [
    { name: 'Engineering', sub: 'how I build, and why', at: [-2.9, -1.3, 0.2] },
    { name: 'Tech stack', sub: 'the bigger, the more used', at: [2.95, -1.72, 0.3] },
  ],
  groups: {
    'FRONTEND ENGINEERING': { limb: 0, at: [-4.9, 1.15, 0.1], size: 0.54 },
    'BACKEND ENGINEERING': { limb: 0, at: [-2.85, 1.65, -1.5], size: 0.52 },
    'PRODUCT IMPACT': { limb: 0, at: [-1.08, 1.15, -0.5], size: 0.56 },
    BACKEND: { limb: 1, at: [0.98, 2.15, -1.4], size: 0.5, by: [[1.7, -0.2, -0.4]] },
    FRONTEND: { limb: 1, at: [2.95, 2.15, -2.4], size: 0.45, by: [[3, -0.2, -0.8]] },
    MOBILE: { limb: 1, at: [4.95, 2.1, -0.9], size: 0.54, by: [[4.08, -0.2, -0.3]] },
    'AI · SECURITY': { limb: 1, at: [1.02, 0.05, 0.3], size: 0.48 },
    'DESIGN · 3D': { limb: 1, at: [2.36, 0.05, 0.9], size: 0.46 },
    CMS: { limb: 1, at: [3.5, 0.05, 0.6], size: 0.54 },
    'CLOUD · DEVOPS': { limb: 1, at: [4.7, 0.05, 0.8], size: 0.45 },
  },
};
const TALL = {
  root: [0, -2.32, 0.8],
  fork: [0, -2.16, 0.5],
  limbs: [
    { name: 'Engineering', at: [-0.95, -1.62, 0.2] },
    { name: 'Tech stack', at: [0.6, -1.93, 0.2] },
  ],
  groups: {
    'FRONTEND ENGINEERING': { limb: 0, at: [-1.14, 2.2, -1], size: 0.27, by: [[-0.68, -0.7, 0], [-0.68, 1, -0.6]] },
    'BACKEND ENGINEERING': { limb: 0, at: [-1.14, 0.85, -0.3], size: 0.27, by: [[-0.7, -0.7, 0]] },
    'PRODUCT IMPACT': { limb: 0, at: [-1.14, -0.5, 0.4], size: 0.29 },
    FRONTEND: { limb: 1, at: [0.53, 2.2, -1.4], size: 0.35, by: [[0.53, -1, 0], [0.53, 0.7, -0.8]] },
    BACKEND: { limb: 1, at: [0.02, 0.88, -0.8], size: 0.36, by: [[0.53, -1, 0], [0.5, 0, -0.3]] },
    MOBILE: { limb: 1, at: [1.12, 0.9, -0.6], size: 0.38, by: [[0.53, -1, 0], [0.56, 0, -0.3]] },
    'AI · SECURITY': { limb: 1, at: [0, -0.2, 0], size: 0.32, by: [[0.5, -1.05, 0.1]] },
    'CLOUD · DEVOPS': { limb: 1, at: [1.06, -0.2, 0.1], size: 0.32, by: [[0.56, -1.05, 0.1]] },
    'DESIGN · 3D': { limb: 1, at: [0, -1.24, 0.4], size: 0.27 },
    CMS: { limb: 1, at: [1.12, -1.24, 0.4], size: 0.36 },
  },
};

/* the place that is seen at x, y when it is z deep */
export const deep = ([x, y, z]) => {
  const k = (PLANE - z) / PLANE;
  return [x * k, y * k, z];
};

/* The tree for a window `half` page units wide to either side. `low` is how far
   each group reaches below its middle, in its own units. */
export function grow(half, small, low) {
  const plan = small ? TALL : WIDE;
  const fit = small ? Math.min(1.25, half / 1.62) : Math.min(1.12, (half - 0.8) / 5.42);
  const put = ([x, y, z]) => [x * fit, y, z];
  const size = small ? Math.min(1.1, fit) : fit;
  const root = put(plan.root);
  const limbs = plan.limbs.map(l => ({ ...l, at: put(l.at) }));
  const groups = {};
  Object.entries(plan.groups).forEach(([label, g]) => {
    const at = put(g.at);
    const k = g.size * size;
    const end = [at[0], at[1] - low[label] * k - (small ? 0.24 : 0.36), at[2]];
    groups[label] = {
      limb: g.limb,
      at,
      size: k,
      end,
      way: [root, put(plan.fork), limbs[g.limb].at, ...(g.by || []).map(put), end].map(deep),
    };
  });
  return { root, limbs, groups };
}
