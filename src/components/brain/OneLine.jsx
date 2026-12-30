/* eslint-disable react/no-unknown-property */
/*
  The line in About (self.js says where, figures.js what). There is only ever one:
  to draw something else it leaves the old figure at its end, takes a turn through
  the room toward you, and writes the new one, while its tail follows and wipes out
  the old. Called away halfway, it goes on from whatever is drawn by then.
*/
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { prefersReducedMotion } from '../../utils/device';
import { sounds } from '../../utils/sound';
import { LAYER, LIGHT, LIT, everywhere, fromPage } from '../world/page';
import { STEP, figure } from './figures';
import { selfTracker } from './trackers';

const MOST = 9000; // points
const TAKES = 3.1; // seconds from one figure to the next
const HALO = 11; // px either side

const VERT = /* glsl */ `
attribute vec3 aAlong; // which way it goes
attribute vec2 aInk;   // how far along, how hard the pen is pressed
attribute float aSide;
uniform vec3 uMouse;
uniform float uWide, uTime, uBack;
varying float vSide, vAt, vInk, vDeep;
void main() {
  vec3 p = position;
  // a string: it gives way to the cursor, and is never quite still
  vec2 d = p.xy - uMouse.xy;
  p.xy += normalize(d + 1e-4) * exp(-dot(d, d) * 3.5) * uMouse.z * 0.17;
  p.z += exp(-dot(d, d) * 2.0) * uMouse.z * 0.35 + 0.05 * sin(aInk.x * 0.5 - uTime * 0.8);
  p.z -= uBack;
  vec4 at = modelViewMatrix * vec4(p, 1.0);
  vec3 along = (modelViewMatrix * vec4(aAlong, 0.0)).xyz;
  vec3 side = normalize(cross(along, at.xyz) + vec3(1e-6, 0.0, 0.0));
  at.xyz += side * aSide * uWide * length(modelViewMatrix[0].xyz);
  gl_Position = projectionMatrix * at;
  vSide = aSide;
  vAt = aInk.x;
  vInk = aInk.y;
  vDeep = -at.z;
}`;
const FRAG = /* glsl */ `${LIT}
uniform float uTail, uHead, uAlpha, uTime, uBusy, uBack, uPx;
varying float vSide, vAt, vInk, vDeep;
void main() {
  if (vAt < uTail || vAt > uHead) discard;
  float d = abs(vSide) * uPx; // px from the middle
  float thick = 0.55 + 0.85 * vInk;
  float ink = 1.0 - smoothstep(thick - 0.45, thick + 0.75, d);
  float halo = pow(max(0.0, 1.0 - abs(vSide)), 3.0);
  // light runs along it; where it is being written it is hot
  float run = pow(0.5 + 0.5 * cos(vAt * 0.42 - uTime * 0.9), 60.0);
  float tip = exp((vAt - uHead) * 2.6) * uBusy;
  vec3 c = mix(vec3(0.72, 0.95, 1.0), vec3(1.0), run);
  c = mix(c, vec3(1.0, 0.86, 0.62), tip);
  vec3 glow = mix(vec3(0.1, 0.55, 0.7), vec3(1.0, 0.55, 0.18), tip);
  float near = smoothstep(8.0, 3.4, vDeep);
  float ends = smoothstep(uTail, uTail + 0.35, vAt) * smoothstep(uHead, uHead - 0.05, vAt);
  vec3 all = c * ink * (0.82 + 0.3 * run) + glow * halo * (0.3 + 0.5 * run + 1.1 * tip);
  // what it leaves in the room behind it, weaker the deeper
  if (uBack > 0.0) all = vec3(0.08, 0.36, 0.46) * halo * 0.5 * exp(-uBack * 0.55);
  gl_FragColor = lit(all * ends * uAlpha * (0.45 + 0.55 * near));
}`;

