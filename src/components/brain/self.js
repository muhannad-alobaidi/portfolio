/*
  Who he is, as one line: it writes his name, and flows on into whatever he does off
  hours as you go through it. The names of those stand in a row below. It has the
  whole room, until the words are asked for (`told`) and it makes way. The brain
  engine moves this on, asks what is under the cursor and lets it write the names;
  OneLine.jsx draws the line, figures.js knows what it draws.

  Same contract as ring.js. CSS px for what goes in and for `box`.
*/
import * as THREE from 'three';
import { HALF } from '../world/page';
import { YAW } from './figures';
import { rest, spring } from './spring';

const FONT = 'Poppins, sans-serif';
const CYAN = '75,232,255';
const AMBER = '255,195,107';
const smooth = THREE.MathUtils.smoothstep;
const nice = s => s[0] + s.slice(1).toLowerCase();

export function createSelf(leaves, calm) {
  const panels = leaves.map(({ label }) => ({
    label,
    name: nice(label),
    out: rest(), // 1: open
    hot: rest(),
    alpha: 0,
    box: [0, 0, 0, 0],
  }));
  const yaw = rest();
  const lookX = rest();
  const lookY = rest();
  const pulled = rest();
  const aside = rest(); // 1: beside the words
  const over = rest();
  const cursor = [rest(), rest()];
  const view = new THREE.Matrix4(); // from the drawing to the page
  const other = new THREE.Matrix4();
  let pull = 0;
  let small = false;
  let k = 100; // px a unit of the drawing
  let middle = [0, 0];
  let row = 0;
  let home = [0, 0];
  let wide = 0;

  return {
    tracker: 'self',
    quiet: true, // the names are there already
    turns: true, // by hand, whatever it draws
    told: false,
    more: [0, 0], // where the words are asked for
    panels,
    view,
    alpha: 0,
    front: 0,
    draws: 'NAME',
    get unit() {
      return k;
    },
    /* the cursor, in units of the drawing; z: how much it is there */
    cursor: new THREE.Vector3(9, 9, 0),
    /* where the drawing is, for the threads to its relatives */
    get picture() {
      return [middle[0] - 2.4 * k, middle[1] - 1.2 * k, middle[0] + 2.4 * k, middle[1] + 1.2 * k];
    },
    /* the line to the brain starts below the names, or beside them on a phone */
    get root() {
      return small ? [middle[0] * 2 - 30, row - 150 + 45 * aside.v] : [middle[0], row + 18];
    },
    taken(w, h) {
      return [
        [middle[0] - 2.9 * k, middle[0] + 2.9 * k, middle[1] - 2 * k, middle[1] + 2 * k],
        [middle[0] - wide / 2, middle[0] + wide / 2, row - 20, row + 8],
        w < 900 ? [0, w, h * 0.68, h] : [middle[0] + wide / 2, w, row - 30, row + 20],
      ];
    },

    show() {},
    /* the robot stands back from what is drawn, low beside it */
    guide(leaf, { h }) {
      if (small) return { x: 40, y: h - 72, unit: 50, dir: 1, look: middle };
      const x = middle[0] - 2.75 * k;
      return { x: Math.max(70, x), y: middle[1] + 1.75 * k, unit: 84, dir: 1, look: middle };
    },
    next: (i, way) => (i + way + panels.length) % panels.length,
    drag(px) {
      pull = Math.max(-0.9, Math.min(0.9, pull + px * 0.004));
    },
    drop() {
      pull = 0;
    },

    update({ dt, t, w, h, x0, y0, scale, alpha, open, hot, lit, mx, my, home: brain }) {
      this.alpha = alpha;
      this.draws = open >= 0 ? panels[open].label : 'NAME';
      home = brain;
      const unit = h / 2 / HALF;
      small = w < 900;
      const half = w / 2 / unit;
      const clock = calm ? 0 : t / 1000;
      // in the middle of it all; beside the words, or above them
      spring(aside, this.told ? 1 : 0, dt, calm ? 0.01 : 1.1);
      const place = (x, y, room, tall) => [x, y, Math.min(1.3, room / 3.15, tall / 2.3)];
      const free = small
        ? place(0, HALF * (1 - (74 + h * 0.67) / h), half, (HALF * (h * 0.67 - 74)) / h)
        : place(0, 0.64, half * 0.66, 2.55);
      const beside = small
        ? place(0, HALF * (1 - (64 + h * 0.43) / h), half, (HALF * (h * 0.43 - 64)) / h)
        : place(-half * 0.43, 0.4, half * 0.54, 2.45);
      const [cx, cy, fit] = free.map((v, i) => v + (beside[i] - v) * aside.v);
      k = unit * fit;

      const inside = mx > 0 && mx < w && my > 0 && my < h;
      spring(lookX, inside && !calm ? mx / w - 0.5 + 0.1 * aside.v : 0, dt, 1.5);
      spring(lookY, inside && !calm ? my / h - 0.5 : 0, dt, 1.5);
      spring(pulled, pull, dt, 0.7);
      spring(yaw, YAW[this.draws] || 0, dt, calm ? 0.01 : 1.6);
      view
        .makeTranslation((x0 - w / 2) / unit + cx, -(y0 - h / 2) / unit + cy, 0)
        .multiply(other.makeScale(scale * fit, scale * fit, scale * fit))
        .multiply(other.makeRotationY(yaw.v + lookX.v * 0.55 + 0.13 * Math.sin(clock * 0.4) + pulled.v))
        .multiply(other.makeRotationX(lookY.v * 0.3 + 0.05 * Math.sin(clock * 0.31)));
      const e = view.elements;
      middle = [w / 2 + e[12] * unit, h / 2 - e[13] * unit];

      const at = [(mx - middle[0]) / k, (middle[1] - my) / k];
      const on = inside && !calm && Math.hypot(at[0] / 3.2, at[1] / 2.2) < 1;
      spring(over, on ? 1 : 0, dt, 0.6);
      if (on) cursor.forEach((c, i) => (over.v < 0.05 ? Object.assign(c, { v: at[i], s: 0 }) : spring(c, at[i], dt, 0.35)));
      this.cursor.set(cursor[0].v, cursor[1].v, over.v);

      // the names in a row
      row = small ? h * (0.7 - 0.23 * aside.v) - 22 * aside.v : middle[1] + 2.42 * k;
      const px = small ? 12 : 14;
      const gap = small ? Math.min(18, w * 0.045) : 26;
      const widths = panels.map(p => (p.long || p.name.length * 0.58) * px);
      wide = widths.reduce((a, b) => a + b, 0) + gap * (panels.length - 1);
      let x = middle[0] - wide / 2;
      panels.forEach((p, i) => {
        spring(p.out, i === open ? 1 : 0, dt, calm ? 0.01 : 0.7);
        spring(p.hot, i === hot || lit?.has(i) ? 1 : 0, dt, 0.3);
        p.alpha = alpha;
        p.box = [x - gap / 2, row - (small ? 28 : 24), x + widths[i] + gap / 2, row + (small ? 16 : 14)];
        x += widths[i] + gap;
      });
      this.more = small ? [middle[0], row + 44] : [middle[0] + wide / 2 + 76, row - 5];
    },

    pick(x, y) {
      return panels.findIndex(
        ({ alpha, box: [l, top, r, b] }) => alpha > 0.5 && x >= l && x < r && y > top && y < b
      );
    },

    draw(cx, dpr, alpha) {
      const a = smooth(alpha, 0.6, 1);
      if (a < 0.02) return;
      cx.save();
      cx.scale(dpr, dpr);
      cx.textAlign = 'center';
      const [x, y] = this.root;
      const g = cx.createLinearGradient(0, y, 0, y + (small ? 150 : 200));
      g.addColorStop(0, `rgba(${CYAN},0)`);
      g.addColorStop(0.15, `rgba(${CYAN},${0.55 * a})`);
      g.addColorStop(1, `rgba(${CYAN},${(small ? 0 : 0.25) * a})`);
      cx.strokeStyle = g;
      cx.lineWidth = 1;
      cx.beginPath();
      cx.moveTo(x, y);
      cx.quadraticCurveTo((x + home[0]) / 2, y, ...home);
      cx.stroke();
      cx.font = `400 ${small ? 12 : 14}px ${FONT}`;
      panels.forEach(p => {
        const { box: [l, , r], name, hot, out } = p;
        // in ems, once the font is there
        p.long = cx.measureText(name).width / (small ? 12 : 14);
        const on = Math.max(out.v, hot.v);
        const mid = (l + r) / 2;
        cx.fillStyle = hot.v > 0.5 && out.v < 0.5 ? `rgba(${AMBER},${a})` : `rgba(214,236,244,${a * (0.62 + 0.38 * on)})`;
        cx.fillText(name, mid, row);
        if (out.v < 0.02) return;
        cx.fillStyle = `rgba(${CYAN},${a * out.v})`;
        const half = 9 * out.v;
        cx.fillRect(mid - half, row + 8, half * 2, 1.5);
      });
      cx.restore();
    },
  };
}
