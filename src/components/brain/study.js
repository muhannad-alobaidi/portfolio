/*
  What he studied, as a flight of steps: the degree in Baghdad at the foot, the
  latest course at the top, and from there the line goes on to the brain. On each
  step lies a thing that stands for it, which comes to the middle when it is
  picked. The brain engine moves this on, asks what is under the cursor and lets it
  write the names; StudyThings.jsx builds the steps and the things.

  Same contract as ring.js: page units (world/page.js) for the panels, CSS px for
  what goes in and for `box`.
*/
import * as THREE from 'three';
import { HALF, PLANE } from '../world/page';
import { rest, spring } from './spring';

const NAMES = {
  'COMPUTER ENG': 'Computer engineering',
  'GAME DEV': 'Game development',
  'WEB DEV': 'Web development',
  'AI DEVELOPMENT': 'AI development',
  'ETHICAL HACKING': 'Ethical hacking',
};
const years = leaf => leaf.stat.match(/\d{4}/g);
export const nameOf = leaf => NAMES[leaf.label] || leaf.label;
export const yearsOf = leaf => {
  const [from, to] = years(leaf);
  return from === to ? from : `${from} – ${to.slice(2)}`;
};

const { smoothstep, lerp } = THREE.MathUtils;
/* the steps: how wide and deep, how far apart, where the lowest is, and how big
   what lies on them is */
const WIDE = { size: [1.84, 1.2], gap: [1.98, 0.52, -0.16], low: -1.05, thing: 1, tilt: 0.27 };
const TALL = { size: [1.9, 1.05], gap: [0.27, 0.88, -0.42], low: -1.5, thing: 0.56, tilt: 0.24 };

