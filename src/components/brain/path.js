/*
  The jobs as a road through time, from the first one in Helsinki to today in
  Baghdad. You walk along it from job to job; an open one is walked up to. The
  brain engine moves it on, asks it what is under the cursor and lets it draw the
  signs; TimeRoad.jsx draws the road and the two cities.

  Same contract as ring.js. CSS px for what goes in and for `box`.
*/
import * as THREE from 'three';
import { HALF, PLANE } from '../world/page';
import { rest, spring } from './spring';
import { FORK, GAP, HOST, STOPS, TODAY, smooth, spot } from './road';

const POST = 1.15; // how high the signs are
const BACK = 6.2; // you stand this far before a job
const FONT = 'Poppins, sans-serif';
const CYAN = '75,232,255';
const AMBER = '255,195,107';

const MONTH = /\b[A-Z]{3,}\b/g;
const spoken = s => s.replace(MONTH, w => w[0] + w.slice(1).toLowerCase());

export function createPath(leaves, calm) {
  const panels = leaves.map(leaf => {
    const [s, lane] = STOPS[leaf.label];
    const [when, city] = leaf.stat.split(' · ');
    const [from] = when.split(' — ');
    return {
      s,
      lane,
      at: spot(s, lane),
      name: leaf.name || leaf.label,
      role: leaf.sub,
      when: `${spoken(when.replace(' — ', ' – '))} · ${city}`,
      year: from.slice(-4),
      out: rest(), // 1: open
      hot: rest(),
      alpha: 0,
      far: 0, // stops from here
      box: [0, 0, 0, 0],
    };
  });
  const order = panels.map((_, i) => i).sort((a, b) => panels[a].s - panels[b].s);
  const slots = [...new Set(order.map(i => panels[i].s))];
  const last = slots.length - 1;

  const walk = rest(slots[0] - 7);
  const aside = rest(); // 1: something is open
  const side = rest(); // to the lane of the open one
  const fore = { v: null, s: 0 }; // the robot, along the road
  const wide = rest(-1); // and beside the middle of it
  const lookX = rest();
  const lookY = rest();
  let goal = 0;
  let fresh = !calm; // nobody has been here yet
  let unit = 100;
  let pulled = 0; // by a finger or the mouse, in units of the road

  const view = new THREE.Matrix4(); // from the road to the page
  const eye = new THREE.Matrix4();
  const turn = new THREE.Matrix4();
  const at = new THREE.Vector3();
  let size = [1, 1];

  const slotOf = i => slots.indexOf(panels[i].s);
  // how far beside the middle of the road the jobs of a stop are, on average
  const beside = slots.map(s => {
    const there = panels.filter(p => p.s === s);
    return there.reduce((sum, p) => sum + p.at[0], 0) / there.length - spot(s)[0];
  });
  const nearest = s =>
    slots.reduce((best, v, i) => (Math.abs(v - s) < Math.abs(slots[best] - s) ? i : best), 0);
  /* a place on the road -> css px, and how far away it is; null if behind you */
  const see = (x, y, z) => {
    at.set(x, y, z).applyMatrix4(view);
    const deep = PLANE - at.z;
    if (deep < 0.5) return null;
    const k = (PLANE / deep) * unit;
    return [size[0] / 2 + at.x * k, size[1] / 2 - at.y * k, deep];
  };

  return {
    tracker: 'path',
    // its signs say it all
    quiet: true,
    slots,
    panels,
    view,
    walk,
    aside,
    alpha: 0,
    get front() {
      return nearest(walk.v);
    },
    /* the way back to the brain runs through the sky */
    lift: -0.23,
    taken: (w, h) => [[0, w, h * 0.27, h]],

    order,
    /* where he stands. A phone has no room beside the sign: there it is in front of
       it, below the words */
    get him() {
      const o = panels[this.host].out.v;
      const phone = size[0] < 900 ? 1 - o : 0;
      const [wide, far] = HOST.beside;
      const close = size[0] < 900 ? 0.98 : far;
      const s = HOST.s - 3 * phone;
      const x = spot(HOST.s, HOST.lane)[0] + (wide + (close - wide) * o) * (1 - phone) - 0.72 * phone;
      return [x, spot(s)[1], -s];
    },
    host: leaves.findIndex(l => l.label === HOST.label),
    get goal() {
      return goal;
    },
    /* the robot walks ahead of you, on the outer side of the jobs */
    guide(leaf, { w, h, dt, open }) {
      const p = panels[leaf];
      const now = calm ? 0.01 : 1;
      const side = p.lane > 0 ? 1 : -1;
      if (fore.v === null) Object.assign(fore, rest(p.s - 4));
      // on a phone in front of the sign, as the words fill the width
      const stand = p.s - (size[0] < 900 && open < 0 ? 1.7 : 0);
      spring(fore, stand, dt, 1.9 * now);
      const beside = size[0] < 900 ? 0.8 : open >= 0 ? 1.5 : 1.55;
      const lane = p.lane * 1.75 + side * beside;
      spring(wide, lane, dt, 1.3 * now);
      if (leaf === this.host && fore.v > HOST.s - 3.4) {
        // he is there himself: it flies up beside him
        const [hx, hy, hz] = this.him;
        const small = size[0] < 900;
        const by = see(open >= 0 ? p.at[0] - 1.75 : hx + (small ? 1.45 : 1.3), hy + 0.7, hz);
        const him = see(hx, hy + HOST.high * 0.88, hz);
        const top = see(hx, hy + HOST.high + 0.1, hz);
        const feet = see(hx, hy - 0.08, hz);
        if (by && him)
          return {
            x: Math.max(40, Math.min(w - 34, by[0])),
            y: by[1],
            unit: (PLANE / by[2]) * unit * (small && open >= 0 ? 0.6 : 0.92),
            dir: open >= 0 ? 1 : -1,
            look: him,
            act: 'wave',
            there: Math.abs(walk.v - p.s) < 1,
            host: [top[0], top[1], feet[1]],
            under: small && open < 0,
          };
      }
      const s = Math.max(fore.v, walk.v - 3);
      const foot = spot(s);
      // the road is only as wide as this once it has split
      const x = foot[0] + wide.v - p.lane * 1.75 * (1 - smooth(...FORK, s));
      // no road in between: up it goes, next to the airliner
      const up = 0.8 * smooth(GAP[0] - 0.6, GAP[0] + 1, s) * (1 - smooth(GAP[1] - 1, GAP[1] + 0.6, s));
      const here = see(x, foot[1] + up, foot[2]) || [w / 2, h, PLANE];
      const next = spot(s + 0.5);
      return {
        x: Math.max(34, Math.min(w - 34, here[0])),
        y: Math.min(h - 70, here[1]),
        unit: (PLANE / here[2]) * unit * 1.05,
        dir: -side,
        look: p.top ? [p.top[0], p.top[1]] : [w / 2, h / 3],
        walk: Math.min(1, Math.abs(fore.s) / 1.2),
        fly: up > 0.15,
        heading: Math.PI - (next[0] - foot[0]) * 1.4,
        tilt: 0.2 * (1 - aside.v),
        under: size[0] < 900,
        there: Math.abs(fore.v - stand) < 0.25 && Math.abs(wide.v - lane) < 0.4,
      };
    },
    show(leaf) {
      fresh = false;
      goal = slotOf(leaf);
    },
    step(way) {
      fresh = false;
      goal = Math.max(0, Math.min(last, goal + way));
    },
    next(i, way) {
      const k = order.indexOf(i) + way;
      return order[Math.max(0, Math.min(order.length - 1, k))];
    },
    drag(px) {
      fresh = false;
      pulled -= px / (unit * 0.45);
    },
    drop() {
      const to = nearest(slots[goal] + pulled);
      // a short pull is meant as well
      goal =
        to === goal && Math.abs(pulled) > 0.8
          ? Math.max(0, Math.min(last, goal + Math.sign(pulled)))
          : to;
      pulled = 0;
    },

    update({ dt, t, w, h, x0, y0, scale, alpha, open, hot, lit, mx, my }) {
      this.alpha = alpha;
      size = [w, h];
      unit = h / 2 / HALF;
      const half = w / 2 / unit;
      const narrow = w < 900;
      const now = calm ? 0.01 : 1;

      if (open >= 0) goal = slotOf(open);
      const to = Math.max(slots[0] - 2, Math.min(slots[last] + 2, slots[goal] + pulled));
      // starts out a little before the first job and walks up to it
      if (alpha > 0.02) spring(walk, to, dt, 1.45 * now);
      else if (fresh) walk.v = slots[0] - 7;
      spring(aside, open >= 0 ? 1 : 0, dt, 1.1 * now);
      if (open >= 0) spring(side, panels[open].at[0] - spot(panels[open].s)[0], dt, 1.1 * now);
      const inside = mx > 0 && mx < w && my > 0 && my < h && !calm;
      spring(lookX, inside ? mx / w - 0.5 : 0, dt, 1.4);
      spring(lookY, inside ? my / h - 0.5 : 0, dt, 1.4);

      // where you stand, and what you look at
      const o = aside.v;
      const s = walk.v;
      const back = BACK * (narrow ? 1.2 : 1) * (1 - o) + PLANE * o;
      const from = spot(s - back);
      const here = spot(s);
      const ahead = spot(s + 7);
      let k = slots.findIndex(v => v > s);
      if (k < 0) k = last;
      const before = Math.max(0, k - 1);
      const off =
        beside[before] + (beside[k] - beside[before]) * smooth(slots[before], slots[k], s);
      // a narrow window has only room for the stop itself
      const mid = here[0] + off * (narrow ? 1 : 0.4);
      const aimX = narrow ? mid * 0.85 + ahead[0] * 0.15 : (mid + ahead[0]) / 2;
      const lag = narrow ? 0.1 : 0.35;
      const x = (from[0] * lag + mid * (1 - lag)) * (1 - o) + (here[0] + side.v) * o;
      const y = here[1] + 3.7 * (1 - o) + 1.35 * o + (calm ? 0 : 0.03 * Math.sin(t / 1700));
      const yaw = Math.atan2(x - aimX, back + 3.5) * 0.8 * (1 - o);
      const pitch = -(0.27 * (1 - o) + 0.03 * o);
      eye
        .makeTranslation(x + lookX.v * 0.9, y - lookY.v * 0.5, here[2] + back)
        .multiply(turn.makeRotationY(yaw + lookX.v * 0.05))
        .multiply(turn.makeRotationX(pitch));
      view
        .makeTranslation(
          (x0 - w / 2) / unit - (narrow ? 0 : 0.42 * half * o),
          -(y0 - h / 2) / unit + (narrow ? 0.46 * HALF * o : 0),
          0
        )
        .multiply(turn.makeScale(scale, scale, scale))
        .multiply(turn.makeTranslation(0, 0, PLANE))
        .multiply(eye.invert());

      panels.forEach((p, i) => {
        spring(p.out, i === open ? 1 : 0, dt, 0.85 * now);
        spring(p.hot, i === hot || lit?.has(i) ? 1 : 0, dt, 0.3);
        p.far = Math.abs(p.s - s) / 6.5;
        const [px, py, pz] = p.at;
        p.foot = see(px, py, pz);
        p.top = p.foot && see(px, py + POST, pz);
        if (!p.top) {
          p.alpha = 0;
          return;
        }
        p.alpha = alpha * smooth(2.4, 4.4, p.foot[2]) * (1 - o * (1 - p.out.v));
        // open, its core floats where the sign was
        p.core = see(px, py + 1.35, pz);
        const reach = 74 + 40 * p.out.v;
        p.box = [
          p.top[0] - reach,
          p.top[1] - 34 - 34 * Math.max(0, 1 - p.far) - 30 * p.out.v,
          p.top[0] + reach,
          p.foot[1] + 12,
        ];
      });
    },

    /* the nearest one there, or -1 */
    pick(x, y) {
      let best = -1;
      panels.forEach((p, i) => {
        const [l, top, r, b] = p.box;
        if (p.alpha < 0.3 || p.hidden || x < l || x > r || y < top || y > b) return;
        if (best < 0 || p.s < panels[best].s) best = i;
      });
      return best;
    },

    /* the signs */
    draw(cx, dpr, alpha) {
      const o = aside.v;
      const text = (words, x, y, weight, px, color, a) => {
        if (a < 0.02) return;
        cx.font = `${weight} ${px * dpr}px ${FONT}`;
        cx.fillStyle = `rgba(${color},${a})`;
        cx.shadowColor = `rgba(2,10,16,${a})`;
        cx.shadowBlur = 9 * dpr;
        cx.fillText(words, x * dpr, y * dpr);
        cx.fillText(words, x * dpr, y * dpr);
        cx.shadowBlur = 0;
      };
      cx.textAlign = 'center';

      const words = [];
      order.forEach(i => {
        const p = panels[i];
        if (p.alpha < 0.02) return;
        const [x, y] = p.top;
        if (x < -20 || x > size[0] + 20) return;
        const near = Math.max(0, 1 - p.far * 1.3) * (1 - p.out.v);
        const hot = p.hot.v;
        const color = hot > 0.5 ? AMBER : CYAN;
        const a = p.alpha * (0.45 + 0.55 * Math.max(near, hot, 1 - p.far / 4));

        // a ring of light on the road
        for (const [r, strong] of [[0.42, 0.9], [0.24, 0.45]]) {
          cx.beginPath();
          for (let k = 0; k <= 28; k++) {
            const b = (k / 28) * Math.PI * 2;
            const q = see(p.at[0] + Math.cos(b) * r, p.at[1] + 0.02, p.at[2] + Math.sin(b) * r);
            if (q) cx.lineTo(q[0] * dpr, q[1] * dpr);
          }
          cx.strokeStyle = `rgba(${color},${strong * a})`;
          cx.lineWidth = (1 + near * 0.8) * dpr;
          cx.stroke();
        }
        // and the post up to its name
        const up = y + 2;
        const g = cx.createLinearGradient(0, up * dpr, 0, p.foot[1] * dpr);
        g.addColorStop(0, `rgba(${color},${0.15 * a * (1 - p.out.v)})`);
        g.addColorStop(1, `rgba(${color},${0.85 * a})`);
        cx.strokeStyle = g;
        cx.lineWidth = 1.2 * dpr;
        cx.beginPath();
        cx.moveTo(x * dpr, up * dpr);
        cx.lineTo(p.foot[0] * dpr, p.foot[1] * dpr);
        cx.stroke();
        cx.fillStyle = `rgba(255,255,255,${a})`;
        cx.beginPath();
        cx.arc(p.foot[0] * dpr, p.foot[1] * dpr, (1.6 + near * 1.6) * dpr, 0, 7);
        cx.fill();

        // a sign behind another one waits until there is room
        const px = 13.5 + 5.5 * near;
        const deep = 24 + 36 * near;
        const wide = Math.max(p.name.length * px * 0.31, near * p.when.length * 3.3) + 8;
        const box = [x - wide, y - deep - px, x + wide, y];
        // and none of them is cut off
        const tx = Math.min(size[0] - wide - 6, Math.max(wide + 6, x));
        box[0] += tx - x;
        box[2] += tx - x;
        p.hidden = words.some(
          b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]
        );
        if (!p.hidden) words.push(box);
        spring((p.word ||= rest(1)), p.hidden ? 0 : 1, 1 / 60, 0.4);
        const wa = a * p.word.v * (1 - p.out.v);
        const name = hot > 0.5 ? AMBER : '255,255,255';
        text(p.name, tx, y - 24 - 24 * Math.min(1, near * 2), 600, px, name, wa);
        text(p.role, tx, y - 28, 400, 13, '205,232,243', wa * Math.max(0, near * 2 - 1));
        text(p.when, tx, y - 9, 400, 12, '150,196,214', wa * Math.max(0, near * 2 - 1));
        text(p.year, tx, y - 8, 400, 12, '150,196,214', wa * Math.max(0, 1 - near * 2));
      });

      // where the road leads
      const away = alpha * (1 - o);
      const sign = (name, s, lane, high, px) => {
        const [x, y, z] = spot(s, lane);
        const q = see(x, y + high, z);
        if (!q) return;
        const a = away * smooth(2.5, 5, q[2]) * (1 - smooth(9, 17, q[2]));
        // only where nothing else is written, and all of it
        const wide = name.length * px * 0.3;
        const [l, r] = [q[0] - wide, q[0] + wide];
        if (l < 6 || r > size[0] - 6) return;
        if (words.some(b => l < b[2] && r > b[0] && q[1] - px < b[3] && q[1] > b[1])) return;
        text(name, q[0], q[1], 500, px, CYAN, 0.8 * a);
      };
      sign('today', TODAY, 0, 0.35, 14);
      if (walk.v > 24) sign('Kashfia goes on', 27, -1, 0.3, 12);
    },
  };
}
