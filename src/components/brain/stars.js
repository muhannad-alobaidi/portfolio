/*
  The skills as constellations, at the ends of a tree (tree.js; SkillTree.jsx draws
  its branches). Every group is a figure in space, every skill a star in it. A
  technology is bigger the more often it was used in the jobs and projects of this
  site. An open group comes close and its stars get their names.

  Same contract as ring.js. Page units (world/page.js) for the figures, CSS px for
  what goes in and for `box`.
*/
import * as THREE from 'three';
import { HALF, PLANE } from '../world/page';
import { rest, spring } from './spring';
import { smooth } from './road';
import { uses } from './links';
import { deep, grow } from './tree';

const CYAN = '75,232,255';
const AMBER = '255,195,107';
const FONT = 'Poppins, sans-serif';

/*
  The stars of a figure, in its own units, and the lines between them. A name that is missing here gets
  a place next to the others.
*/
const RACK = [
  ['C#', 'ASP.NET', 'EF Core'],
  ['Node.js', 'tRPC', 'Hono'],
  ['PostgreSQL', 'SQL', 'Redis'],
  ['PHP', 'SignalR', 'MongoDB'],
  ['Python', 'Django', 'FastAPI'],
];
const FIGURES = {
  // < React >
  FRONTEND: {
    stars: {
      React: [0, 0], TypeScript: [-2.3, 0], JavaScript: [2.3, 0],
      Vue: [-1.86, 0.52], HTML: [-1.4, 0.98], 'Next.js': [-0.9, 1.42],
      Tailwind: [-1.86, -0.52], CSS: [-1.4, -0.98], Vite: [-0.9, -1.42],
      Nuxt: [1.86, 0.52], Redux: [1.4, 0.98], TanStack: [0.9, 1.42],
      Sass: [1.86, -0.52], Storybook: [1.4, -0.98], GSAP: [0.9, -1.42],
    },
    lines: [
      ['Next.js', 'HTML', 'Vue', 'TypeScript', 'Tailwind', 'CSS', 'Vite'],
      ['TanStack', 'Redux', 'Nuxt', 'JavaScript', 'Sass', 'Storybook', 'GSAP'],
    ],
  },
  // a phone
  MOBILE: {
    stars: {
      Flutter: [-0.55, 0.95], 'React Native': [0.55, 0.95], Dart: [-0.55, 0], Expo: [0.55, 0],
      Bloc: [-0.55, -0.95], Firebase: [0.55, -0.95],
    },
    lines: [['Flutter', 'React Native', 'Expo', 'Firebase', 'Bloc', 'Dart', 'Flutter'], [[-0.16, -0.72], [0.16, -0.72]]],
  },
  // a server
  BACKEND: {
    stars: Object.fromEntries(
      RACK.flatMap((row, i) => row.map((name, k) => [name, [(k - 1) * 0.86, 1.16 - i * 0.58]]))
    ),
    lines: [...RACK, RACK.map(row => row[0]), RACK.map(row => row[2])],
  },
  // a shield
  'AI · SECURITY': {
    stars: {
      LLMs: [0, 0.78], MCP: [0.78, 0.5], 'Prompt engineering': [-0.78, 0.5],
      TensorFlow: [-0.62, -0.28], PyTorch: [0.62, -0.28], Pentesting: [0, -0.92],
      'API security': [0, 0.08],
    },
    lines: [['LLMs', 'MCP', 'PyTorch', 'Pentesting', 'TensorFlow', 'Prompt engineering', 'LLMs']],
  },
  // a cloud
  'CLOUD · DEVOPS': {
    stars: {
      AWS: [0, 0.78], Docker: [-0.55, 0.56], Kubernetes: [0.55, 0.52], 'CI/CD': [-1, 0.14], Cloudflare: [1.05, 0.1],
      nginx: [-1.3, -0.4], ClickUp: [1.35, -0.42], Git: [-0.86, -0.64], 'GitHub Actions': [-0.29, -0.88], 'QA testing': [0.29, -0.64], Jira: [0.86, -0.8],
    },
    lines: [['AWS', 'Kubernetes', 'Cloudflare', 'ClickUp', 'Jira', 'QA testing', 'GitHub Actions', 'Git', 'nginx', 'CI/CD', 'Docker', 'AWS']],
  },
  // a sheet of paper, more or less
  CMS: {
    stars: { WordPress: [0, 0.5], 'Headless CMS': [-0.6, -0.42], 'REST API': [0.6, -0.42] },
    lines: [['WordPress', 'Headless CMS', 'REST API', 'WordPress']],
  },
  // a pencil
  'DESIGN · 3D': {
    stars: {
      Figma: [-0.95, -0.85], Blender: [-0.82, -0.2], Unity: [-0.28, -0.72], 'three.js': [-0.16, 0.42],
      'UI/UX design': [0.38, -0.08], Photoshop: [0.5, 1.02], '3D Animation': [1.02, 0.5],
    },
    lines: [['Figma', 'Blender', 'three.js', 'Photoshop', '3D Animation', 'UI/UX design', 'Unity', 'Figma'], ['Blender', 'Unity']],
  },
};

