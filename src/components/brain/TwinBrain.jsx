/* eslint-disable react/prop-types */
/* eslint-disable react/no-unknown-property */
/*
  The brain at the heart of the third section, seen from above. Its two halves
  have the same folds and are made of what he works with: on the left, brushes,
  notes, masks and letters crawl along folds of wet paint; on the right, code
  steps through a circuit, one place per tick. Now and then an idea crosses the
  gap and arrives as something that runs.

  Each top-level node wakes the half it has to do with (HALVES).

  It hangs in front of the camera where the brain engine says its core is
  (trackers.js); how big the engine wants it is how close it comes.
*/
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { prefersReducedMotion } from '../../utils/device';
import { band, opacities } from '../../utils/sceneTransition';
import { HALF, LAYER, PLANE, everywhere, fromPage } from '../world/page';
import { FOLD, dome, height, line, skin, slope } from './folds';
import { GRID, route } from './circuit';
import { SHEET, SIGNS, drawSheet } from './pieces';
import { sounds } from '../../utils/sound';
import { createBrainState } from './brainState';
import { coreTracker } from './trackers';
import {
  PIECE_FRAG,
  PIECE_VERT,
  SKIN_FRAG,
  SKIN_VERT,
  WIRE_FRAG,
  WIRE_VERT,
} from './twinShaders';

const TALL = 0.185; // half its height, in windows
const LEFT = -1;
const RIGHT = 1;

/* What stands out on it. A chip on the right sits where a palette does on the
   left. `sign` is which of the creative ones */
const SPOTS = [
  { x: 0.31, y: 0.56, size: 0.23, sign: 0, chip: true },
  { x: 0.3, y: 0.02, size: 0.27, sign: 5, chip: true },
  { x: 0.4, y: -0.47, size: 0.23, sign: 4, chip: true },
  { x: 0.62, y: 0.27, size: 0.19, sign: 2 },
  { x: 0.63, y: -0.2, size: 0.21, sign: 3 },
  { x: 0.18, y: -0.74, size: 0.17, sign: 1 },
];
const SPARKS = 7; // on their way across

