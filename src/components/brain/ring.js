/*
  Where the pictures of the projects are. Every product has a place on a big ring
  seen a little from above, and its parts stand there together; an open one
  leaves the ring and comes to the front. Over the middle of the ring is the hub,
  where the line from the brain ends and a branch to every picture begins. The
  brain engine moves it on and asks it what is under the cursor, ProjectRing.jsx
  draws it.

  Page units (world/page.js) for the panels, CSS px for what goes in and for `box`.
*/
import { HALF, PLANE } from '../world/page';
import { rest, spring } from './spring';

const RADIUS = 9;
const RISE = 0.44; // how much of the depth is seen as height
const WIDE = 1.6;
const TALL = 540 / 1171;
const HUB = 7; // height over the ring's middle
const CYAN = '110,226,255';

/* the parts of a product, relative to the first one: x, z, turn */
const SPREAD = {
  1: [[0, 0, 0]],
  2: [[-0.62, 0.2, 0.08], [0.72, -0.25, -0.1]],
  3: [[0, 0.55, 0], [-1.12, 0, 0.16], [1.12, -0.2, -0.16]],
};

export function createRing(leaves, calm) {
  const slots = [];
  const panels = leaves.map((leaf, i) => {
    if (slots.at(-1)?.name !== leaf.group) slots.push({ name: leaf.group, items: [] });
    const slot = slots.at(-1);
    slot.items.push(i);
    const tall = leaf.project.type === 'mobile';
    return {
      slot: slots.length - 1,
      place: slot.items.length - 1,
      aspect: tall ? TALL : WIDE,
      tall,
      out: rest(), // 1: open, in front
      hot: rest(),
      x: 0, y: 0, z: 0, w: 1, h: 1, yaw: 0,
      light: 1, // how much of it the distance leaves
      alpha: 0,
      far: 0, // places from the front
      box: [0, 0, 0, 0],
    };
  });
  const N = slots.length;
  const turn = rest();
  const aside = rest(); // 1: something is open, the ring steps back
  let goal = 0; // in places; keeps counting round and round
  let unit = 100; // css px in a page unit
  let fit = 1;
  let small = false;
  let home = [0, 0]; // the brain, css px
  let clock = 0;

  // the short way round from where it is
  const near = slot => goal + ((((slot - goal) % N) + N + N / 2) % N) - N / 2;

  return {
    tracker: 'ring',
    solid: true, // nothing shows through the pictures
    taken: (w, h) => [[w * 0.06, w * 0.94, h * 0.17, h * 0.8]],
    next: (i, way) => i + way,
    slots,
    panels,
    turn,
    aside,
    alpha: 0,
    hub: [0, 0, 0],
    root: null, // the hub in css px
    /* how much of the nerves shows: on a phone an open picture is where the hub is */
    get nerves() {
      return small ? Math.max(0, 1 - aside.v * 2) : 1;
    },
    get front() {
      return ((Math.round(turn.v) % N) + N) % N;
    },
    get goal() {
      return ((Math.round(goal) % N) + N) % N;
    },
    /* where the robot stands: at the edge of the picture, below where it is narrow */
    guide(leaf, { w, h, open }) {
      const items = open >= 0 ? [leaf] : slots[panels[leaf].slot].items;
      const boxes = items.map(i => panels[i].box);
      const l = Math.min(...boxes.map(b => b[0]));
      const r = Math.max(...boxes.map(b => b[2]));
      const b = Math.max(...boxes.map(b => b[3]));
      const look = [(l + r) / 2, (boxes[0][1] + b) / 2];
      if (small)
        return open >= 0
          ? { x: 34, y: b + 6, unit: 40, dir: 1, look }
          : { x: Math.max(40, Math.min(w - 40, (l + r) / 2)), y: Math.min(h - 72, b + 200), unit: 46, dir: 1, look };
      const under = open >= 0 && h - b > 170;
      return {
        x: Math.max(60, under ? l + 70 : l - 34),
        y: under ? h - 44 : b - (open >= 0 ? 10 : 24),
        unit: 78,
        dir: 1,
        look,
        there: Math.abs(turn.v - goal) < 0.12,
      };
    },
    show(leaf) {
      goal = Math.round(near(panels[leaf].slot));
    },
    step(way) {
      goal = Math.round(goal) + way;
    },
    drag(px) {
      goal -= px / (unit * 5 * fit);
    },
    drop() {
      goal = Math.round(goal + Math.max(-1, Math.min(1, turn.s * 0.25)));
    },

    update({ dt, t, w, h, x0, y0, scale, alpha, open, hot, lit, home: brain }) {
      this.alpha = alpha;
      home = brain;
      clock = t;
      unit = h / 2 / HALF;
      const half = w / 2 / unit;
      const narrow = (small = w < 900);
      fit = Math.min(1, half / 2.7);

      if (open >= 0) goal = Math.round(near(panels[open].slot));
      const now = calm ? 0.01 : 1;
      spring(turn, goal, dt, 0.95 * now);
      spring(aside, open >= 0 ? 1 : 0, dt, 0.8 * now);

      const k = fit * scale;
      const dx = (x0 - w / 2) / unit;
      const dy = -(y0 - h / 2) / unit;
      this.hub = [dx, HUB * k + dy, -RADIUS * k];
      const seen = (PLANE / (PLANE + RADIUS * k)) * unit;
      this.root = [w / 2 + this.hub[0] * seen, h / 2 - this.hub[1] * seen];
      panels.forEach((p, i) => {
        spring(p.out, i === open ? 1 : 0, dt, 0.85 * now);
        spring(p.hot, i === hot || lit?.has(i) ? 1 : 0, dt, 0.3);
        const d = ((((p.slot - turn.v) % N) + N + N / 2) % N) - N / 2;
        p.far = Math.abs(d);
        const front = Math.max(0, 1 - p.far);
        const count = slots[p.slot].items.length;
        const [ox, oz, turned] = SPREAD[count][p.place];
        const wide = 0.3 + 0.7 * front;
        const a = (d / N) * Math.PI * 2;
        const depth = (Math.cos(a) - 1) * RADIUS;
        const high = p.tall ? 2.55 : count > 1 ? 1.8 : 2.2;

        // on the ring
        let x = (Math.sin(a) * RADIUS + Math.cos(a) * ox * wide) * k;
        let y = (-depth * RISE - 0.3 + 0.03 * Math.sin(t / 1400 + p.slot * 2)) * k;
        let z = (depth + oz - Math.sin(a) * ox * wide + 0.25 * p.hot.v) * k;
        let yaw = Math.sin(a) * 0.6 + turned * front;
        let tall = high * k;

        // open: beside the words, or over them where the window is narrow
        const o = p.out.v;
        if (o > 0.0005) {
          const most = narrow ? 1.75 * half : 0.82 * half;
          const best = narrow ? (p.tall ? 2.35 : 2.3) : p.tall ? 5.1 : 3.9;
          const big = Math.min(best, most / p.aspect);
          x += ((narrow ? 0 : -0.4 * half) - x) * o;
          y += ((narrow ? 0.45 * HALF : 0.2) + 0.04 * Math.sin(t / 1500) - y) * o;
          z += (0 - z) * o + Math.sin(Math.PI * Math.min(1, o)) * 0.5;
          yaw += ((narrow ? 0 : 0.16) + 0.05 * Math.sin(t / 2300) - yaw) * o;
          tall += (big - tall) * o;
        }

        p.x = x + dx;
        p.y = y + dy;
        p.z = z;
        p.yaw = yaw;
        p.h = tall;
        p.w = tall * p.aspect;
        p.light = (1 - o) * (0.3 + 0.7 * Math.max(0, 1 + depth / 13)) + o;
        const back = 1 - Math.min(1, aside.v * 1.25) * (1 - o);
        p.alpha = alpha * back * Math.max(0, Math.min(1, (N / 2 - p.far) * 3 + 0.4));

        const near = PLANE / Math.max(0.5, PLANE - p.z);
        const cx = w / 2 + p.x * near * unit;
        const cy = h / 2 - p.y * near * unit;
        const hw = (p.w / 2) * near * unit * Math.cos(yaw);
        const hh = (p.h / 2) * near * unit;
        p.box = [cx - hw, cy - hh, cx + hw, cy + hh];
      });
    },

    /* the one in front of the others there, or -1 */
    pick(x, y) {
      let best = -1;
      panels.forEach((p, i) => {
        const [l, top, r, b] = p.box;
        if (p.alpha < 0.3 || p.far > 2.4 || x < l || x > r || y < top || y > b) return;
        if (best < 0 || p.z > panels[best].z) best = i;
      });
      return best;
    },

    /* the line from the brain to the hub, and the names under the products */
    draw(cx, dpr, alpha) {
      const [x, y] = this.root;
      const line = alpha * this.nerves;
      cx.save();
      cx.scale(dpr, dpr);
      cx.globalAlpha = line * 0.5;
      cx.strokeStyle = `rgb(${CYAN})`;
      cx.lineWidth = 1;
      cx.beginPath();
      cx.moveTo(x, y);
      cx.quadraticCurveTo((x + home[0]) / 2, y, ...home);
      cx.stroke();
      const R = (small ? 20 : 30) * (calm ? 1 : 1 + 0.08 * Math.sin(clock / 620));
      const glow = cx.createRadialGradient(x, y, 0, x, y, R);
      glow.addColorStop(0, `rgba(${CYAN},0.75)`);
      glow.addColorStop(0.35, `rgba(${CYAN},0.2)`);
      glow.addColorStop(1, `rgba(${CYAN},0)`);
      cx.globalAlpha = line;
      cx.fillStyle = glow;
      cx.fillRect(x - R, y - R, R * 2, R * 2);
      cx.fillStyle = '#eafcff';
      cx.beginPath();
      cx.arc(x, y, small ? 2.5 : 3.5, 0, 7);
      cx.fill();
      cx.restore();
      const away = alpha * (1 - aside.v);
      if (away < 0.03) return;
      cx.textAlign = 'center';
      slots.forEach(({ name, items }) => {
        const parts = items.map(i => panels[i]);
        const { far } = parts[0];
        const a = away * Math.max(0, 1 - far * (small ? 1.6 : 0.75));
        if (a < 0.03) return;
        const x = ((parts[0].box[0] + parts[0].box[2]) / 2) * dpr;
        const y = Math.max(...parts.map(p => p.box[3])) * dpr;
        cx.font = `600 ${(19 - 5 * Math.min(1, far)) * dpr}px Poppins, sans-serif`;
        cx.fillStyle = `rgba(255,255,255,${a})`;
        cx.fillText(name, x, y + 34 * dpr);
        const kinds = items.map(i => leaves[i].short).filter(Boolean);
        if (!kinds.length || far > 0.5) return;
        cx.font = `400 ${13 * dpr}px Poppins, sans-serif`;
        cx.fillStyle = `rgba(180,225,240,${0.85 * a * (1 - far * 2)})`;
        cx.fillText(kinds.join('  ·  '), x, y + 56 * dpr);
      });
    },
  };
}