export function createStudy(leaves, calm) {
  // two of the same year: the one that took less comes first
  const order = leaves
    .map((_, i) => i)
    .sort((a, b) => years(leaves[a])[0] - years(leaves[b])[0] || years(leaves[a])[1] - years(leaves[b])[1]);
  const N = leaves.length;
  const panels = leaves.map((leaf, i) => ({
    label: leaf.label,
    name: nameOf(leaf),
    years: yearsOf(leaf),
    rank: order.indexOf(i), // the lowest is 0
    out: rest(), // 1: picked, in front
    hot: rest(),
    act: rest(), // how much it is doing what it does
    up: 0, // how far its step has risen
    at: [0, 0, 0], // the middle of its step, on the stairs
    x: 0, y: 0, z: 0, size: 1, yaw: 0, pitch: 0,
    alpha: 0,
    light: 1,
    box: [0, 0, 0, 0],
  }));
  const aside = rest(); // 1: one of them is picked
  const beside = rest(); // 1: and stands beside its words
  const pulled = rest();
  const lookX = rest();
  const lookY = rest();
  const view = new THREE.Matrix4(); // from the stairs to the page
  const turn = new THREE.Matrix4();
  const v = new THREE.Vector3();
  let plan = WIDE;
  let pull = 0;
  let small = false;
  let since = 0;
  let unit = 100;
  let size = [1, 1];
  let row = 0;
  let home = [0, 0];

  const onScreen = p => {
    const k = (PLANE / Math.max(0.5, PLANE - p.z)) * unit;
    return [size[0] / 2 + p.x * k, size[1] / 2 - p.y * k, k];
  };
  const see = (x, y, z) => onScreen(v.set(x, y, z).applyMatrix4(view));
  const spot = k => [
    (k - (N - 1) / 2) * plan.gap[0] - (small ? 0 : 0.2),
    plan.low + k * plan.gap[1],
    k * plan.gap[2],
  ];

  return {
    tracker: 'study',
    quiet: true, // the names are there already
    turns: true, // by hand, also the one that is picked
    panels,
    view,
    aside,
    alpha: 0,
    front: 0,
    told: false, // the words are there: set by BrainSection
    more: [0, 0], // where the pill goes
    get plan() {
      return plan;
    },
    /* the way up goes on from the last step */
    get root() {
      if (small) return [size[0] - 44, size[1] * 0.76 - 128];
      const [x, y, z] = spot(N - 1);
      return see(x + plan.size[0] / 2, y, z).slice(0, 2);
    },
    taken: (w, h) =>
      small
        ? [[w / 2 - 95, w / 2 + 95, 0, h]]
        : [
            [w * 0.28, w * 0.72, h * 0.12, row + 26],
            ...panels.map(p => {
              const [x, y, z] = spot(p.rank);
              const [cx, cy, k] = see(x, y, z);
              return [cx - k * 0.95, cx + k * 0.95, cy - k * 1.2, h];
            }),
          ],
    show() {},
    order,
    /* the robot stands on the step itself, or beside what was picked */
    guide(leaf, { h, open }) {
      const p = panels[leaf];
      const [l, t, r, b] = p.box;
      const look = [(l + r) / 2, (t + b) / 2];
      if (open >= 0) return { x: Math.max(small ? 34 : 60, l - (small ? 4 : 20)), y: small ? b : Math.min(h - 60, b + 20), unit: small ? 44 : 78, dir: 1, look };
      const [x, y, z] = p.at;
      const [px, py] = see(x - plan.size[0] * (small ? 0.42 : 0.4), y, z + plan.size[1] * 0.3);
      return { x: Math.max(30, px), y: py, unit: small ? 46 : 62, dir: 1, look, pose: 'stand', tilt: 0.12 };
    },
    // scrolling down goes up the stairs
    start: way => order[way > 0 ? 0 : N - 1],
    next: (i, way) => order[Math.max(0, Math.min(N - 1, panels[i].rank + way))],
    drag(px) {
      pull = Math.max(-1.2, Math.min(1.2, pull + px * 0.006));
    },
    drop() {
      pull = 0;
    },

    update({ dt, t, w, h, x0, y0, scale, alpha, open, hot, lit, mx, my, home: brain }) {
      this.alpha = alpha;
      home = brain;
      size = [w, h];
      unit = h / 2 / HALF;
      const half = w / 2 / unit;
      small = w < 900;
      plan = small ? TALL : WIDE;
      const now = calm ? 0.01 : 1;
      const clock = calm ? 0 : t / 1000;
      const inside = !calm && mx > 0 && mx < w && my > 0 && my < h;
      spring(lookX, inside ? mx / w - 0.5 : 0, dt, 1.4);
      spring(lookY, inside ? my / h - 0.5 : 0, dt, 1.4);
      spring(pulled, pull, dt, 0.7);
      spring(aside, open >= 0 ? 1 : 0, dt, 0.95 * now);
      spring(beside, open >= 0 && this.told ? 1 : 0, dt, 1.05 * now);
      // they rise one after the other, each time you get here
      since = alpha < 0.05 ? 0 : since + dt;

      const fit = small ? Math.min(1, half / 1.6) : Math.min(1, half / 6);
      const left = (x0 - w / 2) / unit;
      const down = (y0 - h / 2) / unit;
      const tilt = plan.tilt + lookY.v * 0.1;
      const k = scale * fit;
      view
        .makeTranslation(left, -down, -0.5 * aside.v)
        .multiply(turn.makeScale(k, k, k))
        .multiply(turn.makeRotationX(tilt))
        .multiply(turn.makeRotationY(lookX.v * 0.16));
      row = small ? h * 0.76 : h / 2 + 1.74 * unit * Math.max(0.85, fit);
      this.more = [w / 2, row];

      // where the picked one goes: the middle, or beside (on a phone above) its words
      const b = beside.v;
      const mid = small ? [0, lerp(0.55, 1.75, b)] : [-0.42 * half * b, lerp(0.6, 0.15, b)];
      const large = small ? lerp(Math.min(1.75, half * 1.1), 1.15, b) : 2.05 * fit;

      panels.forEach((p, i) => {
        spring(p.out, i === open ? 1 : 0, dt, 0.95 * now);
        spring(p.hot, i === hot || lit?.has(i) ? 1 : 0, dt, 0.35);
        // under a finger there is no hovering: they wake by being picked
        spring(p.act, i === open || i === hot || lit?.has(i) ? 1 : 0, dt, 1.1 * now);
        p.up = calm ? 1 : smoothstep(since, 0.15 + p.rank * 0.2, 1.35 + p.rank * 0.2);
        const o = p.out.v;
        const away = aside.v * (1 - o);
        const [sx, sy, sz] = spot(p.rank);
        p.at = [sx, sy - 0.9 * (1 - p.up), sz];

        // it floats a little above its step
        const float = calm ? 0 : 0.035 * Math.sin(clock * 0.9 + p.rank * 1.3);
        v.set(sx, p.at[1] + 0.62 * plan.thing + float + 0.06 * p.hot.v, sz).applyMatrix4(view);
        const lift = Math.sin(Math.PI * Math.min(1, o));
        p.x = lerp(v.x, mid[0] + left, o);
        p.y = lerp(v.y, mid[1] + float * 2 - down, o) + 0.25 * lift;
        p.z = lerp(v.z, 0, o) + 0.4 * lift;
        p.size = lerp(plan.thing * k * (1 + 0.06 * p.hot.v), large * scale, o);
        const own = small ? 0 : -(p.rank - (N - 1) / 2) * 0.13;
        p.yaw = lerp(own, 0, o) + lookX.v * 0.7 + 0.1 * Math.sin(clock * 0.5 + p.rank * 1.7) + pulled.v * (open < 0 ? 0.6 : o);
        p.pitch = lerp(tilt * 0.6, 0.1, o) + lookY.v * 0.3;
        p.light = 1 - 0.6 * away;
        p.alpha = alpha * p.up * (small ? Math.max(0, 1 - away * 1.6) : (1 - 0.45 * away) * (1 - away * b));
        // the steps make way for what was on them, and are gone behind the words
        p.step = alpha * p.up * (1 - b) * (1 - (small ? 0.88 : 0.62) * aside.v);

        const [cx, cy, near] = onScreen(p);
        const reach = 0.72 * p.size * near + 8;
        const [, edge] = see(sx, sy, sz + plan.size[1] / 2);
        p.box = [cx - reach, cy - reach, cx + reach, lerp(edge + (small ? 26 : 50), cy + reach, o)];
      });
    },

    pick(x, y) {
      let best = -1;
      let least = Infinity;
      panels.forEach(({ alpha, box: [l, top, r, b], out }, i) => {
        if (alpha < 0.3 || x < l || x > r || y < top || y > b) return;
        const far = out.v > 0.5 ? -1 : Math.hypot(x - (l + r) / 2, y - (top + b) / 2);
        if (far < least) [best, least] = [i, far];
      });
      return best;
    },

    draw(cx, dpr, alpha) {
      if (alpha < 0.02) return;
      cx.save();
      cx.scale(dpr, dpr);
      const [x, y] = this.root;
      const last = panels[order[N - 1]].up * (1 - beside.v);
      const g = cx.createLinearGradient(x, y, ...home);
      g.addColorStop(0, `rgba(75,232,255,${(small ? 0 : 0.6) * alpha * last})`);
      g.addColorStop(0.2, `rgba(75,232,255,${0.45 * alpha * last})`);
      g.addColorStop(1, `rgba(75,232,255,${0.15 * alpha * last})`);
      cx.strokeStyle = g;
      cx.lineWidth = 1;
      cx.beginPath();
      cx.moveTo(x, y);
      cx.quadraticCurveTo((x + home[0]) / 2, y, ...home);
      cx.stroke();

      // on the front of each step, until one is picked
      const big = small ? 12.5 : Math.min(15, size[0] / 88);
      panels.forEach(({ name, years: when, rank, up, hot }) => {
        const a = alpha * up * (1 - aside.v);
        if (a < 0.02) return;
        const [sx, sy, sz] = spot(rank);
        // the lowest step stands in front of a part of the second
        const clear = !small && rank === 1 ? 0.25 : 0;
        const [px, py] = see(sx + clear, sy, sz + plan.size[1] / 2);
        const bright = `rgba(226,243,250,${a * (0.8 + 0.2 * hot.v)})`;
        const faint = `rgba(143,195,214,${a * 0.85})`;
        cx.font = `500 ${big}px Poppins, sans-serif`;
        if (small) {
          // name and years on one line
          const wide = cx.measureText(name).width;
          cx.font = `400 ${big - 1.5}px Poppins, sans-serif`;
          const all = wide + 8 + cx.measureText(when).width;
          cx.textAlign = 'left';
          cx.fillStyle = faint;
          cx.fillText(when, px - all / 2 + wide + 8, py + 19);
          cx.font = `500 ${big}px Poppins, sans-serif`;
          cx.fillStyle = bright;
          cx.fillText(name, px - all / 2, py + 19);
          return;
        }
        cx.textAlign = 'center';
        cx.fillStyle = bright;
        cx.fillText(name, px, py + 26);
        cx.font = `400 ${big - 2.5}px Poppins, sans-serif`;
        cx.fillStyle = faint;
        cx.fillText(when, px, py + 45);
      });
      cx.restore();
    },
  };
}