/* and what was done with all that */
Object.assign(FIGURES, {
  // a window
  'FRONTEND ENGINEERING': {
    stars: {
      Architecture: [-1, 1.7], Performance: [1, 1.7], 'State management': [-1, 0.85], 'Rendering strategy': [1, 0.85],
      'Design systems': [-1, 0], 'Forms and validation': [1, 0], Accessibility: [-1, -0.85], 'Security and access': [1, -0.85],
      'Arabic-first design': [-1, -1.7], Testing: [1, -1.7],
    },
    lines: [
      ['Architecture', 'Performance', 'Rendering strategy', 'Forms and validation', 'Security and access', 'Testing', 'Arabic-first design', 'Accessibility', 'Design systems', 'State management', 'Architecture'],
      ['State management', 'Rendering strategy'], ['Accessibility', 'Security and access'],
    ],
  },
  // a store of data
  'BACKEND ENGINEERING': {
    stars: {
      'Architecture decisions': [0, 1.9], 'Booking logic': [-1.05, 1.25], Transactions: [1.05, 1.25],
      'Database decisions': [-1.05, 0.42], 'Query optimization': [1.05, 0.42],
      Security: [-1.05, -0.42], 'Automated testing': [1.05, -0.42],
      Scaling: [-1.05, -1.25], 'Real-time systems': [1.05, -1.25], 'Delivery and monitoring': [0, -1.9],
    },
    lines: [
      ['Architecture decisions', 'Transactions', 'Query optimization', 'Automated testing', 'Real-time systems', 'Delivery and monitoring', 'Scaling', 'Security', 'Database decisions', 'Booking logic', 'Architecture decisions'],
      ['Booking logic', 'Transactions'], ['Scaling', 'Real-time systems'],
    ],
  },
  // a curve that goes up
  'PRODUCT IMPACT': {
    stars: {
      Growth: [1.05, 1.45], 'Idea to store': [-0.15, 0.95], 'Leading a team': [0.95, 0.35], 'Booking system': [-0.85, 0.05],
      'AI tools': [0.55, -0.5], 'Taking over a product': [-0.95, -1.05], 'Owning quality': [0.95, -1.25],
    },
    lines: [['Taking over a product', 'Booking system', 'Idea to store', 'Growth', 'Leading a team', 'AI tools', 'Owning quality']],
  },
});

/* What has no logo to show is a plain star, in a colour of its own. */
const HUES = {
  TanStack: '255,178,64', Bloc: '64,196,255', SignalR: '170,120,255', tRPC: '80,160,235', 'EF Core': '190,110,255',
  FastAPI: '24,200,170', LLMs: '255,150,110', MCP: '255,205,120', 'Prompt engineering': '250,130,190',
  Pentesting: '255,95,110', 'API security': '110,230,150', 'CI/CD': '120,220,120', 'QA testing': '255,215,90',
  Blender: '255,140,40', '3D Animation': '200,140,255', 'UI/UX design': '255,120,150', 'REST API': '110,215,235',
};

/* The picture of a logo with the colour it shines in. Black ones turn white:
   nobody would see them at night. */