function build() {
  let seed = 3;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const any = list => list[(chance() * list.length) | 0];

  /* ── lanes: every way a piece can go, one after the other in a texture ── */
  const spots = [];
  const lane = points => {
    const start = spots.length;
    for (const [x, y, z] of points)
      spots.push([x, y, z ?? height(x, y), slope(x, y)]);
    return { start, count: points.length };
  };
  const folds = lane(line.map(([x, y]) => [x, y, dome(x, y)]));
  const traces = route(
    SPOTS.map(s => ({ ...s, size: s.size * 0.86, pins: s.chip }))
  ).map(path => ({
    path,
    ...lane(path),
  }));

  /* ── the pieces ── */
  const pieces = [];
  const add = (at, look, side, kind) =>
    pieces.push([...at, ...look, side, kind]);
  // two files along the fold, shoulder to shoulder
  let round = 0;
  line.forEach((p, i) => {
    const q = line[(i + 1) % line.length];
    round += Math.hypot(q[0] - p[0], q[1] - p[1]);
  });
  const perFile = Math.round(round / 0.079);
  for (let i = 0; i < perFile; i++)
    for (const file of [0, 1])
      add(
        [
          folds.start,
          folds.count,
          ((i + file * 0.5) / perFile) * folds.count,
          file ? 0.5 : -0.5,
        ],
        [
          any(SIGNS.creative),
          any(SIGNS.logic),
          0.07 + 0.03 * chance(),
          chance(),
        ],
        LEFT,
        0
      );
  // trains of code, with a gap here and there
  for (const t of traces) {
    let gap = 0;
    for (let i = 0; i < t.count; i++) {
      if (gap-- > 0) continue;
      if (chance() < 0.16) gap = 1 + ((chance() * 2) | 0);
      add(
        [t.start, t.count, i, 0],
        [
          any(SIGNS.logic),
          any(SIGNS.creative),
          GRID * (0.92 + 0.25 * chance()),
          chance(),
        ],
        RIGHT,
        0
      );
    }
  }
  SPOTS.forEach(({ x, y, size, sign, chip }, i) => {
    const { start } = lane([[x, y]]);
    add(
      [start, 1, 0, 0],
      [SIGNS.icons[sign], 0, size, i / SPOTS.length],
      LEFT,
      1
    );
    add(
      [start, 1, 0, 0],
      [
        chip ? SIGNS.chip : i === 4 ? SIGNS.solid : SIGNS.gear,
        0,
        size * 1.12,
        i / SPOTS.length,
      ],
      RIGHT,
      chip ? 1 : 2
    );
  });
  for (let i = 0; i < SPARKS; i++)
    add(
      [0, 1, i / SPARKS, chance() * 1.3 - 0.65],
      [any(SIGNS.creative), any(SIGNS.logic), 0.085, chance()],
      i % 2 ? LEFT : RIGHT,
      3
    );

  const width = 1024;
  const rows = Math.ceil(spots.length / width);
  const data = new Float32Array(width * rows * 2 * 4);
  spots.forEach(([x, y, z, s], i) => {
    const at = (Math.floor(i / width) * 2 * width + (i % width)) * 4;
    data.set([x, y, z, 0], at);
    data.set([s[0], s[1], 0, 0], at + width * 4);
  });
  const lanes = new THREE.DataTexture(
    data,
    width,
    rows * 2,
    THREE.RGBAFormat,
    THREE.FloatType
  );
  lanes.needsUpdate = true;

  const quad = new THREE.PlaneGeometry(1, 1);
  const pieceGeometry = new THREE.InstancedBufferGeometry();
  pieceGeometry.setIndex(quad.index);
  pieceGeometry.setAttribute('position', quad.attributes.position);
  pieceGeometry.setAttribute('uv', quad.attributes.uv);
  const column = (name, from, size) =>
    pieceGeometry.setAttribute(
      name,
      new THREE.InstancedBufferAttribute(
        new Float32Array(pieces.flatMap(p => p.slice(from, from + size))),
        size
      )
    );
  column('aLane', 0, 4);
  column('aLook', 4, 4);
  column('aKind', 8, 2);
  pieceGeometry.instanceCount = pieces.length;

  /* ── the wires: a flat strip per stretch and a pad at both ends ── */
  const wire = { position: [], way: [], run: [], index: [] };
  const strip = (a, b, half, run) => {
    const n = wire.position.length / 3;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const across = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    [a, b].forEach((p, end) => {
      for (const s of [-1, 1]) {
        wire.position.push(
          p[0] + across[0] * half * s,
          p[1] + across[1] * half * s,
          height(p[0], p[1]) + 0.004
        );
        wire.way.push(s, 0);
        wire.run.push(run[end], run[2]);
      }
    });
    wire.index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  };
  const pad = (p, run) => {
    const n = wire.position.length / 3;
    const r = GRID * 0.3;
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      wire.position.push(
        p[0] + x * r,
        p[1] + y * r,
        height(p[0], p[1]) + 0.006
      );
      wire.way.push(x + 10, y);
      wire.run.push(...run);
    }
    wire.index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  };
  for (const { path } of traces) {
    const own = chance();
    path
      .slice(1)
      .forEach((p, i) =>
        strip(path[i], p, 0.0042, [i / path.length, (i + 1) / path.length, own])
      );
    pad(path[0], [0, own]);
    pad(path.at(-1), [1, own]);
  }
  const wireGeometry = new THREE.BufferGeometry();
  wireGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(wire.position, 3)
  );
  wireGeometry.setAttribute(
    'aWay',
    new THREE.Float32BufferAttribute(wire.way, 2)
  );
  wireGeometry.setAttribute(
    'aRun',
    new THREE.Float32BufferAttribute(wire.run, 2)
  );
  wireGeometry.setIndex(wire.index);

  const s = skin();
  const skinGeometry = new THREE.BufferGeometry();
  skinGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(s.position, 3)
  );
  skinGeometry.setAttribute(
    'aPaint',
    new THREE.Float32BufferAttribute(s.paint, 3)
  );
  skinGeometry.setIndex(s.index);
  skinGeometry.computeVertexNormals();
  return { lanes, pieceGeometry, wireGeometry, skinGeometry };
}

/* which half a node wakes, in the order of the graph: left, right */
const HALVES = {
  ABOUT: [1, 0],
  SKILLS: [0, 1],
  EXPERIENCE: [0, 1],
  PROJECTS: [1, 1],
  EDUCATION: [0, 1],
  CONTACT: [1, 0],
};

