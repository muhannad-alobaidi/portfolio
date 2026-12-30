import { band } from '../../utils/sceneTransition';
import { maxDpr, prefersReducedMotion } from '../../utils/device';
import { kin } from './links';
import { createPath } from './path';
import { createRing } from './ring';
import { createStars } from './stars';
import { rest, spring } from './spring';

/*
  Neural-core renderer, ported from the Jarvis HUD and stripped of the live
  Claude/VS Code bridge. Pure canvas-2D: polyhedra shells + gyro rings +
  singularity, firing synapses, orbiting labeled nodes with travelling
  pulses, drag-to-rotate.

  Navigation is ONE continuous camera over a single constellation: every
  category node anchors its own tiny sub-brain (scale SUB_SCALE) at its
  position in the main graph. Clicking a node flies the camera into it —
  the sub-brain simply scales up under the zoom, and the edge back to the
  main core stays visible. Sibling flights arc the camera from node to
  node, dipping out far enough to glimpse the constellation in between.

  Inside, a click opens a leaf: the camera moves up to it and leaves room for the
  words beside it (NodeDetail.jsx). Three nodes have a stage of their own instead of
  a core and dots: the projects are pictures on a ring (ring.js), the jobs stand
  along a road (path.js), the skills are constellations (stars.js).
*/

const PHI = (1 + Math.sqrt(5)) / 2;

function normalize(verts) {
  return verts.map(v => {
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  });
}
function edgesFor(verts, tol = 1.05) {
  let min = Infinity;
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let i = 0; i < verts.length; i++)
    for (let j = i + 1; j < verts.length; j++)
      min = Math.min(min, d(verts[i], verts[j]));
  const edges = [];
  for (let i = 0; i < verts.length; i++)
    for (let j = i + 1; j < verts.length; j++)
      if (d(verts[i], verts[j]) < min * tol) edges.push([i, j]);
  return edges;
}
function icosahedron() {
  const v = [];
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      v.push([0, a, b * PHI], [a, b * PHI, 0], [a * PHI, 0, b]);
  return normalize(v);
}
function dodecahedron() {
  const v = [];
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      for (const c of [-1, 1]) v.push([a, b, c]);
      v.push([0, a / PHI, b * PHI], [a / PHI, b * PHI, 0], [a * PHI, 0, b / PHI]);
    }
  return normalize(v);
}
function octahedron() {
  return [
    [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
  ];
}
function rot3(p, ax, ay, az) {
  let [x, y, z] = p;
  let c = Math.cos(ax),
    s = Math.sin(ax),
    t1;
  t1 = y * c - z * s; z = y * s + z * c; y = t1;
  c = Math.cos(ay); s = Math.sin(ay);
  t1 = x * c + z * s; z = -x * s + z * c; x = t1;
  c = Math.cos(az); s = Math.sin(az);
  t1 = x * c - y * s; y = x * s + y * c; x = t1;
  return [x, y, z];
}

const easeInOutCubic = t =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// igloo-style particle glyphs: sample an icon image into normalized target
// points; particles spring onto them and the cursor blows through the swarm
const iconPointsCache = new Map();
function iconPoints(src) {
  let entry = iconPointsCache.get(src);
  if (!entry) {
    entry = { points: null };
    iconPointsCache.set(src, entry);
    const img = new Image();
    img.onload = () => {
      const s = 44;
      const c = document.createElement('canvas');
      c.width = c.height = s;
      const g = c.getContext('2d');
      const r = Math.min(s / img.width, s / img.height);
      g.drawImage(
        img,
        (s - img.width * r) / 2,
        (s - img.height * r) / 2,
        img.width * r,
        img.height * r
      );
      const data = g.getImageData(0, 0, s, s).data;
      // glyphs come either alpha-keyed or dark-on-light
      let hasAlpha = false;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] < 250) {
          hasAlpha = true;
          break;
        }
      }
      const pts = [];
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const i4 = (y * s + x) * 4;
          const lum = (data[i4] + data[i4 + 1] + data[i4 + 2]) / 3;
          const solid = hasAlpha ? data[i4 + 3] > 140 : lum < 150;
          if (solid) pts.push([x / s - 0.5, y / s - 0.5]);
        }
      }
      entry.points = pts;
    };
    img.src = src;
  }
  return entry;
}

// neon-tinted logo sprites, cached per image url across engine instances
const logoCache = new Map();
function neonSprite(src, color) {
  const key = src + (color || '');
  let entry = logoCache.get(key);
  if (!entry) {
    entry = { tinted: null };
    logoCache.set(key, entry);
    const img = new Image();
    img.onload = () => {
      const s = 96;
      const c = document.createElement('canvas');
      c.width = c.height = s;
      const g = c.getContext('2d');
      const r = Math.min((s * 0.92) / img.width, (s * 0.92) / img.height);
      const w = img.width * r;
      const h = img.height * r;
      g.drawImage(img, (s - w) / 2, (s - h) / 2, w, h);
      // keep only the logo's silhouette, refilled in neon
      if (color) {
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = color;
        g.fillRect(0, 0, s, s);
      }
      entry.tinted = c;
    };
    img.src = src;
  }
  return entry;
}