const pictures = new Map();
function picture(src) {
  let p = pictures.get(src);
  if (p) return p;
  p = { image: null, glow: CYAN };
  pictures.set(src, p);
  const img = new Image();
  img.onload = () => {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d', { willReadFrequently: true });
    const k = Math.min(size / img.width, size / img.height);
    g.drawImage(img, (size - img.width * k) / 2, (size - img.height * k) / 2, img.width * k, img.height * k);
    const { data } = g.getImageData(0, 0, size, size);
    const sum = [0, 0, 0, 0];
    for (let i = 0; i < data.length; i += 16) {
      if (data[i + 3] < 128) continue;
      for (let n = 0; n < 3; n++) sum[n] += data[i + n];
      sum[3]++;
    }
    const mean = sum.slice(0, 3).map(v => v / (sum[3] || 1));
    if (Math.max(...mean) < 70) {
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#eef8fc';
      g.fillRect(0, 0, size, size);
      p.glow = '190,225,240';
    } else {
      const most = Math.max(...mean);
      p.glow = mean.map(v => Math.round((v / most) * 255)).join();
    }
    p.image = c;
  };
  img.src = src;
  return p;
}

/* soft light, drawn once for each colour */
const halos = new Map();
function halo(color) {
  let c = halos.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  r.addColorStop(0, `rgba(${color},0.6)`);
  r.addColorStop(0.35, `rgba(${color},0.22)`);
  r.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = r;
  g.fillRect(0, 0, 96, 96);
  halos.set(color, c);
  return c;
}

const some = (n, word) => n && `${n} ${word}${n > 1 ? 's' : ''}`;
const say = ({ jobs, projects, courses }) => {
  const list = [some(jobs, 'role'), some(projects, 'project'), some(courses, 'course')].filter(Boolean);
  if (!list.length) return '';
  const end = list.pop();
  return `Used in ${list.length ? `${list.join(', ')} and ${end}` : end}`;
};
const TITLES = {
  CMS: 'CMS', 'AI · SECURITY': 'AI · Security', 'CLOUD · DEVOPS': 'Cloud · DevOps', 'DESIGN · 3D': 'Design · 3D',
  'FRONTEND ENGINEERING': 'Frontend', 'BACKEND ENGINEERING': 'Backend',
};
const TINT = ['110,225,255', '178,150,255', '255,196,110'];
const light = color => color.split(',').map(v => v / 255);