const make = () => {
  const geometry = new THREE.BufferGeometry();
  const add = (name, size) => {
    const a = new THREE.BufferAttribute(new Float32Array(MOST * 2 * size), size);
    a.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a.array;
  };
  const arrays = {
    position: add('position', 3),
    aAlong: add('aAlong', 3),
    aInk: add('aInk', 2),
    aSide: add('aSide', 1),
  };
  const index = [];
  for (let i = 0; i < MOST; i++) {
    arrays.aSide[i * 2] = -1;
    arrays.aSide[i * 2 + 1] = 1;
    if (i < MOST - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const uniforms = Object.fromEntries(
    ['uTail', 'uHead', 'uAlpha', 'uTime', 'uBusy', 'uWide', 'uPx'].map(n => [n, { value: 0 }])
  );
  uniforms.uMouse = { value: new THREE.Vector3(9, 9, 0) };
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;
  group.visible = false;
  [2.7, 1.8, 0.9, 0].forEach((back, i) => {
    const mesh = everywhere(
      new THREE.Mesh(
        geometry,
        new THREE.ShaderMaterial({
          ...LIGHT,
          // where it turns back or crosses itself it is no brighter
          blendEquation: THREE.MaxEquation,
          depthTest: false,
          side: THREE.DoubleSide,
          vertexShader: VERT,
          fragmentShader: FRAG,
          uniforms: { ...uniforms, uBack: { value: back } },
        })
      )
    );
    mesh.renderOrder = LAYER.brain + 1 + i;
    group.add(mesh);
  });
  return {
    group,
    geometry,
    arrays,
    uniforms,
    page: new THREE.Matrix4(),
    points: [],
    draws: null,
    from: 0, // how much of `points` is the old figure
    onto: 0, // and where the new one starts
    p: 1,
  };
};

/* a turn through the room, from the end of one figure to the start of the next */
const passage = (a, b) => {
  const way = (list, i, j) => new THREE.Vector3().fromArray(list[i]).sub(new THREE.Vector3().fromArray(list[j])).normalize();
  const start = new THREE.Vector3().fromArray(a[a.length - 1]);
  const end = new THREE.Vector3().fromArray(b[0]);
  const out = way(a, a.length - 1, Math.max(0, a.length - 6));
  const into = way(b, Math.min(5, b.length - 1), 0);
  const curve = new THREE.CubicBezierCurve3(
    start,
    start.clone().addScaledVector(out, 1.5).add(new THREE.Vector3(0.2, 0.8, 1.4)),
    end.clone().addScaledVector(into, -1.5).add(new THREE.Vector3(-0.2, -0.6, 1.2)),
    end
  );
  const n = Math.max(8, Math.round(curve.getLength() / STEP));
  return curve.getSpacedPoints(n).slice(1, -1).map(v => v.toArray());
};

/* where it comes in from the first time: out of the dark, below */
const START = [[-4.6, -3.4, -2.2], [-4.5, -3.3, -2.1]];

function redraw(line, key) {
  const { points, arrays, geometry, uniforms: u } = line;
  const seen = points.slice(
    Math.max(0, Math.floor(u.uTail.value / STEP)),
    Math.ceil(u.uHead.value / STEP) + 1
  );
  const old = seen.length > 8 ? seen : START;
  const next = figure(key);
  line.points = [...old, ...passage(old, next), ...next].slice(0, MOST);
  line.from = (old.length - 1) * STEP;
  line.onto = (line.points.length - next.length) * STEP;
  line.p = 0;
  line.draws = key;
  const all = line.points;
  all.forEach((p, i) => {
    const [a, b] = [all[Math.max(0, i - 1)], all[Math.min(all.length - 1, i + 1)]];
    const along = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const long = Math.hypot(...along) || 1;
    // like a nib: heavier on the way down
    const ink = 0.55 - (0.45 * along[1]) / long;
    for (const s of [0, 1]) {
      arrays.position.set(p, (i * 2 + s) * 3);
      arrays.aAlong.set(along.map(v => v / long), (i * 2 + s) * 3);
      arrays.aInk.set([i * STEP, ink], (i * 2 + s) * 2);
    }
  });
  for (const name of ['position', 'aAlong', 'aInk']) geometry.attributes[name].needsUpdate = true;
  geometry.setDrawRange(0, (all.length - 1) * 6);
}

const calm = prefersReducedMotion();
const { smootherstep, lerp } = THREE.MathUtils;

const OneLine = () => {
  const line = useMemo(make, []);
  useEffect(
    () => () => {
      line.geometry.dispose();
      line.group.children.forEach(o => o.material.dispose());
    },
    [line]
  );

  useFrame(({ camera }, delta) => {
    const self = selfTracker.current;
    const { group, uniforms: u, page } = line;
    group.visible = !!self && self.alpha > 0.01;
    if (!group.visible) {
      line.draws = null;
      line.points = [];
      line.geometry.setDrawRange(0, 0);
      u.uTail.value = u.uHead.value = 0;
      return;
    }
    const dt = Math.min(0.05, delta);
    if (self.alpha > 0.4 && line.draws !== self.draws) {
      redraw(line, self.draws);
      if (!calm) sounds.rustle(1.5, 0.03);
    }
    const before = line.p;
    line.p = calm ? 1 : Math.min(1, line.p + dt / TAKES);
    if (before < 1 && line.p === 1 && !calm) sounds.tap();
    // the head is off at once, the tail lets go a little later
    const end = Math.max(0, line.points.length - 1) * STEP;
    u.uHead.value = lerp(line.from, end + 0.06, smootherstep(line.p, -0.12, 1));
    u.uTail.value = lerp(0, line.onto - 0.35, smootherstep(line.p, 0.04, 0.86));
    if (line.p === 0) u.uHead.value = line.from;
    u.uBusy.value = Math.min(1, (1 - line.p) * 6);
    if (!calm) u.uTime.value += dt;
    u.uAlpha.value = self.alpha;
    u.uPx.value = HALO;
    u.uWide.value = HALO / self.unit;
    u.uMouse.value.copy(self.cursor);
    group.matrix.multiplyMatrices(fromPage(camera, page), self.view);
    group.matrixWorldNeedsUpdate = true;
  });

  return <primitive object={line.group} />;
};

export default OneLine;