export function createBrain(canvas, opts = {}) {
  const cx = canvas.getContext('2d');
  const CYAN = opts.color || '75,232,255';
  const AMBER = opts.accent || '255,195,107';
  const onHover = opts.onHover || (() => {});
  const onFocusChange = opts.onFocusChange || (() => {});
  // each frame while a node is open: where the way back is on its line, in css px,
  // and which way the brain lies from there
  const onBackMove = opts.onBackMove || (() => {});
  // which leaf of the focused node is open, or -1
  const onOpen = opts.onOpen || (() => {});
  // another one has come to the front of a stage
  const onPass = opts.onPass || (() => {});
  // a part of the open leaf was picked: one of the stars
  const onPart = opts.onPart || (() => {});
  // fired whenever the brain leaves / returns to the main view (covers the
  // flight transitions too) so the host can lock page scroll while engaged
  const onEngagedChange = opts.onEngagedChange || (() => {});
  let lastEngaged = false;
  // when provided, glyph nodes (particleIcon) are rendered by an external
  // GPU particle overlay; the engine just streams anchors into this ref
  const glyphTracker = opts.glyphTracker || null;
  // likewise the brain in the middle (TwinBrain.jsx): where it is and what is
  // awake in it
  const coreTracker = opts.coreTracker || null;
  const stageTrackers = opts.stageTrackers || {}; // by the stage's `tracker`
  const calm = prefersReducedMotion();
  // scroll position, 0..3. You arrive from far away and leave straight through
  const progress = opts.progress || { current: 2 };
  let travel = 1;

  let DPR = maxDpr(2);
  let W = 0, H = 0, CW = 0, CH = 0;
  let disposed = false;
  let running = false;
  let rafId = 0;

  // ---------- graph ----------
  let root = { label: 'CORE', children: [] };
  let mainNodes = [];
  let subs = []; // per main node: {nodes, stage, clusters} (lazy)

  // ---------- one-camera view state ----------
  const SUB_SCALE = 0.15; // a sub-brain's true size inside its node
  const FOCUS_ZOOM = 1 / SUB_SCALE;
  const DIP_ZOOM = 2.3; // how far the sibling flight pulls back out
  // mode: 'main' | 'flyIn' | 'focus' | 'flyOut' | 'flySide'
  let mode = 'main';
  let focusIdx = -1;
  let sideFrom = -1;
  let anim = 0; // 0..1 within a flight
  let animDur = 1200;
  let camC = [0, 0]; // camera center, device px in main-graph space
  let camZ = 1;
  let backAt = 0; // where the way back sits on its line

  // ---------- the open leaf ----------
  let openIdx = -1;
  let pending = -1; // to be opened on arrival
  let steppedAt = 0;
  let threads = []; // elements the open leaf is connected to
  const near = rest(); // 0: the whole sub-brain, 1: at one leaf
  const offX = rest(); // of the camera, toward that leaf
  const offY = rest();
  const shiftX = rest(); // of the picture, out of the way of the words
  const shiftY = rest();
  const hint = rest(); // the lines to its relatives while one is pointed at
  let hinted = -1;

  // ---------- activity ----------
  let activity = 0.12;
  let phase = 0, lastT = 0;
  const synapses = [];
  const ripples = [];
  const pulses = [];

  // nodes that belong to the current answer: { main: Set, leaf: Map(i -> Set) }
  let lit = { main: new Set(), leaf: new Map() };

  // ---------- interaction ----------
  let mouseX = -1e4, mouseY = -1e4;
  let hoverPart = null;
  let hoverN = null, hoverCore = false, hoverSide = 0;
  let dragging = false, dragMoved = 0, lastMX = 0, lastMY = 0;
  let uRX = 0, uRY = 0, vRX = 0, vRY = 0;

  const SHELLS = [
    { verts: dodecahedron(), R: 102, sx: 0.0001, sy: 0.00017, sz: 0.00006, alpha: 0.5, width: 1.0, dots: false },
    { verts: icosahedron(), R: 70, sx: -0.00022, sy: 0.0003, sz: -0.00012, alpha: 0.85, width: 1.3, dots: true },
    { verts: octahedron(), R: 37, sx: 0.00055, sy: -0.0004, sz: 0.00033, alpha: 1.0, width: 1.6, dots: true },
  ];
  for (const s of SHELLS) s.edges = edgesFor(s.verts);

  const RINGS = [
    { R: 86, tiltX: 0.45, tiltY: 0, speed: 0.00045 },
    { R: 118, tiltX: 1.25, tiltY: 0.6, speed: -0.00028 },
    { R: 131, tiltX: 1.95, tiltY: 1.2, speed: 0.00018 },
  ];
  const RING_SEG = 64;

  const ORBITS = [
    { R: 158, tiltX: 0.9, tiltY: 0.3, speed: 0.0003 },
    { R: 178, tiltX: 2.05, tiltY: 1.05, speed: -0.00022 },
    { R: 198, tiltX: 1.45, tiltY: 0.7, speed: 0.00017 },
    { R: 216, tiltX: 2.6, tiltY: 1.6, speed: -0.00026 },
  ];

  function resize() {
    DPR = maxDpr(2);
    // clientWidth/Height, NOT getBoundingClientRect: the scene layer carries a
    // CSS scale during transitions, which the rect includes and the layout box
    // does not. Measuring the rect sized the backing store to whatever mid-
    // transition scale happened to be applied, permanently offsetting every
    // node's hit area from where it was drawn.
    W = canvas.width = Math.max(1, Math.round(canvas.clientWidth * DPR));
    H = canvas.height = Math.max(1, Math.round(canvas.clientHeight * DPR));
    CW = W / 2;
    CH = H / 2;
    if (mode === 'focus') emitFocus(); // button positions follow the layout
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  // ---------- geometry ----------
  // a node's anchor in main-graph space (device px around the main core)
  function nodeAnchor(i, n, t) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / n + Math.sin(t / 1700 + i * 3) * 0.04;
    const R = Math.min(W, H) * 0.36;
    return [Math.cos(a) * R * 1.18, Math.sin(a) * R * 0.82];
  }
  const screenOf = p => [
    CW + shiftX.v * W + (p[0] - camC[0]) * camZ,
    CH + shiftY.v * H + (p[1] - camC[1]) * camZ,
  ];

  // frame = {x, y, s}: where a graph's core sits on screen and its scale
  const mainFrame = () => {
    const [x, y] = screenOf([0, 0]);
    return { x, y, s: camZ };
  };
  const subFrame = (i, t) => {
    const [x, y] = screenOf(nodeAnchor(i, mainNodes.length, t));
    return { x, y, s: camZ * SUB_SCALE };
  };

  const CAM = 4;
  function project(p, R, f) {
    const persp = CAM / (CAM - p[2]);
    return [f.x + p[0] * R * DPR * f.s * persp, f.y + p[1] * R * DPR * f.s * persp, p[2], persp];
  }
  // ring position of node i within a graph drawn at frame f
  function ringPos(i, n, t, f) {
    const [dx, dy] = nodeAnchor(i, n, t);
    return [f.x + dx * f.s, f.y + dy * f.s];
  }

  // ---------- activity helpers ----------
  function excite(amount) {
    activity = Math.min(1, activity + amount);
    for (let i = 0; i < 2 + amount * 8; i++) fireSynapse();
  }
  function fireSynapse() {
    const sh = Math.random() < 0.55 ? 1 : Math.random() < 0.5 ? 0 : 2;
    synapses.push({ sh, e: Math.floor(Math.random() * SHELLS[sh].edges.length), life: 1 });
  }
  function spawnPulse(n, count) {
    if (!count) return;
    pulses.push({
      n: n !== undefined ? n : Math.floor(Math.random() * count),
      t: 0,
      out: Math.random() < 0.5,
      speed: 0.006 + Math.random() * 0.008,
    });
  }
  function wakeSurge() {
    activity = Math.max(activity, 0.9);
    for (let i = 0; i < 16; i++) fireSynapse();
    const f = activeFrame();
    for (let i = 0; i < 3; i++)
      ripples.push({
        x: f.x, y: f.y,
        r: (12 + i * 34) * DPR, max: (260 + i * 70) * DPR,
        a: 0.9 - i * 0.22,
      });
  }

  // ---------- sub-graph assets ----------
  function buildSub(node) {
    const children = node.children || [];
    return {
      nodes: children,
      stage: node.ring
        ? createRing(children, calm)
        : node.path
          ? createPath(children, calm)
          : node.stars
            ? createStars(children, calm)
            : null,
      close: children.map(() => rest()), // 1: this one is open
      logos: children.map(() => null), // what circles it then
      clusters: children.map(n =>
        n.particleIcon ? { entry: iconPoints(n.particleIcon), particles: null } : null
      ),
    };
  }
  const logosOf = (sub, i) => {
    sub.logos[i] ||= (sub.nodes[i].logos || []).map((src, k, all) => ({
      sprite: neonSprite(src),
      plane: ORBITS[k % 2 ? 1 : 0],
      a0: (k * Math.PI * 2) / all.length,
      rMul: 1.15,
      speedMul: 0.55,
      size: 34,
      seed: k * 2,
    }));
    return sub.logos[i];
  };
  const subOf = i => {
    if (!subs[i]) subs[i] = buildSub(mainNodes[i]);
    return subs[i];
  };

  // ---------- navigation ----------
  function activeFrame() {
    return mode === 'focus' && focusIdx >= 0
      ? subFrame(focusIdx, performance.now())
      : mainFrame();
  }
  /* The line from an open node back to the brain, u = 0..1 along it, in css px */
  function onLine(u, t) {
    const f = mainFrame();
    const a = 1 - u;
    // a stage with a root has the line begin there, and draws it
    const root = subOf(focusIdx).stage?.root;
    if (root) {
      const [hx, hy] = [f.x / DPR, f.y / DPR];
      return [
        a * a * root[0] + a * u * (root[0] + hx) + u * u * hx,
        a * a * root[1] + 2 * a * u * root[1] + u * u * hy,
      ];
    }
    const [x, y] = ringPos(focusIdx, mainNodes.length, t, f);
    const mid = [(x + f.x) / 2, (y + f.y) / 2 + 30 * DPR * f.s];
    return [
      (a * a * x + 2 * a * u * mid[0] + u * u * f.x) / DPR,
      (a * a * y + 2 * a * u * mid[1] + u * u * f.y) / DPR,
    ];
  }
  /* Where on that line the way back has room: clear of the nodes, their labels,
     the bar at the bottom and the robot with its bubble, just outside the ring if it can */
  function roomOnLine(t) {
    const w = W / DPR;
    const h = H / DPR;
    const f = subFrame(focusIdx, t);
    const { nodes, stage } = subOf(focusIdx);
    const taken = [[w / 2 - 190, w / 2 + 190, h - 70, h]]; // the way to the next ones
    if (stage) taken.push(...stage.taken(w, h));
    taken.push(w > 900 ? [0, 312, h - 200, h] : [0, w, h - 98, h]);
    if (!stage) taken.push([f.x / DPR - 62, f.x / DPR + 62, f.y / DPR - 62, f.y / DPR + 62]);
    (stage ? [] : nodes).forEach((node, i) => {
      const [x, y] = ringPos(i, nodes.length, t, f).map(v => v / DPR);
      const icon = node.particleIcon ? 62 : 12;
      const half = Math.max(icon, node.label.length * 4.2);
      taken.push([x - half, x + half, y - icon - 24, y + icon]);
    });
    const ideal = Math.min(w, h) * 0.36 + 90;
    let best = 0;
    let most = -Infinity;
    for (let u = 0.005; u < 1; u += 0.005) {
      const [x, y] = onLine(u, t);
      if (x < 30 || x > w - (w > 900 ? 126 : 30) || y < (w > 900 ? 52 : 92) || y > h - 30) break;
      const room = Math.min(
        ...taken.map(([l, r, top, bottom]) =>
          Math.hypot(
            Math.max(l - x - 22, 0, x - 22 - r),
            Math.max(top - y - 22, 0, y - 22 - bottom)
          )
        )
      );
      const away = Math.hypot(x - w / 2, y - h / 2);
      const score =
        Math.min(room, 40) * 6 - Math.abs(away - ideal) - (room < 10 ? 1000 : 0);
      if (score > most) {
        most = score;
        best = u;
      }
    }
    return best;
  }

  function emitFocus() {
    if (mode !== 'focus' || focusIdx < 0) {
      onFocusChange(null);
      return;
    }
    const t = performance.now();
    backAt = roomOnLine(t);
    onFocusChange({
      index: focusIdx,
      label: mainNodes[focusIdx].label,
      back: onLine(backAt, t),
    });
  }

  function open(i) {
    if (mode !== 'focus' || i === openIdx) return;
    const sub = subOf(focusIdx);
    if (i >= 0 && !sub.nodes[i]) return;
    openIdx = i;
    threads = [];
    onHover(null, 0, 0);
    if (i >= 0) {
      sub.stage?.show(i);
      if (!sub.stage) {
        kickCluster(sub.clusters[i], 9);
        if (glyphTracker && sub.clusters[i]) glyphTracker.current.kick = 1;
        for (let k = 0; k < 7; k++)
          pulses.push({ n: i, t: -k * 0.06, out: true, speed: 0.012 + Math.random() * 0.008 });
      }
      excite(0.15);
    }
    onOpen(i);
  }
  /* on or back by one: the open leaf, or what is in front on the stage */
  function stepOn(way) {
    if (mode !== 'focus') return;
    const now = performance.now();
    if (now - steppedAt < 420) return;
    const { nodes, stage } = subOf(focusIdx);
    if (!nodes.length) return;
    steppedAt = now;
    if (openIdx >= 0) {
      const next = stage ? stage.next(openIdx, way) : openIdx + way;
      open((next + nodes.length) % nodes.length);
    } else if (stage?.step) stage.step(way);
    else open(stage?.start ? stage.start(way) : way > 0 ? 0 : nodes.length - 1);
  }
  /* whatever is open closes before the camera leaves */
  function leave() {
    pending = -1;
    if (openIdx < 0) return;
    openIdx = -1;
    threads = [];
    onOpen(-1);
  }
  function arrive() {
    mode = 'focus';
    wakeSurge();
    const wanted = pending;
    pending = -1;
    const { stage } = subOf(focusIdx);
    const first = lit.leaf.get(focusIdx)?.values().next().value;
    if (stage && first !== undefined) stage.show(first);
    emitFocus();
    if (wanted >= 0) open(wanted);
  }

  function flyIn(i) {
    if (mode !== 'main' || !mainNodes[i]) return;
    subOf(i);
    focusIdx = i;
    mode = 'flyIn';
    anim = 0;
    animDur = 1300;
    pulses.length = 0;
    excite(0.35);
    onFocusChange(null);
    onHover(null, 0, 0);
    const [x, y] = ringPos(i, mainNodes.length, performance.now(), mainFrame());
    ripples.push({ x, y, r: 10 * DPR, max: 90 * DPR, a: 0.95 });
  }
  function flyOut() {
    if (mode !== 'focus') return;
    leave();
    mode = 'flyOut';
    anim = 0;
    animDur = 1100;
    pulses.length = 0;
    excite(0.2);
    onFocusChange(null);
    onHover(null, 0, 0);
  }
  function flySide(j) {
    if (mode !== 'focus' || j === focusIdx || !mainNodes[j]) return;
    leave();
    subOf(j);
    sideFrom = focusIdx;
    focusIdx = j;
    mode = 'flySide';
    anim = 0;
    animDur = 1500;
    pulses.length = 0;
    excite(0.3);
    onFocusChange(null);
    onHover(null, 0, 0);
  }

  // ---------- input ----------
  function activeNodes() {
    if (mode === 'main') return { nodes: mainNodes, frame: mainFrame(), sub: null };
    if (mode === 'focus') {
      const s = subOf(focusIdx);
      return { nodes: s.nodes, frame: subFrame(focusIdx, performance.now()), sub: s };
    }
    return { nodes: [], frame: mainFrame(), sub: null };
  }
  /* what is at a point: a node, or the core */
  function pick(x, y, t) {
    if (mode !== 'main' && mode !== 'focus') return { n: null, core: false };
    const { nodes, frame, sub } = activeNodes();
    if (sub?.stage) {
      const i = sub.stage.pick(x / DPR, y / DPR);
      return { n: i < 0 ? null : i, core: false };
    }
    for (let i = 0; i < nodes.length; i++) {
      const [nx, ny] = ringPos(i, nodes.length, t, frame);
      const radius = (sub && sub.clusters[i] ? 54 : 36) + (sub ? 50 * sub.close[i].v : 0);
      if (Math.hypot(x - nx, y - ny) < radius * DPR) return { n: i, core: false };
    }
    const reach = 120 * DPR * Math.min(1.4, frame.s);
    return { n: null, core: Math.hypot(x - frame.x, y - frame.y) < reach };
  }
  const partAt = (x, y) =>
    (mode === 'focus' && openIdx >= 0 && subOf(focusIdx).stage?.part?.(x / DPR, y / DPR, openIdx)) || null;
  function toLocal(e) {
    // rect here IS the transformed box, which is what a pointer coordinate
    // lives in — so derive the scale from it rather than assuming DPR. Reduces
    // to (client - left) * DPR when the layer is untransformed.
    const r = canvas.getBoundingClientRect();
    const sx = r.width ? W / r.width : DPR;
    const sy = r.height ? H / r.height : DPR;
    return [(e.clientX - r.left) * sx, (e.clientY - r.top) * sy];
  }
  function onPointerDown(e) {
    dragging = true;
    dragMoved = 0;
    lastMX = e.clientX;
    lastMY = e.clientY;
    canvas.classList.add('dragging');
    canvas.setPointerCapture(e.pointerId);
    const [mx, my] = toLocal(e);
    mouseX = mx;
    mouseY = my;
  }
  function onPointerMove(e) {
    const [mx, my] = toLocal(e);
    mouseX = mx;
    mouseY = my;
    if (dragging) {
      const dx = e.clientX - lastMX,
        dy = e.clientY - lastMY;
      dragMoved += Math.abs(dx) + Math.abs(dy);
      if (mode === 'focus' && openIdx < 0) subOf(focusIdx).stage?.drag(dx);
      uRY += dx * 0.008;
      uRX += dy * 0.008;
      vRY = dx * 0.0035;
      vRX = dy * 0.0035;
      lastMX = e.clientX;
      lastMY = e.clientY;
    }
  }
  function onPointerUp(e) {
    dragging = false;
    canvas.classList.remove('dragging');
    const [px, py] = toLocal(e);
    // a finger that has left points at nothing any more
    if (e.pointerType === 'touch') mouseX = mouseY = -1e4;
    if (dragMoved >= 6) {
      if (mode === 'focus') subOf(focusIdx).stage?.drop();
      return;
    }
    const part = partAt(px, py);
    if (part) {
      onPart(part.label);
      return;
    }
    const { n: hit, core } = pick(px, py, performance.now());
    if (hit !== null) {
      if (mode === 'main') {
        flyIn(hit);
        return;
      }
      const { nodes, frame, sub } = activeNodes();
      if (!sub.stage) {
        const [x, y] = ringPos(hit, nodes.length, performance.now(), frame);
        ripples.push({ x, y, r: 10 * DPR, max: 70 * DPR, a: 0.9 });
      }
      open(hit);
    } else if (mode === 'focus') {
      // beside everything: one level up, but only the core leads all the way out
      if (openIdx >= 0) open(-1);
      else if (core) flyOut();
    } else if (core && mode === 'main') {
      mainNodes.forEach((_, n) =>
        pulses.push({ n, t: 0, out: true, speed: 0.01 + Math.random() * 0.006 })
      );
      if (coreTracker) coreTracker.current.kick = true;
      excite(0.3);
    }
  }
  function onPointerLeave(e) {
    if (e.pointerType === 'touch') return;
    mouseX = -1e4;
    mouseY = -1e4;
  }
  function onPointerCancel() {
    dragging = false;
    dragMoved = 0;
    vRX = vRY = 0;
    canvas.classList.remove('dragging');
  }
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('pointercancel', onPointerCancel);

  // ---------- drawing ----------
  function drawCore3D(t, f, alpha) {
    if (alpha <= 0.01) return;
    const beat = Math.sin(phase / 420);
    const breath = 1 + (0.035 + 0.11 * activity) * beat;
    cx.lineCap = 'round';
    for (const r of RINGS) {
      const spin = phase * r.speed;
      let prev = null;
      for (let i = 0; i <= RING_SEG; i++) {
        const a = (i / RING_SEG) * Math.PI * 2;
        const p = rot3(
          [Math.cos(a), Math.sin(a), 0],
          r.tiltX + uRX,
          r.tiltY + spin + uRY,
          spin * 0.7
        );
        const [sx2, sy2, z] = project(p, r.R * breath, f);
        const a2 = (0.1 + 0.3 * (z + 1) / 2) * (0.7 + 0.6 * activity) * alpha;
        if (prev) {
          cx.strokeStyle = `rgba(${CYAN},${a2})`;
          cx.lineWidth = (0.7 + 0.7 * (z + 1) / 2) * DPR * Math.min(1, f.s);
          cx.beginPath();
          cx.moveTo(prev[0], prev[1]);
          cx.lineTo(sx2, sy2);
          cx.stroke();
        }
        prev = [sx2, sy2];
      }
    }

    for (const sh of SHELLS) {
      const rx = phase * sh.sx + uRX,
        ry = phase * sh.sy + uRY,
        rz = phase * sh.sz;
      sh.proj = sh.verts.map(v => project(
          rot3(v, rx, ry, rz),
          sh.R * breath,
          f
        ));
      for (const [i, j] of sh.edges) {
        const a = sh.proj[i],
          b = sh.proj[j];
        const depth = ((a[2] + b[2]) / 2 + 1) / 2;
        cx.strokeStyle = `rgba(${CYAN},${sh.alpha * (0.15 + 0.75 * depth) * (0.75 + 0.45 * activity) * alpha})`;
        cx.lineWidth = sh.width * (0.5 + 0.8 * depth) * DPR * Math.min(1, f.s * 2);
        cx.beginPath();
        cx.moveTo(a[0], a[1]);
        cx.lineTo(b[0], b[1]);
        cx.stroke();
      }
      if (sh.dots && f.s > 0.4) {
        for (const p of sh.proj) {
          const depth = (p[2] + 1) / 2;
          cx.fillStyle = `rgba(255,255,255,${(0.25 + 0.7 * depth) * alpha})`;
          cx.shadowColor = `rgba(${CYAN},0.9)`;
          cx.shadowBlur = 8 * DPR * depth;
          cx.beginPath();
          cx.arc(p[0], p[1], (1.1 + 1.5 * depth) * DPR, 0, 7);
          cx.fill();
        }
        cx.shadowBlur = 0;
      }
    }

    // firing synapses on the shells of this core
    for (let i = synapses.length - 1; i >= 0; i--) {
      const s = synapses[i];
      s.life -= 0.045;
      if (s.life <= 0) {
        synapses.splice(i, 1);
        continue;
      }
      const sh = SHELLS[s.sh];
      if (!sh.proj) continue;
      const [i1, i2] = sh.edges[s.e];
      const a = sh.proj[i1],
        b = sh.proj[i2];
      const col = s.life > 0.55 ? '255,255,255' : AMBER;
      cx.strokeStyle = `rgba(${col},${s.life * alpha})`;
      cx.lineWidth = (1.2 + 1.8 * s.life) * DPR * Math.min(1, f.s * 2);
      cx.shadowColor = `rgb(${AMBER})`;
      cx.shadowBlur = 14 * DPR * s.life * Math.min(1, f.s);
      cx.beginPath();
      cx.moveTo(a[0], a[1]);
      cx.lineTo(b[0], b[1]);
      cx.stroke();
      cx.shadowBlur = 0;
    }

    // singularity + glow
    const flick = 0.7 + 0.3 * Math.sin(t / (95 - 70 * activity));
    cx.fillStyle = `rgba(255,255,255,${flick * alpha})`;
    cx.shadowColor = activity > 0.4 ? `rgb(${AMBER})` : `rgb(${CYAN})`;
    cx.shadowBlur = (26 + 26 * activity) * DPR * Math.min(1, f.s);
    cx.beginPath();
    cx.arc(f.x, f.y, (3 + 3.5 * activity) * DPR * breath * Math.max(0.4, Math.min(1.6, f.s)), 0, 7);
    cx.fill();
    cx.shadowBlur = 0;

    const gr = (120 + 88 * activity) * DPR * Math.max(0.5, Math.min(1.4, f.s));
    const glow = cx.createRadialGradient(f.x, f.y, 0, f.x, f.y, gr);
    const gp = (0.08 + 0.04 * Math.sin(t / 800) + 0.22 * activity) * alpha;
    glow.addColorStop(0, `rgba(${CYAN},${gp})`);
    glow.addColorStop(1, 'transparent');
    cx.fillStyle = glow;
    cx.fillRect(f.x - gr, f.y - gr, gr * 2, gr * 2);
  }

  // the lines and what runs along them end at the brain, which is behind here
  function clearCore(f) {
    const r = Math.min(W, H) * f.s;
    cx.save();
    cx.translate(f.x, f.y);
    cx.scale(0.185, 0.2);
    const g = cx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0.9, '#000');
    g.addColorStop(1, 'transparent');
    cx.globalCompositeOperation = 'destination-out';
    cx.fillStyle = g;
    cx.fillRect(-r, -r, 2 * r, 2 * r);
    cx.restore();
  }

  // names what circles the brain, where there is room for it
  function drawCaption(f, alpha) {
    if (W / DPR < 768 || alpha < 0.03) return;
    cx.font = `500 ${10.5 * DPR}px Consolas, monospace`;
    cx.textAlign = 'center';
    cx.letterSpacing = `${2 * DPR}px`;
    cx.fillStyle = `rgba(${CYAN},${0.6 * alpha})`;
    cx.fillText('CURRENT BRAIN STATE', f.x, f.y + Math.min(W, H) * 0.232 * f.s);
    cx.letterSpacing = '0px';
  }

  // edges from a graph's core to its nodes
  function drawEdges(count, t, f, alpha, only = null) {
    cx.lineWidth = 1 * DPR;
    for (let i = 0; i < count; i++) {
      if (only && !only.includes(i)) continue;
      const [x, y] = ringPos(i, count, t, f);
      const g = cx.createLinearGradient(x, y, f.x, f.y);
      g.addColorStop(0, `rgba(${CYAN},${0.28 * alpha})`);
      g.addColorStop(1, `rgba(${CYAN},${0.06 * alpha})`);
      cx.strokeStyle = g;
      cx.beginPath();
      cx.moveTo(x, y);
      cx.quadraticCurveTo((x + f.x) / 2, (y + f.y) / 2 + 30 * DPR * f.s, f.x, f.y);
      cx.stroke();
    }
  }

  /* From the leaf that is pointed at to those it shares something with. */
  function drawKin(nodes, t, f, alpha) {
    if (hinted < 0 || alpha < 0.02) return;
    const [x, y] = ringPos(hinted, nodes.length, t, f);
    cx.lineWidth = 1.2 * DPR;
    for (const j of kin([focusIdx, hinted])) {
      const [x2, y2] = ringPos(j, nodes.length, t, f);
      const g = cx.createLinearGradient(x, y, x2, y2);
      g.addColorStop(0, `rgba(${AMBER},${0.75 * alpha})`);
      g.addColorStop(1, `rgba(${CYAN},${0.35 * alpha})`);
      cx.strokeStyle = g;
      cx.beginPath();
      cx.moveTo(x, y);
      // bent away from the core
      cx.quadraticCurveTo((x + x2) * 0.62 - f.x * 0.24, (y + y2) * 0.62 - f.y * 0.24, x2, y2);
      cx.stroke();
      cx.fillStyle = `rgba(${CYAN},${alpha})`;
      cx.beginPath();
      cx.arc(x2, y2, 4 * DPR, 0, 7);
      cx.fill();
    }
  }

  /* From the open leaf to what it is connected with, in the words beside it. */
  function drawThreads(t, sub, f) {
    if (!threads.length || openIdx < 0 || near.v < 0.4 || W / DPR < 900) return;
    const from = canvas.getBoundingClientRect();
    let x, y;
    if (sub.stage) {
      const [, top, right, bottom] = sub.stage.panels[openIdx].box;
      x = (right + 8) * DPR;
      y = ((top + bottom) / 2) * DPR;
    } else {
      [x, y] = ringPos(openIdx, sub.nodes.length, t, f);
      x += 128 * DPR;
    }
    const alpha = Math.min(1, (near.v - 0.4) * 1.8);
    threads.forEach((el, k) => {
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const x2 = (r.left - from.left - 8) * DPR;
      const y2 = (r.top + r.height / 2 - from.top) * DPR;
      const on = el.matches(':hover, :focus-visible') ? 1 : 0.42;
      const g = cx.createLinearGradient(x, y, x2, y2);
      g.addColorStop(0, `rgba(${CYAN},0)`);
      g.addColorStop(1, `rgba(${CYAN},${0.8 * on * alpha})`);
      cx.strokeStyle = g;
      cx.lineWidth = 1.1 * DPR;
      const bend = (x2 - x) * 0.55;
      cx.beginPath();
      cx.moveTo(x, y);
      cx.bezierCurveTo(x + bend, y, x2 - bend, y2, x2, y2);
      cx.stroke();
      // something runs along it now and then
      const u = ((t / 3800 + k * 0.37) % 1.6) / 1;
      if (u < 1 && !calm) {
        const v = 1 - u;
        const b = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
        const px = b[0] * x + b[1] * (x + bend) + b[2] * (x2 - bend) + b[3] * x2;
        const py = (b[0] + b[1]) * y + (b[2] + b[3]) * y2;
        cx.fillStyle = `rgba(${CYAN},${Math.sin(Math.PI * u) * alpha})`;
        cx.beginPath();
        cx.arc(px, py, 2 * DPR, 0, 7);
        cx.fill();
      }
    });
  }

  // ---------- igloo-style particle node glyphs ----------
  const CLUSTER_MAX = 240;
  function buildCluster(cl) {
    const pts = cl.entry.points;
    const keep = Math.min(1, CLUSTER_MAX / pts.length);
    cl.particles = [];
    for (const [nx, ny] of pts) {
      if (Math.random() > keep) continue;
      cl.particles.push({
        nx, ny,
        nz: (Math.random() - 0.5) * 0.18,
        x: 0, y: 0, vx: 0, vy: 0,
        seed: Math.random() * 7,
        init: true,
      });
    }
  }
  function kickCluster(cl, mag) {
    if (!cl || !cl.particles) return;
    for (const p of cl.particles) {
      p.vx += (Math.random() - 0.5) * mag * DPR;
      p.vy += (Math.random() - 0.5) * mag * DPR;
    }
  }
  function drawCluster(cl, i, ax, ay, t, hot, scale, alpha) {
    if (!cl.particles) {
      if (cl.entry.points) buildCluster(cl);
      else return false;
    }
    const S = 84 * DPR * Math.min(1.3, scale);
    const yaw = Math.sin(t / 2600 + i * 2.1) * 0.3 + uRY * 0.7;
    const pitch = Math.sin(t / 3300 + i) * 0.14 + uRX * 0.7;
    const bright = hot ? 1 : 0.72;
    const cols = [];
    for (let b = 0; b < 6; b++)
      cols.push(
        `rgba(${hot ? AMBER : CYAN},${Math.min(1, (0.2 + 0.16 * b) * bright) * alpha})`
      );
    const R = 46 * DPR;
    const R2 = R * R;
    const spring = 0.024;
    const damp = 0.86;
    for (const p of cl.particles) {
      const q = rot3([p.nx, p.ny, p.nz], pitch, yaw, 0);
      const persp = 3 / (3 - q[2] * 2);
      const tx = ax + q[0] * S * persp;
      const ty = ay + q[1] * S * persp;
      if (p.init) {
        p.x = tx + (Math.random() - 0.5) * 260 * DPR;
        p.y = ty + (Math.random() - 0.5) * 260 * DPR;
        p.init = false;
      }
      p.vx += (tx - p.x) * spring + (Math.random() - 0.5) * 0.07 * DPR;
      p.vy += (ty - p.y) * spring + (Math.random() - 0.5) * 0.07 * DPR;
      const dx = p.x - mouseX;
      const dy = p.y - mouseY;
      const d2 = dx * dx + dy * dy;
      if (d2 < R2 && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const fForce = ((R - d) / R) * 3.4 * DPR;
        p.vx += (dx / d) * fForce;
        p.vy += (dy / d) * fForce;
      }
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx;
      p.y += p.vy;
      const depth = (q[2] + 1) / 2;
      cx.fillStyle = cols[Math.min(5, (depth * 6) | 0)];
      const sz = (0.9 + depth) * 1.5 * DPR;
      cx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
    }
    return true;
  }

  // orbiting neon logos around a sub core
  function drawOrbiters(sub, t, f, alpha) {
    if (!sub.orbiters.length || alpha <= 0.02) return;
    const back = [];
    const front = [];
    for (const o of sub.orbiters) {
      if (!o.sprite.tinted) continue;
      const a =
        o.a0 + phase * o.plane.speed * o.speedMul * 2 + Math.sin(t / 1900 + o.seed) * 0.05;
      const p = rot3(
        [Math.cos(a), Math.sin(a), 0],
        o.plane.tiltX + uRX,
        o.plane.tiltY + uRY,
        0
      );
      const pr = project(p, o.plane.R * o.rMul, f);
      (pr[2] < 0 ? back : front).push(pr.concat([o]));
    }
    const drawList = list => {
      for (const [sx, sy, z, persp, o] of list) {
        const depth = (z + 1) / 2;
        const s = (o.size ? o.size * (0.8 + 0.4 * depth) * alpha : (15 + 13 * depth) * Math.min(1.4, f.s)) * DPR * persp;
        cx.globalAlpha = (0.3 + 0.65 * depth) * alpha;
        cx.shadowColor = `rgba(${CYAN},0.9)`;
        cx.shadowBlur = 14 * DPR * depth;
        cx.drawImage(o.sprite.tinted, sx - s / 2, sy - s / 2, s, s);
        cx.shadowBlur = 0;
        cx.globalAlpha = 1;
      }
    };
    drawList(back);
    // after the core
    sub.front.draw = () => drawList(front);
  }

  /* What an open leaf turns into: a small core, with its technologies around it. */
  function drawOpened(sub, t, f, whole) {
    sub.nodes.forEach((_, i) => {
      const p = sub.stage.panels[i];
      if (!p.core || p.out.v < 0.02) return;
      const own = { x: p.core[0] * DPR, y: p.core[1] * DPR, s: 0.72 * f.s * p.out.v };
      drawLeafCore(sub, i, t, own, p.out.v * whole);
    });
  }
  function drawLeafCore(sub, i, t, own, alpha) {
    drawOrbiters({ orbiters: logosOf(sub, i), front: (sub.own ||= {}) }, t, own, alpha);
    drawCore3D(t, own, alpha * 0.8);
    sub.own.draw?.();
    sub.own.draw = null;
  }

  // a graph's node ring: dots/clusters, labels
  function drawNodes(nodes, sub, t, f, whole, interactive, isRoot, glow) {
    if (whole <= 0.02) return;
    cx.textAlign = 'center';
    const labelPx = isRoot ? 14.5 : 11;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      // the open one is in full view, the others step back
      const at = sub ? sub.close[i].v : 0;
      const alpha = whole * (1 - (W / DPR < 900 ? 1 : 0.86) * (sub ? near.v : 0) * (1 - at));
      const hot = at < 0.5 && ((interactive && i === hoverN) || (glow && glow.has(i)));
      const [x, y] = ringPos(i, nodes.length, t, f);
      let labelLift = isRoot ? 21 : 16;
      const cl = sub ? sub.clusters[i] : null;
      if (cl && glyphTracker) {
        labelLift = 52; // glyph is rendered by the GPU particle overlay
      } else if (cl && drawCluster(cl, i, x, y, t, hot, f.s, alpha)) {
        labelLift = 52;
      } else {
        if (at > 0.02) {
          const own = { x, y, s: 0.62 * f.s * at };
          drawLeafCore(sub, i, t, own, at * whole);
          if (at > 0.6) continue;
        }
        const ringPulse = (1 + Math.sin(t / 600 + i * 5) * 0.18) * (hot ? 1.7 : 1);
        cx.strokeStyle = hot ? `rgba(${AMBER},${0.95 * alpha})` : `rgba(${CYAN},${0.85 * alpha})`;
        cx.lineWidth = (hot ? 2 : 1.4) * DPR;
        cx.beginPath();
        cx.arc(x, y, 7 * DPR * ringPulse * Math.min(1.4, Math.max(0.5, f.s)), 0, 7);
        cx.stroke();
        cx.fillStyle = hot ? `rgba(${AMBER},${alpha})` : `rgba(${CYAN},${0.95 * alpha})`;
        cx.beginPath();
        cx.arc(x, y, (hot ? 3.6 : 2.6) * DPR * Math.min(1.4, Math.max(0.5, f.s)), 0, 7);
        cx.fill();
      }

      // labels fade in only near full scale (tiny sub-brains keep them off)
      const labelA = alpha * (1 - at) * Math.max(0, Math.min(1, (f.s - 0.55) * 3));
      if (labelA > 0.03) {
        cx.fillStyle = `rgba(255,255,255,${labelA})`;
        cx.font = `600 ${labelPx * DPR}px Consolas, monospace`;
        cx.shadowColor = hot ? `rgb(${AMBER})` : `rgba(${CYAN},0.9)`;
        cx.shadowBlur = (hot ? 16 : 10) * DPR;
        const lw = cx.measureText(n.label).width / 2;
        cx.fillText(
          n.label,
          Math.max(lw + 4 * DPR, Math.min(W - lw - 4 * DPR, x)),
          y - labelLift * DPR
        );
        cx.shadowBlur = 0;
      }
    }
  }

  function drawPulses(count, t, f, alpha) {
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      p.t += p.speed;
      if (p.t >= 1 || p.n >= count) {
        pulses.splice(i, 1);
        continue;
      }
      if (p.t <= 0) continue;
      const [nx, ny] = ringPos(p.n, count, t, f);
      const k = p.out ? p.t : 1 - p.t;
      const mx = (nx + f.x) / 2,
        my = (ny + f.y) / 2 + 30 * DPR * f.s;
      const a = 1 - k;
      const px = a * a * nx + 2 * a * k * mx + k * k * f.x;
      const py = a * a * ny + 2 * a * k * my + k * k * f.y;
      const col = p.out ? AMBER : CYAN;
      cx.fillStyle = `rgba(${col},${0.95 * alpha})`;
      cx.shadowColor = `rgb(${col})`;
      cx.shadowBlur = 12 * DPR;
      cx.beginPath();
      cx.arc(px, py, 2.4 * DPR, 0, 7);
      cx.fill();
      cx.shadowBlur = 0;
    }
  }

  // where the words about a node go, in css px
  function tipAt(i, nodes, t, frame) {
    const stage = mode === 'focus' && subOf(focusIdx).stage;
    if (!stage) return ringPos(i, nodes.length, t, frame).map(v => v / DPR);
    const [l, top, right] = stage.panels[i].box;
    return [(l + right) / 2, Math.max(150, top + 20)];
  }

  // ---------- main loop ----------
  function draw(t) {
    if (disposed) return;
    // off-screen: stop ticking entirely (the IntersectionObserver below
    // restarts the loop on re-entry) instead of burning a RAF every frame
    if (!running) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(draw);
    // the layer is hidden with CSS, which the IntersectionObserver can't see
    if (progress.current < 1.4 || progress.current > 2.7) {
      lastT = 0;
      if (coreTracker) coreTracker.current.alpha = 0;
      return;
    }

    const dt = Math.min(60, lastT ? t - lastT : 16);
    lastT = t;
    activity = Math.max(0.08, activity * Math.pow(0.99965, dt));
    phase += dt * (0.45 + activity * 2.6);
    if (!dragging) {
      uRX += vRX;
      uRY += vRY;
      vRX *= 0.96;
      vRY *= 0.96;
    }

    // ---- camera ----
    const n = mainNodes.length;
    if (mode === 'flyIn' || mode === 'flyOut' || mode === 'flySide') {
      anim = Math.min(1, anim + dt / animDur);
      const k = easeInOutCubic(anim);
      if (mode === 'flyIn') {
        const Wi = nodeAnchor(focusIdx, n, t);
        camC = [Wi[0] * k, Wi[1] * k];
        camZ = travel + (FOCUS_ZOOM - travel) * k;
        if (anim >= 1) {
          arrive();
        }
      } else if (mode === 'flyOut') {
        const Wi = nodeAnchor(focusIdx, n, t);
        camC = [Wi[0] * (1 - k), Wi[1] * (1 - k)];
        camZ = FOCUS_ZOOM + (1 - FOCUS_ZOOM) * k;
        if (anim >= 1) {
          mode = 'main';
          focusIdx = -1;
          emitFocus();
        }
      } else {
        const Wa = nodeAnchor(sideFrom, n, t);
        const Wb = nodeAnchor(focusIdx, n, t);
        camC = [Wa[0] + (Wb[0] - Wa[0]) * k, Wa[1] + (Wb[1] - Wa[1]) * k];
        // dip out mid-flight to see the constellation pass by
        camZ = FOCUS_ZOOM + (DIP_ZOOM - FOCUS_ZOOM) * Math.sin(Math.PI * k);
        if (anim >= 1) {
          sideFrom = -1;
          arrive();
        }
      }
    } else if (mode === 'focus') {
      camC = nodeAnchor(focusIdx, n, t);
      camZ = FOCUS_ZOOM;
      // the line sways, and the button with it; its arrow follows the line home
      const [x, y] = onLine(backAt, t);
      const [hx, hy] = onLine(backAt + 0.01, t);
      onBackMove(x, y, Math.atan2(hy - y, hx - x));
    } else {
      camC = [0, 0];
      const p = progress.current;
      travel = (0.22 + 0.78 * band(p, 1.42, 2)) * (1 + 7 * band(p, 2, 2.75) ** 2);
      camZ = travel;
    }

    // up to the open leaf, which ends up beside its words, or above them
    const here = focusIdx >= 0 ? subOf(focusIdx) : null;
    const sec = dt / 1000;
    const glide = calm ? 0.01 : 0.85;
    const [lx, ly] =
      here && !here.stage && openIdx >= 0 ? nodeAnchor(openIdx, here.nodes.length, t) : [0, 0];
    const tight = W / DPR < 900;
    const moved = openIdx >= 0 && !here.stage;
    spring(near, openIdx >= 0 ? 1 : 0, sec, glide);
    spring(offX, lx, sec, glide);
    spring(offY, ly, sec, glide);
    spring(shiftX, moved && !tight ? -0.21 : 0, sec, glide);
    spring(shiftY, moved && tight ? -0.24 : (mode !== 'flyOut' && here?.stage?.lift) || 0, sec, glide);
    here?.close.forEach((o, i) => spring(o, i === openIdx ? 1 : 0, sec, glide));
    camC = [camC[0] + offX.v * SUB_SCALE, camC[1] + offY.v * SUB_SCALE];
    if (here && !here.stage) camZ *= 1 + 0.25 * near.v;

    // notify the host when we enter/leave the main view (lock page scroll)
    const engaged = mode !== 'main';
    if (engaged !== lastEngaged) {
      lastEngaged = engaged;
      onEngagedChange(engaged);
    }

    if (!here?.stage && Math.random() < 0.004 + activity * 0.1) {
      const { nodes } = activeNodes();
      spawnPulse(undefined, nodes.length);
    }
    if (Math.random() < activity * 0.18) fireSynapse();

    cx.clearRect(0, 0, W, H);
    if (glyphTracker) glyphTracker.current.active = false;

    // ---- main graph (always present — this is the "one camera" feel) ----
    const fMain = mainFrame();
    // constellation fades as we get close, but never fully disappears
    const mainA = Math.max(0.0, Math.min(1, (3.2 - camZ) / 2.2));
    // the umbilical edges to the focused (and flight-related) nodes persist
    const persistent = [];
    if (focusIdx >= 0) persistent.push(focusIdx);
    if (sideFrom >= 0) persistent.push(sideFrom);
    if (mainA > 0.02) drawEdges(n, t, fMain, mainA);
    persistent.forEach(i => {
      const { stage } = subOf(i);
      const own = stage?.root ? Math.min(1, stage.alpha * 2) : 0;
      if (own < 0.98) drawEdges(n, t, fMain, 0.5 * (1 - own), [i]);
    });
    clearCore(fMain);
    // and pass behind the pictures
    if (here?.stage?.solid) here.stage.panels.forEach(({ box: [l, top, r, b], alpha }) => {
      if (alpha > 0.3) cx.clearRect(l * DPR, top * DPR, (r - l) * DPR, (b - top) * DPR);
    });

    // ---- hover detection ----
    const prevHover = hoverN;
    hoverN = null;
    if (mode === 'main' || mode === 'focus') {
      const { nodes, frame } = activeNodes();
      const found = pick(mouseX, mouseY, t);
      hoverCore = found.core;
      // what is open says enough already
      if (found.n !== openIdx) hoverN = found.n;
      const coreF = frame;
      canvas.classList.toggle('hovering', hoverN !== null || hoverCore);
      const side = mode === 'main' && hoverCore ? Math.sign(mouseX - coreF.x) || 1 : 0;
      const wasSide = hoverSide;
      hoverSide = side;
      if (side && side !== wasSide) {
        // next to the half it is about, or under the brain if there is no room
        const tight = W / DPR < 768;
        const m = Math.min(W, H);
        onHover(
          root.halves[side < 0 ? 0 : 1],
          (coreF.x + (tight ? 0 : side * (m * 0.18 + 150 * DPR))) / DPR,
          (coreF.y + (tight ? m * 0.36 + 60 * DPR : 0)) / DPR
        );
      } else if (hoverN !== prevHover || (wasSide && !side)) {
        if (hoverN !== null && !here?.stage?.quiet) {
          onHover(nodes[hoverN], ...tipAt(hoverN, nodes, t, frame));
        } else onHover(null, 0, 0);
      } else if (hoverN !== null && !here?.stage?.quiet) {
        onHover(nodes[hoverN], ...tipAt(hoverN, nodes, t, frame), true);
      }
    } else {
      hoverCore = false;
      hoverSide = 0;
      canvas.classList.remove('hovering');
      if (prevHover !== null) onHover(null, 0, 0);
    }

    const part = partAt(mouseX, mouseY);
    if (part) canvas.classList.add('hovering');
    if (part?.label !== hoverPart) {
      hoverPart = part?.label;
      onHover(part?.sub ? part : null, part?.x, part?.y);
    }

    // main node ring (dots/labels fade with the constellation)
    drawNodes(mainNodes, null, t, fMain, mainA, mode === 'main', true, lit.main);

    // ---- sub-brains: each lives tiny inside its node and scales with the camera ----
    // visible when its on-screen scale is meaningful
    Object.values(stageTrackers).forEach(({ current }) => {
      if (current) current.alpha = 0;
    });
    const subVisible = [];
    if (focusIdx >= 0) subVisible.push(focusIdx);
    if (sideFrom >= 0 && sideFrom !== focusIdx) subVisible.push(sideFrom);
    for (const idx of subVisible) {
      const s = subOf(idx);
      const f = subFrame(idx, t);
      // alpha ramps with apparent scale: tiny seed -> full brain
      let a = Math.max(0, Math.min(1, (f.s - 0.16) / 0.5));
      if (mode === 'flySide') {
        // crossfade between departure and arrival sub-brains
        a *= idx === focusIdx ? easeInOutCubic(anim) : 1 - easeInOutCubic(anim);
      }
      if (s.stage) {
        s.stage.update({
          dt: sec, t, w: W / DPR, h: H / DPR, x0: f.x / DPR, y0: f.y / DPR - shiftY.v * (H / DPR),
          scale: Math.min(1.2, f.s), alpha: a,
          open: idx === focusIdx ? openIdx : -1,
          hot: mode === 'focus' && hoverN !== null ? hoverN : -1,
          lit: lit.leaf.get(idx),
          mx: mouseX / DPR, my: mouseY / DPR,
          home: [fMain.x / DPR, fMain.y / DPR],
        });
        stageTrackers[s.stage.tracker].current = s.stage;
        if (s.stage.front !== s.passed) {
          if (s.passed !== undefined && a > 0.9) onPass(s.stage.tracker);
          s.passed = s.stage.front;
        }
        if (idx === focusIdx) {
          s.stage.draw(cx, DPR, a);
          drawOpened(s, t, f, a);
          drawThreads(t, s, f);
        }
        continue;
      }
      if (a <= 0.02) continue;
      const whole = a;
      a *= 1 - (tight ? 0.96 : 0.8) * near.v * (idx === focusIdx ? 1 : 0);
      drawEdges(s.nodes.length, t, f, a);
      if (idx === focusIdx) {
        if (hoverN !== null && mode === 'focus') hinted = hoverN;
        spring(hint, hoverN !== null && openIdx < 0 ? 1 : 0, sec, 0.45);
        drawKin(s.nodes, t, f, hint.v * a);
        drawThreads(t, s, f);
      }
      drawNodes(s.nodes, s, t, f, whole, mode === 'focus' && idx === focusIdx, false, lit.leaf.get(idx));
      drawCore3D(t, f, a);
      // stream glyph-node anchors to the GPU particle overlay
      if (glyphTracker && s.clusters.some(Boolean)) {
        const tr = glyphTracker.current;
        tr.active = true;
        tr.alpha = whole;
        tr.scale = f.s;
        tr.anchors = [];
        tr.hot = -1;
        for (let i = 0; i < s.nodes.length; i++) {
          if (!s.clusters[i]) continue;
          const [x, y] = ringPos(i, s.nodes.length, t, f);
          if (mode === 'focus' && idx === focusIdx && hoverN === i) {
            tr.hot = tr.anchors.length;
          }
          // the others make room for the open one
          const gone = near.v * (1 - s.close[i].v) * (idx === focusIdx ? 1 : 0);
          tr.anchors.push([x / DPR, (y + gone * H) / DPR]);
        }
      }
    }

    // the node ring follows the window, so on a phone the core has to shrink to
    // stay inside it
    const fit = Math.min(1, Math.min(W, H) / DPR / 620);
    if (coreTracker) {
      const c = coreTracker.current;
      c.x = fMain.x / DPR;
      c.y = fMain.y / DPR;
      c.scale = camZ * fit;
      c.fit = fit;
      c.alpha = mainA;
      c.activity = activity;
      c.hover = mode === 'main' && hoverN !== null ? hoverN : -1;
      c.side = hoverSide;
      c.mx = mouseX / DPR;
      c.my = mouseY / DPR;
      c.lit = lit.main;
    }

    // ---- pulses on the active graph ----
    if (mode === 'main') {
      drawPulses(n, t, fMain, 1);
      clearCore(fMain);
      drawCaption(fMain, mainA * band(progress.current, 1.8, 2));
    } else if (mode === 'focus' && !here.stage) drawPulses(subOf(focusIdx).nodes.length, t, subFrame(focusIdx, t), 1);

    // ---- ripples ----
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.r += (r.max - r.r) * 0.08;
      r.a *= 0.94;
      if (r.a < 0.02) {
        ripples.splice(i, 1);
        continue;
      }
      cx.strokeStyle = `rgba(${r.amber ? AMBER : CYAN},${r.a})`;
      cx.lineWidth = 1.5 * DPR;
      cx.beginPath();
      cx.arc(r.x, r.y, r.r, 0, 7);
      cx.stroke();
    }
  }
  rafId = requestAnimationFrame(draw);

  // only animate while visible; restart the loop on re-entry since draw()
  // now halts itself (rafId=0) when scrolled away
  const io = new IntersectionObserver(
    entries => {
      running = entries[0].isIntersecting;
      lastT = 0;
      if (running && !rafId && !disposed) rafId = requestAnimationFrame(draw);
    },
    { threshold: 0.05 }
  );
  io.observe(canvas);

  return {
    setGraph(graph) {
      root = graph;
      mainNodes = graph.children || [];
      subs = new Array(mainNodes.length).fill(null);
      mode = 'main';
      focusIdx = -1;
      pulses.length = 0;
      openIdx = -1;
      if (lastEngaged) {
        lastEngaged = false;
        onEngagedChange(false);
      }
      onFocusChange(null);
      onHover(null, 0, 0);
      wakeSurge();
    },
    /* Lights up the nodes an answer came from. `paths` are [category, leaf?]
       label pairs. With `fly`, goes to the first category that has leaves. */
    light(paths, { fly = false } = {}) {
      lit = { main: new Set(), leaf: new Map() };
      let goal = -1;
      for (const [category, leaf] of paths) {
        const i = mainNodes.findIndex(n => n.label === category);
        if (i < 0) continue;
        lit.main.add(i);
        const j = (mainNodes[i].children || []).findIndex(n => n.label === leaf);
        if (j < 0) continue;
        if (!lit.leaf.has(i)) lit.leaf.set(i, new Set());
        lit.leaf.get(i).add(j);
        if (goal < 0) goal = i;
      }
      if (!paths.length) return;
      excite(0.4);
      if (mode === 'main')
        for (const n of lit.main)
          for (let k = 0; k < 5; k++)
            pulses.push({ n, t: -k * 0.12, out: false, speed: 0.012 });
      if (!fly || goal < 0) return;
      if (mode === 'main') flyIn(goal);
      else if (goal !== focusIdx) flySide(goal);
      else if (openIdx < 0) subOf(goal).stage?.show([...lit.leaf.get(goal)][0]);
    },
    back: flyOut,
    focusNode: flySide,
    open,
    step: stepOn,
    /* to a leaf, wherever it is */
    go([i, leaf]) {
      if (i === focusIdx) {
        open(leaf);
        return;
      }
      flySide(i);
      pending = leaf;
    },
    /* the part of the open leaf the words are about */
    mark(name) {
      if (focusIdx >= 0) subOf(focusIdx).stage?.mark?.(name);
    },
    setThreads(els) {
      threads = els;
    },
    dispose() {
      disposed = true;
      Object.values(stageTrackers).forEach(o => (o.current = null));
      if (lastEngaged) onEngagedChange(false); // never leave the page locked
      cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('pointercancel', onPointerCancel);
    },
  };
}