export function createStars(leaves, calm) {
  let proven = 0;
  const panels = leaves.map((leaf, n) => {
    const figure = FIGURES[leaf.label] || { stars: {}, lines: [] };
    const tint = leaf.skills && TINT[proven++ % TINT.length];
    const stars = (leaf.tags || leaf.skills).map((item, i) => {
      const tag = item.name || item;
      const used = item.at ? null : uses(tag);
      const [x, y] = figure.stars[tag] || [Math.cos(i * 2.4) * 0.5, Math.sin(i * 2.4) * 0.5];
      const a = (i * 2.4 + n) * 1.7;
      return {
        tag,
        glow: tint || HUES[tag] || CYAN,
        mark: item.mark,
        logo: leaf.logoOf[tag] ? picture(leaf.logoOf[tag]) : null,
        x, y,
        z: (leaf.skills ? 0.12 : 0.28) * Math.sin(i * 2.1 + n), // no two of them equally far
        r: used ? 0.14 + 0.044 * Math.sqrt(used.jobs + used.projects + used.courses) : item.mark ? 0.3 : 0.22,
        words: used ? say(used) : '',
        // where it comes from
        far: [Math.cos(a) * (2 + (i % 3)), Math.sin(a) * (1.4 + (i % 4) * 0.6), -4 - (i % 5) * 1.6],
        late: ((i * 0.37 + n * 0.21) % 1) * 0.2,
        hot: rest(),
        at: [0, 0, 0],
      };
    });
    const named = Object.fromEntries(stars.map(s => [s.tag, s]));
    return {
      label: leaf.label,
      name: TITLES[leaf.label] || leaf.label[0] + leaf.label.slice(1).toLowerCase(),
      done: !!leaf.skills, // things done, not tools
      tint: light(tint || '70,190,255'),
      stars,
      lines: figure.lines.map(line => line.map(p => named[p] || p).filter(p => typeof p !== 'string')),
      wide: Math.max(...stars.map(s => Math.abs(s.x) + s.r)),
      high: Math.max(...stars.map(s => Math.abs(s.y) + s.r)),
      low: Math.max(...stars.map(s => s.r - s.y)),
      out: rest(),
      hot: rest(),
      back: rest(), // it makes way for the one you point at
      alpha: 0,
      box: [0, 0, 0, 0],
    };
  });
  const low = Object.fromEntries(panels.map(p => [p.label, p.low]));
  const aside = rest();
  const lookX = rest();
  const lookY = rest();
  const view = new THREE.Matrix4();
  const part = new THREE.Matrix4();
  const point = new THREE.Vector3();
  let clock = 0;
  let unit = 100;
  let small = false;
  let size = ''; // of the window the tree has grown for
  let plan = null;
  let pointed = null; // the star under the cursor
  let marked = null; // the one whose uses are listed
  let home = [0, 0]; // the brain
  let [W, H] = [0, 0];

  /* a place in the tree as it is seen: x, y in css px and how much bigger */
  const seen = (x, y, z) => {
    point.set(x, y, z).applyMatrix4(view);
    const near = PLANE / Math.max(0.6, PLANE - point.z);
    return [W / 2 + point.x * near * unit, H / 2 - point.y * near * unit, near];
  };

  return {
    tracker: 'stars',
    quiet: true,
    front: 0,
    panels,
    aside,
    alpha: 0,
    view,
    grown: 0, // how far up the light has come
    get plan() {
      return plan;
    },
    get ways() {
      return panels.map(p => ({ ...plan.groups[p.label], tint: p.tint }));
    },
    /* where the line to the brain begins */
    get root() {
      return plan && seen(...deep(plan.root));
    },
    taken(w, h) {
      const u = h / 2 / HALF;
      const [x0, y0] = [w / 2, h / 2];
      const { groups, limbs, root } = grow(w / 2 / u, w < 900, low);
      return [
        ...panels.map(p => {
          const { at: [x, y], size: k, end } = groups[p.label];
          return [x0 + (x - p.wide * k) * u, x0 + (x + p.wide * k) * u, y0 - (y + p.high * k) * u, y0 - end[1] * u];
        }),
        ...limbs.map(({ at: [x, y] }) => [x0 + x * u - 90, x0 + x * u + 90, y0 - y * u - 10, y0 - y * u + 36]),
        [x0 - 40, x0 + 40, y0 - root[1] * u - 40, y0 - root[1] * u + 40],
      ];
    },
    show() {},
    /* the robot hovers under the crown, below the group it looks up at, where only
       branches are; or below the open one */
    guide(leaf, { w, h, open }) {
      const p = panels[leaf];
      const [l, t, r, b] = p.box;
      const look = [(l + r) / 2, (t + b) / 2];
      if (open >= 0)
        return small ? { x: 34, y: h * 0.44, unit: 40, dir: 1, look } : { x: Math.max(60, l), y: h - 44, unit: 78, dir: 1, look };
      const { limb } = plan.groups[p.label];
      const low = Math.max(...panels.filter(o => plan.groups[o.label].limb === limb).map(o => o.box[3]));
      const unit = small ? 42 : 60;
      return {
        // a phone has one free place, at the foot of the tree
        x: small ? w * 0.47 : Math.max(34, Math.min(w - 120, look[0])),
        y: Math.min(h - 80, low + unit * 1.45),
        unit,
        dir: look[0] < w / 2 ? 1 : -1,
        look,
        under: true,
      };
    },
    step: null, // everything is in view: a step opens the next one
    next: (i, way) => i + way,
    drag() {},
    drop() {},
    mark(tag) {
      marked = tag;
    },
    /* the star of the open figure that is there */
    part(x, y, open) {
      pointed =
        panels[open]?.stars.find(
          s => Math.hypot(x - s.at[0], y - s.at[1]) < Math.max(20, s.at[2] + 6)
        ) || null;
      return pointed && { label: pointed.tag, sub: pointed.words, x: pointed.at[0], y: pointed.at[1] + pointed.at[2] + 8 };
    },

    update({ dt, w, h, x0, y0, scale, alpha, open, hot, lit, mx, my, home: brain }) {
      this.alpha = alpha;
      home = brain;
      [W, H] = [w, h];
      unit = h / 2 / HALF;
      small = w < 900;
      const half = w / 2 / unit;
      if (size !== `${w} ${h}`) {
        size = `${w} ${h}`;
        plan = grow(half, small, low);
      }
      const now = calm ? 0.01 : 1;
      if (!calm) clock += dt;
      // it grows when you arrive
      if (alpha < 0.05) this.grown = 0;
      else if (alpha > 0.3) this.grown = calm || open >= 0 && this.grown > 0.9 ? 1 : Math.min(1, this.grown + dt / 3);
      const inside = mx > 0 && mx < w && my > 0 && my < h && !calm;
      spring(lookX, inside ? mx / w - 0.5 : 0, dt, 1.6);
      spring(lookY, inside ? my / h - 0.5 : 0, dt, 1.6);
      spring(aside, open >= 0 ? 1 : 0, dt, 0.9 * now);
      if (open < 0) pointed = null;

      // you look round it a little; what is open holds still
      const free = 1 - 0.85 * aside.v;
      const sway = calm ? 0 : 0.022 * Math.sin(clock * 0.27);
      view.makeTranslation((x0 - w / 2) / unit, (h / 2 - y0) / unit, 0);
      view.multiply(part.makeScale(scale, scale, scale));
      view.multiply(part.makeRotationX((0.13 * lookY.v) * free));
      view.multiply(part.makeRotationY((sway + lookX.v * 0.045) * free));

      // what you point at has the room to itself
      const chosen = !small && open < 0 && hot >= 0 ? plan.groups[panels[hot].label].limb : -1;
      panels.forEach((p, i) => {
        spring(p.back, i !== hot && plan.groups[p.label].limb === chosen ? 1 : 0, dt, 0.5 * now);
        spring(p.out, i === open ? 1 : 0, dt, 1 * now);
        spring(p.hot, i === hot || lit?.has(i) ? 1 : 0, dt, 0.3);
        const o = p.out.v;
        const away = aside.v * (1 - o);
        const g = plan.groups[p.label];
        // the open one beside the words or above them, the others step aside
        const room = small ? [half * 0.9, 1.2] : [half * 0.42, 2.25];
        const big = Math.min(room[0] / (p.wide + 0.25), room[1] / (p.high + 0.3), small ? 1.4 : 2);
        const tiny = (g.size * (1 + 0.06 * p.hot.v) * (PLANE - g.at[2])) / PLANE;
        const k = tiny + (big - tiny) * o;
        const drift = calm ? 0 : 0.03 * Math.sin(clock * 0.5 + i * 1.9);
        const from = deep(g.at);
        const to = [small ? 0 : -0.42 * half, small ? 0.47 * HALF : 0.2, 0];
        const [x, y, z] = from.map((v, n) => v * (1 + (n < 2 ? 0.4 * away : 0)) * (1 - o) + to[n] * o);
        const yaw = (calm ? 0 : 0.1 * Math.sin(clock * 0.31 + i)) + lookX.v * 0.12;
        const thick = 1 - 0.75 * o; // names need their room
        const [cs, sn] = [Math.cos(yaw), Math.sin(yaw)];
        const see = (sx, sy, sz, far) =>
          seen(x + (sx * cs + sz * sn) * k + far[0], y + drift + sy * k + far[1], z + (sz * cs - sx * sn) * k + far[2]);
        p.see = (sx, sy) => see(sx, sy, 0, [0, 0, 0]);
        let [l, t, r, b] = [1e4, 1e4, -1e4, -1e4];
        p.stars.forEach(s => {
          spring(s.hot, s === pointed || (o > 0.5 && s.tag === marked) ? 1 : 0, dt, 0.3);
          const u = smooth(0.42 + s.late, 0.74 + s.late, this.grown);
          const left = (1 - u) ** 2;
          const [X, Y, near] = see(s.x, s.y, s.z * thick, s.far.map(v => v * left));
          const R = Math.max(small ? 5 : 7, s.r * k * scale * near * unit) * (1 + 0.12 * s.hot.v);
          s.at = [X, Y, R];
          s.in = u;
          l = Math.min(l, X - R);
          r = Math.max(r, X + R);
          t = Math.min(t, Y - R);
          b = Math.max(b, Y + R);
        });
        p.box = [l - 16, t - 12, r + 16, b + (small ? 20 : 30)];
        p.alpha = alpha * Math.max(0, 1 - away * 1.25) * smooth(0.4, 0.6, this.grown) * (1 - 0.6 * p.back.v);
      });
    },

    pick(x, y) {
      return panels.findIndex(
        ({ alpha, box: [l, t, r, b] }) => alpha > 0.3 && x > l && x < r && y > t && y < b
      );
    },

    draw(cx, dpr, alpha) {
      cx.save();
      cx.scale(dpr, dpr);
      cx.textAlign = 'center';
      this.drawTree(cx, alpha * (1 - aside.v));
      // far ones first
      const order = panels.map((p, n) => n).sort((a, b) => plan.groups[panels[a].label].at[2] - plan.groups[panels[b].label].at[2]);
      order.forEach(n => {
        const p = panels[n];
        if (p.alpha < 0.02) return;
        const o = p.out.v;
        const [l, , r, b] = p.box;
        const mx = (l + r) / 2;
        cx.globalAlpha = 1;
        // the names show once it is close, or when you point at what was done
        const close = Math.max(smooth(0.55, 1, o), p.done && plan.groups[p.label].size * unit > 52 ? p.hot.v * (1 - smooth(0, 0.3, o)) : 0);
        const tiny = small || o < 0.5;

        // the figure, drawn once its stars are there
        const drawn = smooth(0.7, 1, this.grown);
        const bright = Math.max(p.hot.v, o * 0.6);
        cx.strokeStyle = `rgba(${p.hot.v > 0.5 && o < 0.5 ? AMBER : CYAN},${(0.3 + 0.4 * bright) * p.alpha})`;
        cx.lineWidth = 1 + 0.4 * bright;
        p.lines.forEach(line => {
          for (let i = 1; i < line.length; i++) {
            const part = Math.min(1, Math.max(0, drawn * (line.length - 1) - (i - 1)));
            if (!part) break;
            const [A, B] = [line[i - 1], line[i]].map(q => q.at || [...p.see(...q).slice(0, 2), 0]);
            const d = Math.hypot(B[0] - A[0], B[1] - A[1]);
            // from rim to rim, and below the name of the upper one
            const slope = (B[1] - A[1]) / d;
            const gap = (q, down) =>
              q[2] + 4 + (down > 0.5 && close ? (close * ((tiny ? 15 : 20) + ((down === slope ? line[i - 1] : line[i]).mark && !tiny ? 14 : 0) - q[2] * 0.3)) / down : 0);
            const [f, g] = [gap(A, slope) / d, 1 - gap(B, -slope) / d];
            if (f >= g) continue;
            const e = f + (g - f) * part;
            cx.beginPath();
            cx.moveTo(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f);
            cx.lineTo(A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e);
            cx.stroke();
          }
        });

        p.stars.forEach((s, i) => {
          const [x, y, R] = s.at;
          const a = p.alpha * (0.25 + 0.75 * s.in);
          const twinkle = calm ? 0.8 : 0.72 + 0.28 * Math.sin(clock * (0.8 + (i % 4) * 0.23) + i * 2 + n);
          const logo = s.logo?.image;
          const glow = R * (logo ? 2.5 : 2.1) * (1 + 0.25 * s.hot.v);
          cx.globalAlpha = a * (logo ? 0.55 : 0.95) * Math.min(1, twinkle + s.hot.v);
          cx.drawImage(halo(s.logo?.glow || s.glow), x - glow, y - glow, glow * 2, glow * 2);
          cx.globalAlpha = a;
          if (logo) {
            const z = R * 1.5;
            cx.drawImage(logo, x - z / 2, y - z / 2, z, z);
          } else {
            // four soft points
            const z = R * 0.95;
            cx.fillStyle = `rgb(${s.glow})`;
            cx.beginPath();
            cx.moveTo(x, y - z);
            for (const [ex, ey] of [[z, 0], [0, z], [-z, 0], [0, -z]])
              cx.quadraticCurveTo(x, y, x + ex, y + ey);
            cx.fill();
            cx.fillStyle = '#fff';
            cx.beginPath();
            cx.arc(x, y, Math.max(1.2, R * 0.13), 0, 7);
            cx.fill();
          }
          if (s.hot.v > 0.02) {
            cx.globalAlpha = a * s.hot.v;
            cx.strokeStyle = `rgba(${CYAN},0.8)`;
            cx.lineWidth = 1.2;
            cx.beginPath();
            cx.arc(x, y, R * 1.1 + 3, 0, 7);
            cx.stroke();
          }
          if (close > 0.02) {
            cx.globalAlpha = p.alpha * close;
            cx.font = `400 ${tiny ? 11 : 12.5}px ${FONT}`;
            cx.fillStyle = p.done || s.hot.v > 0.5 ? '#fff' : '#b9d6e2';
            cx.shadowColor = 'rgba(2,10,16,1)';
            cx.shadowBlur = p.done ? 8 : 0;
            const under = y + (logo ? R * 0.8 : R * 0.7) + (tiny ? 12 : 16);
            cx.fillText(s.tag, x, under);
            // a full figure has no room for these on a phone; the list has them
            if (s.mark && o > 0.5 && !(small && p.stars.length > 8)) {
              cx.fillStyle = `rgb(${s.glow})`;
              cx.font = `600 ${small ? 11 : 13}px ${FONT}`;
              cx.fillText(s.mark, x, under + (small ? 13 : 17));
            }
            cx.shadowBlur = 0;
          }
        });
        const title = p.alpha * (1 - smooth(0, 0.4, o)) * smooth(0.75, 0.95, this.grown);
        if (title > 0.02) {
          cx.globalAlpha = title;
          cx.font = `600 ${small ? 11 : 14.5}px ${FONT}`;
          cx.fillStyle = p.hot.v > 0.5 ? `rgb(${AMBER})` : '#fff';
          cx.fillText(p.name, mx, b - (small ? 6 : 8) + 9 * close);
        }
      });
      cx.restore();
    },

    /* the root, the line from there to the brain, and the names of the limbs */
    drawTree(cx, alpha) {
      if (alpha < 0.02) return;
      const [x, y] = this.root;
      cx.globalAlpha = alpha * 0.5;
      cx.strokeStyle = `rgb(${CYAN})`;
      cx.lineWidth = 1;
      cx.beginPath();
      cx.moveTo(x, y);
      cx.quadraticCurveTo((x + home[0]) / 2, y, home[0], home[1]);
      cx.stroke();
      const beat = calm ? 1 : 1 + 0.08 * Math.sin(clock * 1.6);
      const R = (small ? 26 : 40) * beat;
      cx.globalAlpha = alpha;
      cx.drawImage(halo(CYAN), x - R, y - R, R * 2, R * 2);
      cx.fillStyle = '#eafcff';
      cx.beginPath();
      cx.arc(x, y, small ? 3.5 : 5, 0, 7);
      cx.fill();
      plan.limbs.forEach((limb, n) => {
        const a = alpha * smooth(0.3, 0.5, this.grown);
        const [lx, ly] = seen(...deep(limb.at));
        const r = small ? 14 : 20;
        cx.globalAlpha = a;
        cx.drawImage(halo(CYAN), lx - r, ly - r, r * 2, r * 2);
        cx.fillStyle = '#fff';
        cx.beginPath();
        cx.arc(lx, ly, small ? 2.5 : 3.5, 0, 7);
        cx.fill();
        cx.textAlign = n ? 'left' : 'right';
        const tx = lx + (n ? -6 : 6);
        cx.shadowColor = 'rgba(2,10,16,1)';
        cx.shadowBlur = 8;
        cx.font = `600 ${small ? 13 : 18}px ${FONT}`;
        cx.fillText(limb.name, tx, ly + (small ? 20 : 30));
        if (limb.sub && !small) {
          cx.font = `400 12.5px ${FONT}`;
          cx.fillStyle = 'rgba(150,196,214,0.95)';
          cx.fillText(limb.sub, tx, ly + 49);
        }
        cx.shadowBlur = 0;
      });
      cx.textAlign = 'center';
    },
  };
}
