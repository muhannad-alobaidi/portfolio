/* eslint-disable react/no-unknown-property */
/*
  The road of the jobs (road.js) and what stands beside it: a ground of dots, two
  cities made of lines, snow that turns to dust on the way south, and a small
  plane that takes you across. path.js says where it is all seen from.
*/
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LAYER, LIGHT, LIT, everywhere, fromPage } from '../world/page';
import { prefersReducedMotion } from '../../utils/device';
import { pathTracker } from './trackers';
import { FORK, GAP, TODAY, ground, smooth, spot } from './road';
import { cities } from './landmarks';

/* what all of it has in common: it fades far away and right in front of you, and
   the light gets warmer toward the south */
const COMMON = /* glsl */ `
uniform float uAlpha, uTime, uPx, uDim;
const vec3 COLD = vec3(0.42, 0.86, 1.0);
const vec3 WARM = vec3(1.0, 0.78, 0.52);
vec3 tone(float z) { return mix(COLD, WARM, smoothstep(15.0, 21.0, -z)); }
float seen(float deep) {
  return smoothstep(1.2, 3.6, deep) * (1.0 - smoothstep(16.0, 46.0, deep));
}`;

const LINES = {
  vert: /* glsl */ `${COMMON}
varying vec3 vC;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  vC = tone(position.z) * seen(-p.z) * uAlpha * uDim * 0.4;
}`,
  frag: /* glsl */ `${LIT}
varying vec3 vC;
void main() { gl_FragColor = lit(vC); }`,
};

const DOTS = {
  vert: /* glsl */ `${COMMON}
attribute vec3 aDot; // size, light, how fast it falls
varying vec3 vC;
void main() {
  vec3 q = position;
  float fall = aDot.z * uTime;
  if (aDot.z > 0.0) {
    float k = fract(q.y / 7.0 - fall);
    q.y = k * 7.0 - 0.6 - q.z * 0.085;
    q.x += sin(uTime * 0.5 + position.x * 9.0) * 0.35;
  }
  vec4 p = modelViewMatrix * vec4(q, 1.0);
  gl_Position = projectionMatrix * p;
  gl_PointSize = clamp(aDot.x * uPx / -p.z, 1.0, 5.0 * uPx / 400.0 + 2.0);
  vC = tone(position.z) * seen(-p.z) * aDot.y * uAlpha * uDim;
}`,
  frag: /* glsl */ `${LIT}
varying vec3 vC;
void main() {
  float d = length(gl_PointCoord - 0.5);
  gl_FragColor = lit(vC * smoothstep(0.5, 0.15, d));
}`,
};

const ROAD = {
  vert: /* glsl */ `${COMMON}
attribute vec3 aRoad; // across -1..1, along, how much of it there is
varying vec3 vRoad, vC;
void main() {
  vRoad = aRoad;
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  vC = tone(position.z) * seen(-p.z) * uAlpha * mix(uDim, 1.0, 0.4);
}`,
  frag: /* glsl */ `${COMMON}${LIT}
varying vec3 vRoad, vC;
void main() {
  float across = abs(vRoad.x);
  float aa = fwidth(vRoad.x) * 1.3;
  float edge = smoothstep(0.93 - aa, 0.95, across) * smoothstep(1.0, 0.99 - aa * 0.4, across);
  // light runs along it the way time does
  float run = pow(0.5 + 0.5 * sin(vRoad.y * 1.3 - uTime * 1.5), 14.0);
  float dash = smoothstep(0.42, 0.5, abs(fract(vRoad.y * 1.7) - 0.5) + 0.22);
  float body = 0.05 + 0.1 * (1.0 - across) + run * 0.3 * (1.0 - across * across);
  float whole = vRoad.z;
  float c = (body + edge * 0.75) * whole
    + dash * (1.0 - whole) * step(0.02, whole) * smoothstep(0.5, 0.2, across) * 0.55;
  gl_FragColor = lit(vC * c);
}`,
};

const GLOW = {
  vert: /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  frag: /* glsl */ `${LIT}
uniform vec3 uColor;
uniform float uStrong;
varying vec2 vUv;
void main() {
  float d = length((vUv - 0.5) * 2.0);
  gl_FragColor = lit(uColor * pow(max(0.0, 1.0 - d), 2.2) * uStrong);
}`,
};

const shared = {
  uAlpha: { value: 0 },
  uTime: { value: 0 },
  uPx: { value: 400 },
  uDim: { value: 1 },
};
const material = ({ vert, frag }, uniforms = shared) => {
  const m = new THREE.ShaderMaterial({
    ...LIGHT,
    depthTest: false,
    side: THREE.DoubleSide,
    vertexShader: vert,
    fragmentShader: frag,
  });
  m.uniforms = uniforms;
  return m;
};
const geometry = attributes => {
  const g = new THREE.BufferGeometry();
  Object.entries(attributes).forEach(([name, array]) =>
    g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(array), 3))
  );
  return g;
};

