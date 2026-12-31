/*
  The ways to reach him, as three things that float side by side: a badge, a letter
  and a phone. One wakes up under the cursor, and comes to the front when it is
  picked. The brain engine moves this on, asks what is under the cursor and lets it
  write the names; ContactThings.jsx builds and moves the things themselves.

  Same contract as ring.js: page units (world/page.js) for the panels, CSS px for
  what goes in and for `box`.
*/
import { HALF, PLANE } from '../world/page';
import { rest, spring } from './spring';

const NAMES = { LINKEDIN: 'LinkedIn', EMAIL: 'Email', PHONE: 'Phone' };
/* half as wide and as high as each of them is */
const SIZE = { LINKEDIN: [0.8, 0.8], EMAIL: [1.05, 0.72], PHONE: [0.52, 1.03] };

const smoothly = v => Math.max(0, v * 2 - 1);

export function createContact(leaves, calm) {
  const panels = leaves.map(({ label }, i) => ({
    label,
    name: NAMES[label],
    out: rest(), // 1: picked, in front
    hot: rest(),
    side: rest(i - (leaves.length - 1) / 2), // its place in the row, in steps
    mirror: 1, // how much of it the floor shows
    act: rest(), // how much it is doing what it does
    x: 0, y: 0, z: 0, size: 1, yaw: 0, pitch: 0,
    alpha: 0,
    light: 1,
    box: [0, 0, 0, 0],
  }));
  const N = panels.length;
  const aside = rest(); // 1: one of them is picked
  const pulled = rest();
  const lookX = rest();
  const lookY = rest();
  let pull = 0;
  let small = false;
  let row = 0;
  let wide = 0;
  let home = [0, 0];

  return {
    tracker: 'contact',
    quiet: true, // the names are there already
    turns: true, // by hand, also the one that is picked
    panels,
    alpha: 0,
    front: 0,
    more: [0, 0], // where the address goes
    get root() {
      return small ? [wide - 44, row - 128] : [wide / 2, row + 34];
    },
    taken: (w, h) => (w < 900 ? [[w / 2 - 95, w / 2 + 95, 0, h]] : [[w * 0.15, w * 0.85, h * 0.1, row + 26]]),
    show() {},
    /* the robot stands on the floor beside it */
    guide(leaf, { h, open }) {
      const [l, t, r, b] = panels[leaf].box;
      return {
        x: Math.max(36, l - (small ? 16 : 26)),
        y: small ? Math.min(h - 80, b) : open >= 0 ? row - 10 : row - 26,
        unit: small ? 48 : 78,
        dir: 1,
        look: [(l + r) / 2, (t + b) / 2],
      };
    },
    next: (i, way) => (i + way + N) % N,
    drag(px) {
      pull = Math.max(-1.2, Math.min(1.2, pull + px * 0.006));
    },
    drop() {
      pull = 0;
    },

    update({ dt, t, w, h, x0, y0, scale, alpha, open, hot, lit, mx, my, home: brain }) {
      this.alpha = alpha;
      home = brain;
      const unit = h / 2 / HALF;
      const half = w / 2 / unit;
      wide = w;
      small = w < 900;
      const now = calm ? 0.01 : 1;
      const clock = calm ? 0 : t / 1000;
      const inside = !calm && mx > 0 && mx < w && my > 0 && my < h;
      spring(lookX, inside ? mx / w - 0.5 : 0, dt, 1.4);
      spring(lookY, inside ? my / h - 0.5 : 0, dt, 1.4);
      spring(pulled, pull, dt, 0.7);
      spring(aside, open >= 0 ? 1 : 0, dt, 0.9 * now);

      const fit = small ? Math.min(0.62, half / 2.1) : Math.min(1, half / 5.6);
      const gap = small ? 1.72 : 3.1 * fit;
      row = small ? h * 0.76 : h / 2 + 1.74 * unit * Math.max(0.85, fit);
      this.more = [w / 2, row];

      panels.forEach((p, i) => {
        spring(p.out, i === open ? 1 : 0, dt, 0.95 * now);
        spring(p.hot, i === hot || lit?.has(i) ? 1 : 0, dt, 0.35);
        // under a finger there is no hovering: they wake by being picked
        spring(p.act, i === open || i === hot || lit?.has(i) ? 1 : 0, dt, 1.1 * now);
        const o = p.out.v;
        const away = aside.v * (1 - o);
        const d = i - (N - 1) / 2;
        const float = 0.07 * Math.sin(clock * 0.9 + i * 2.1);

        // side by side, or one below the other. With one in the middle, the row
        // moves along, and those further off close up
        const k = i - open;
        spring(p.side, open < 0 ? d : Math.sign(k) * (1 + 0.6 * Math.max(0, Math.abs(k) - 1)), dt, 0.95 * now);
        const x = small ? 0 : p.side.v * gap;
        let y = small ? 0.36 - d * gap : 0.5;
        let size = fit;
        // picked: larger, in front
        const front = small ? Math.min(0.95, half / 1.5) : 1.26 * fit;
        y += ((small ? 0.55 : 0.62) - y) * o;
        size += (front - size) * o - 0.28 * fit * away;
        p.x = x * scale + (x0 - w / 2) / unit;
        p.y = (y + float) * scale - (y0 - h / 2) / unit;
        p.z = (0.5 * Math.sin(Math.PI * Math.min(1, o)) - 1.1 * away + 0.15 * p.hot.v) * scale;
        p.size = size * scale;
        p.yaw =
          (small ? 0 : -p.side.v * 0.2) + lookX.v * 0.75 + 0.1 * Math.sin(clock * 0.5 + i * 1.7) + pulled.v * (open < 0 ? 1 : o);
        p.pitch = lookY.v * 0.35 + 0.04 * Math.sin(clock * 0.43 + i);
        // below each other, one would show on top of the next
        p.mirror = small ? smoothly(o) : 1;
        p.light = 1 - 0.62 * away;
        p.alpha = alpha * (small ? Math.max(0, 1 - away * 1.6) : 1 - 0.35 * away);

        const near = PLANE / Math.max(0.5, PLANE - p.z);
        const cx = w / 2 + p.x * near * unit;
        const cy = h / 2 - p.y * near * unit;
        const [hw, hh] = SIZE[p.label].map(v => v * p.size * near * unit + 16);
        p.box = [cx - hw, cy - hh, cx + hw, cy + hh];
      });
    },

    pick(x, y) {
      let best = -1;
      panels.forEach(({ alpha, box: [l, top, r, b], out }, i) => {
        if (alpha < 0.4 || x < l || x > r || y < top || y > b) return;
        if (best < 0 || out.v > panels[best].out.v) best = i;
      });
      return best;
    },

    draw(cx, dpr, alpha) {
      if (alpha < 0.02) return;
      cx.save();
      cx.scale(dpr, dpr);
      const [x, y] = this.root;
      const g = cx.createLinearGradient(0, y, 0, y + 200);
      g.addColorStop(0, 'rgba(75,232,255,0)');
      g.addColorStop(0.15, `rgba(75,232,255,${0.5 * alpha})`);
      g.addColorStop(1, `rgba(75,232,255,${0.2 * alpha})`);
      cx.strokeStyle = g;
      cx.lineWidth = 1;
      cx.beginPath();
      cx.moveTo(x, y);
      cx.quadraticCurveTo((x + home[0]) / 2, y, ...home);
      cx.stroke();
      // their names, until one is picked
      cx.textAlign = 'center';
      cx.font = `400 ${small ? 13 : 15}px Poppins, sans-serif`;
      panels.forEach(({ name, box: [l, , r, b], hot }) => {
        cx.fillStyle = `rgba(214,236,244,${alpha * (1 - aside.v) * (0.66 + 0.34 * hot.v)})`;
        cx.fillText(name, (l + r) / 2, small ? b + 6 : row);
      });
      cx.restore();
    },
  };
}