const TwinBrain = ({ progress, nodes }) => {
  const still = useMemo(prefersReducedMotion, []);
  const wakes = useMemo(
    () => nodes.map(n => HALVES[n.label] ?? [1, 1]),
    [nodes]
  );

  const { group, uniforms, orbits, dispose } = useMemo(() => {
    const { lanes, pieceGeometry, wireGeometry, skinGeometry } = build();
    const uniforms = {
      uLanes: { value: lanes },
      uSheet: { value: drawSheet() },
      uAlpha: { value: 0 },
      uTime: { value: 0 },
      uFlow: { value: 0 },
      uTick: { value: 0 },
      uBuild: { value: 0 },
      uOpen: { value: 0 },
      uKick: { value: 0 },
      uWake: { value: new THREE.Vector2() },
      uMouse: { value: new THREE.Vector3(99, 99, 0) },
    };
    const defines = {
      ACROSS: SHEET[0].toFixed(1),
      DOWN: SHEET[1].toFixed(1),
      FOLD: FOLD.toFixed(4),
      PLANE: PLANE.toFixed(4),
    };
    // colours are multiplied already: opaque things cover, light only adds
    const material = (vertexShader, fragmentShader, side, more) =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        defines,
        uniforms: { ...uniforms, uSide: { value: side } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        ...more,
      });
    const objects = [
      new THREE.Mesh(
        skinGeometry,
        material(SKIN_VERT, SKIN_FRAG, LEFT, { depthWrite: true })
      ),
      new THREE.Mesh(skinGeometry, material(SKIN_VERT, SKIN_FRAG, RIGHT)),
      new THREE.Mesh(wireGeometry, material(WIRE_VERT, WIRE_FRAG, RIGHT)),
      new THREE.Mesh(pieceGeometry, material(PIECE_VERT, PIECE_FRAG, 0)),
    ];
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    objects.forEach((o, i) => {
      everywhere(o).renderOrder = LAYER.brain + i;
      group.add(o);
    });
    const orbits = createBrainState(still);
    group.add(orbits.group);
    group.visible = false;
    return {
      group,
      uniforms,
      orbits,
      dispose: () => {
        orbits.dispose();
        lanes.dispose();
        uniforms.uSheet.value.dispose();
        objects.forEach(o => {
          o.geometry.dispose();
          o.material.dispose();
        });
      },
    };
  }, [still]);
  useEffect(() => dispose, [dispose]);

  const own = useRef({ sway: 0, beat: 0, build: 0, kick: 0, orbits: 0 });
  const v = useMemo(
    () => ({
      page: new THREE.Matrix4(),
      own: new THREE.Matrix4(),
      at: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      e: new THREE.Euler(0, 0, 0, 'XYZ'),
      scale: new THREE.Vector3(),
    }),
    []
  );

  useFrame(({ camera, size }, delta) => {
    const c = coreTracker.current;
    const p = progress.current;
    const alpha = c.alpha * opacities(p).brain;
    const s = own.current;
    const dt = Math.min(delta, 1 / 20);
    // it comes together once you are on your way, and is let go again after
    const wanted = p > 1.52 && p < 2.6 ? 1 : 0;
    s.build = still
      ? 1
      : THREE.MathUtils.clamp(s.build + (wanted ? dt / 3.4 : -dt / 1.2), 0, 1);
    group.visible = alpha > 0.01;
    if (!group.visible) return;
    const u = uniforms;

    const k = 1 - Math.exp(-dt * 3.2);
    const wake = [0, 0];
    const rouse = i =>
      wakes[i]?.forEach((w, n) => (wake[n] = Math.max(wake[n], w)));
    if (c.hover >= 0) rouse(c.hover);
    c.lit.forEach(rouse);
    if (c.side) wake[c.side < 0 ? 0 : 1] = 1;
    u.uWake.value.x += (wake[0] - u.uWake.value.x) * k;
    u.uWake.value.y += (wake[1] - u.uWake.value.y) * k;
    if (!still) {
      s.sway += dt;
      u.uTime.value += dt;
      // the left flows, the right goes by the clock
      u.uFlow.value += dt * (0.55 + 1.6 * c.activity + 1.4 * u.uWake.value.x);
      s.beat += dt * (0.55 + 1.2 * c.activity + 1.1 * u.uWake.value.y);
      const part = s.beat % 1;
      u.uTick.value = s.beat - part + THREE.MathUtils.smoothstep(part, 0.45, 1);
    }
    // out at once, back at leisure
    s.kick = c.kick && !still ? 1 : Math.max(0, s.kick - dt / 1.8);
    c.kick = false;
    u.uKick.value +=
      (s.kick * s.kick - u.uKick.value) * (1 - Math.exp(-dt * 9));
    u.uBuild.value = s.build;
    u.uOpen.value = still ? 0 : band(p, 2.02, 2.6);
    u.uAlpha.value = alpha;

    const unit = (2 * HALF) / size.height;
    const reach = TALL * Math.min(size.width, size.height);
    // once it is whole; they are out of the way when it opens
    const calm = s.build === 1 ? 1 : 0;
    s.orbits += (calm - s.orbits) * (1 - Math.exp(-dt * (calm ? 1.5 : 6)));
    orbits.step(dt, s.orbits * alpha * (1 - band(p, 2.02, 2.2)), reach, () =>
      sounds.note(0.025)
    );
    const lift = still ? 0 : Math.sin(s.sway * 0.9) * 2.5;
    // never its back: a drag turns it, and it leans against it
    const lean = (a, most) => most * Math.tanh(a / most);
    const yaw = Math.sin(s.sway * 0.31) * 0.2 + lean(c.ry, 0.75);
    const pitch = -0.12 + Math.sin(s.sway * 0.23) * 0.06 + lean(c.rx, 0.6);
    // how close it is, and so how big: the engine's camera
    const near = c.scale / c.fit;
    v.at
      .set(
        (c.x - size.width / 2) * unit,
        (size.height / 2 - c.y - lift) * unit,
        0
      )
      .divideScalar(near);
    v.at.z = PLANE - PLANE / near;
    v.q.setFromEuler(v.e.set(pitch, yaw, 0));
    v.own.compose(v.at, v.q, v.scale.setScalar(reach * unit));
    // a drag turns the brain, not what circles it: that would hit the nodes
    orbits.group.quaternion.copy(v.q).invert();
    group.matrix.multiplyMatrices(fromPage(camera, v.page), v.own);
    group.matrixWorldNeedsUpdate = true;
    u.uMouse.value.set(
      (c.mx - size.width / 2) * unit,
      (size.height / 2 - c.my) * unit,
      still ? 0 : reach * unit
    );
  });

  return <primitive object={group} />;
};

export default TwinBrain;