/* one strand of the road from a to b; `whole` 0..1 says where it is only dashes */
function strand(a, b, lane, whole) {
  const position = [];
  const aRoad = [];
  const index = [];
  const n = Math.ceil((b - a) * 5);
  for (let i = 0; i <= n; i++) {
    const s = a + ((b - a) * i) / n;
    const [x, y, z] = spot(s, lane);
    const [x2, , z2] = spot(s + 0.05, lane);
    const l = Math.hypot(x2 - x, z2 - z);
    const [nx, nz] = [-(z2 - z) / l, (x2 - x) / l];
    for (const e of [-1, 1]) {
      position.push(x + nx * e * 0.4, y, z + nz * e * 0.4);
      aRoad.push(e, s, whole(s));
    }
    if (i < n) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  const g = geometry({ position, aRoad });
  g.setIndex(index);
  return g;
}

function dots(lines) {
  const position = [];
  const aDot = [];
  for (let s = -9; s < 52; s += 0.62)
    for (let x = -20; x <= 20; x += 0.62) {
      const px = x + Math.sin(s * 7.3 + x * 3.1) * 0.2 + spot(s)[0];
      const ps = s + Math.sin(x * 5.7 + s) * 0.2;
      position.push(px, ground(px, ps), -ps);
      aDot.push(0.034, 0.62, 0);
    }
  // the corners of the cities shine a little more
  for (let i = 0; i < lines.length; i += 18) {
    position.push(lines[i], lines[i + 1], lines[i + 2]);
    aDot.push(0.03, 0.55, 0);
  }
  for (let i = 0; i < 900; i++) {
    const s = -4 + Math.random() * 44;
    const south = s > 17;
    if (south && i % 2) continue;
    position.push(spot(s)[0] + (Math.random() - 0.5) * 24, Math.random() * 7, -s);
    aDot.push(south ? 0.018 : 0.034, south ? 0.45 : 0.75, south ? 0.012 : 0.05 + Math.random() * 0.04);
  }
  return geometry({ position, aDot });
}

const PLANE_LINES = [
  [0, 0, -0.5, -0.34, 0.03, 0.3], [0, 0, -0.5, 0.34, 0.03, 0.3], [0, 0, -0.5, 0, -0.1, 0.26],
  [-0.34, 0.03, 0.3, 0, 0, 0.2], [0.34, 0.03, 0.3, 0, 0, 0.2], [0, -0.1, 0.26, 0, 0, 0.2], [0, 0, -0.5, 0, 0, 0.2],
].flat();

const glow = (color, strong) =>
  new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    material(GLOW, { uColor: { value: new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace) }, uStrong: { value: strong } })
  );

const make = () => {
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;
  group.visible = false;
  const lines = cities();
  const add = (o, order) => {
    o.renderOrder = LAYER.brain + order;
    group.add(everywhere(o));
    return o;
  };
  const sun = add(glow('#ffb877', 0), 0.5);
  sun.position.set(spot(56)[0] + 6, 5, -60);
  sun.scale.set(130, 24, 1);
  const north = add(glow('#2fb9d8', 0), 0.6);
  north.position.set(-6, 6, -44);
  north.scale.set(80, 24, 1);
  const road = material(ROAD);
  const ends = s => 1 - smooth(TODAY + 1, TODAY + 6, s);
  const starts = s => smooth(-9, -4, s);
  add(new THREE.Points(dots(lines), material(DOTS)), 1);
  add(new THREE.LineSegments(geometry({ position: lines }), material(LINES)), 2);
  add(
    new THREE.Mesh(
      strand(-9, FORK[0] + 0.4, 0, s => starts(s) * (1 - smooth(GAP[0], GAP[0] + 1, s) * 0.96)),
      road
    ),
    3
  );
  const back = s => 0.04 + 0.96 * smooth(GAP[1], GAP[1] + 1, s);
  // one job goes on, the other one makes room for the next
  add(new THREE.Mesh(strand(FORK[0], 40, -1, s => back(s) * ends(s)), road), 3);
  const change = s => 1 - 0.96 * smooth(22.8, 23.6, s) * (1 - smooth(24.6, 25.4, s));
  add(new THREE.Mesh(strand(FORK[0], 40, 1, s => back(s) * change(s) * ends(s)), road), 3);
  const plane = add(
    new THREE.LineSegments(
      geometry({ position: PLANE_LINES }),
      new THREE.LineBasicMaterial({ ...LIGHT, depthTest: false, color: '#ffffff' })
    ),
    4
  );
  return { group, plane, sun, north, page: new THREE.Matrix4() };
};

const calm = prefersReducedMotion();

const TimeRoad = () => {
  const scene = useMemo(make, []);
  useEffect(
    () => () =>
      scene.group.children.forEach(o => {
        o.geometry.dispose();
        o.material.dispose();
      }),
    [scene]
  );

  useFrame(({ camera, size, gl }, delta) => {
    const path = pathTracker.current;
    const { group, plane, sun, north, page } = scene;
    group.visible = !!path && path.alpha > 0.01;
    if (!group.visible) return;
    if (!calm) shared.uTime.value += Math.min(0.05, delta);
    shared.uAlpha.value = path.alpha;
    shared.uPx.value = (size.height / 2) * 1.303 * gl.getPixelRatio();
    shared.uDim.value = 1 - 0.72 * path.aside.v;

    const s = path.walk.v;
    const south = smooth(10, 24, s);
    sun.material.uniforms.uStrong.value = path.alpha * (0.04 + 0.2 * south);
    north.material.uniforms.uStrong.value = path.alpha * 0.2 * (1 - south);

    // it flies while you walk across, ahead of you and over the gap
    const u = (s - 12.3) / 7.2;
    const [x, y, z] = spot(12.5 + u * 10);
    plane.visible = u > 0.01 && u < 0.99;
    if (plane.visible) {
      const a = Math.sin(Math.PI * u);
      plane.position.set(x + 0.8, y + 0.9 + 1.9 * a, z);
      plane.rotation.set((0.5 - u) * 0.7, Math.cos(u * 3) * 0.2, 0.25 * Math.sin(u * 6), 'YXZ');
      plane.scale.setScalar(1.3);
      plane.material.opacity = 1;
      plane.material.color.setScalar(path.alpha * Math.min(1, a * 2.5));
    }

    group.matrix.multiplyMatrices(fromPage(camera, page), path.view);
    group.matrixWorldNeedsUpdate = true;
  });

  return <primitive object={scene.group} />;
};

export default TimeRoad;
