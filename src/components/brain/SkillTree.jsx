/* eslint-disable react/no-unknown-property */
/*
  The tree of the skills (tree.js): a strand of light for every group. They rise
  from the root wound round each other, part at the limbs, and each one ends under
  its constellation, which stars.js draws. A ground of dots and some dust show how
  deep it all is.
*/
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LAYER, LIGHT, LIT, everywhere, fromPage } from '../world/page';
import { prefersReducedMotion } from '../../utils/device';
import { starsTracker } from './trackers';

const MOST = 12; // groups

const STRAND = {
  vert: /* glsl */ `
attribute vec3 aStrand; // along 0..1, which one, how much of a bundle it still is
attribute vec3 aColor;
uniform float uHot[${MOST}];
varying vec3 vC, vN, vP;
varying float vAlong, vHot, vPhase;
void main() {
  vAlong = aStrand.x;
  vHot = uHot[int(aStrand.y + 0.5)];
  vPhase = aStrand.y * 0.37;
  vC = aColor;
  vec4 p = modelViewMatrix * vec4(position + normal * 0.012 * vHot, 1.0);
  vN = normalMatrix * normal;
  vP = p.xyz;
  gl_Position = projectionMatrix * p;
}`,
  frag: /* glsl */ `${LIT}
uniform float uAlpha, uTime, uGrow;
varying vec3 vC, vN, vP;
varying float vAlong, vHot, vPhase;
void main() {
  float there = smoothstep(uGrow, uGrow - 0.05, vAlong);
  float tip = there * smoothstep(uGrow - 0.12, uGrow, vAlong) * (1.0 - smoothstep(0.95, 1.05, uGrow));
  // glass: the rim shines, the middle lets you through
  float face = abs(dot(normalize(vN), normalize(vP)));
  float body = 0.2 + 0.75 * pow(1.0 - face, 1.6) + 0.25 * pow(face, 12.0);
  float run = pow(0.5 + 0.5 * cos(6.2832 * (vAlong * 1.5 - uTime * 0.16 + vPhase)), 40.0);
  float far = mix(0.5, 1.0, smoothstep(8.0, 4.0, -vP.z));
  vec3 c = mix(vC, vec3(1.0, 0.8, 0.5), vHot * 0.75);
  c = c * body * (0.62 + 0.6 * vHot) + mix(c, vec3(1.0), 0.5) * (run * 0.75 + tip * 1.4);
  gl_FragColor = lit(c * there * far * smoothstep(1.0, 0.9, vAlong) * uAlpha);
}`,
};

const DOTS = {
  vert: /* glsl */ `
attribute vec2 aDot; // size, light; on the ground if the light is below 0
uniform float uAlpha, uTime, uPx, uGrow;
uniform vec3 uRoot;
varying vec3 vC;
void main() {
  vec3 q = position;
  float light = aDot.y;
  if (light < 0.0) {
    // rings go out from where it grows
    float r = length(q.xz - uRoot.xz);
    float ring = pow(0.5 + 0.5 * cos(r * 1.5 - uTime * 0.9), 10.0);
    light = -light * (0.5 + 1.5 * ring * exp(-r * 0.16)) * smoothstep(uGrow * 26.0, uGrow * 26.0 - 5.0, r);
    q.y += 0.05 * sin(r * 1.5 - uTime * 0.9);
  } else {
    q.y += 0.25 * sin(uTime * 0.16 + q.x * 3.0);
    q.x += 0.2 * sin(uTime * 0.12 + q.z * 2.0);
  }
  vec4 p = modelViewMatrix * vec4(q, 1.0);
  gl_Position = projectionMatrix * p;
  gl_PointSize = clamp(aDot.x * uPx / -p.z, 1.0, uPx / 90.0);
  vC = vec3(0.4, 0.86, 1.0) * light * uAlpha
    * smoothstep(1.0, 2.6, -p.z) * (1.0 - smoothstep(9.0, 22.0, -p.z));
}`,
  frag: /* glsl */ `${LIT}
varying vec3 vC;
void main() { gl_FragColor = lit(vC * smoothstep(0.5, 0.12, length(gl_PointCoord - 0.5))); }`,
};

const FLOOR = -2.75;
const ALONG = 90;
const ROUND = 7;

/* all the strands of a tree in one geometry */
function strands(ways) {
  const position = [];
  const normal = [];
  const aStrand = [];
  const aColor = [];
  const index = [];
  const p = new THREE.Vector3();
  ways.forEach(({ way, tint, limb }, n) => {
    const curve = new THREE.CatmullRomCurve3(way.map(v => new THREE.Vector3(...v)), false, 'centripetal');
    const parts = curve.getLengths(200);
    const whole = parts[200];
    // the limb is the third point of the way
    const apart = parts[Math.round((2 / (way.length - 1)) * 200)] / whole;
    const line = [];
    for (let i = 0; i <= ALONG; i++) {
      const u = i / ALONG;
      const b = 1 - THREE.MathUtils.smoothstep(u, apart * 0.75, apart + 0.3 * (1 - apart));
      const turn = n * 2.4 + u * whole * 1.5 * (limb ? 1 : -1);
      const wide = 0.085 * b * (0.35 + 0.65 * Math.min(1, u * 12));
      curve.getPointAt(u, p);
      line.push(new THREE.Vector3(p.x + Math.cos(turn) * wide, p.y + Math.sin(turn) * wide * 0.7, p.z + Math.sin(turn) * wide));
    }
    const strand = new THREE.CatmullRomCurve3(line);
    const { normals, binormals } = strand.computeFrenetFrames(ALONG, false);
    for (let i = 0; i <= ALONG; i++) {
      const u = i / ALONG;
      const r = (0.026 - 0.014 * u) * (1 - THREE.MathUtils.smoothstep(u, 0.86, 1) ** 2);
      const first = position.length / 3;
      strand.getPointAt(u, p);
      for (let k = 0; k < ROUND; k++) {
        const a = (k / ROUND) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const [x, y, z] = ['x', 'y', 'z'].map(d => normals[i][d] * c + binormals[i][d] * s);
        position.push(p.x + x * r, p.y + y * r, p.z + z * r);
        normal.push(x, y, z);
        aStrand.push(u, n, 0);
        aColor.push(...tint);
        if (i < ALONG) {
          const l = (k + 1) % ROUND;
          index.push(first + k, first + ROUND + k, first + l, first + l, first + ROUND + k, first + ROUND + l);
        }
      }
    }
  });
  const g = new THREE.BufferGeometry();
  Object.entries({ position, normal, aStrand, aColor }).forEach(([name, array]) =>
    g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(array), 3))
  );
  g.setIndex(index);
  return g;
}

function dots() {
  const position = [];
  const aDot = [];
  for (let z = 3; z > -16; z -= 0.42)
    for (let x = -15; x <= 15; x += 0.42) {
      position.push(x + 0.12 * Math.sin(z * 9 + x * 4), FLOOR, z + 0.12 * Math.sin(x * 7));
      aDot.push(0.036, -1);
    }
  for (let i = 0; i < 420; i++) {
    position.push((Math.random() - 0.5) * 20, FLOOR + Math.random() * 7.5, 2.5 - Math.random() * 13);
    aDot.push(0.014 + Math.random() * 0.02, 0.2 + Math.random() * 0.45);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('aDot', new THREE.BufferAttribute(new Float32Array(aDot), 2));
  return g;
}

const make = () => {
  const uniforms = {
    uAlpha: { value: 0 },
    uTime: { value: 0 },
    uGrow: { value: 0 },
    uPx: { value: 400 },
    uRoot: { value: new THREE.Vector3() },
    uHot: { value: new Array(MOST).fill(0) },
  };
  const material = ({ vert, frag }) => {
    const m = new THREE.ShaderMaterial({ ...LIGHT, depthTest: false, vertexShader: vert, fragmentShader: frag });
    m.uniforms = uniforms;
    return m;
  };
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;
  group.visible = false;
  const floor = everywhere(new THREE.Points(dots(), material(DOTS)));
  const tree = everywhere(new THREE.Mesh(new THREE.BufferGeometry(), material(STRAND)));
  floor.renderOrder = LAYER.brain + 1;
  tree.renderOrder = LAYER.brain + 2;
  group.add(floor, tree);
  return { group, tree, uniforms, plan: null, page: new THREE.Matrix4() };
};

const calm = prefersReducedMotion();

const SkillTree = () => {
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
    const stars = starsTracker.current;
    const { group, tree, uniforms, page } = scene;
    group.visible = !!stars?.plan && stars.alpha > 0.01;
    if (!group.visible) return;
    if (scene.plan !== stars.plan) {
      scene.plan = stars.plan;
      tree.geometry.dispose();
      tree.geometry = strands(stars.ways);
      uniforms.uRoot.value.set(...stars.ways[0].way[0]);
    }
    if (!calm) uniforms.uTime.value += Math.min(0.05, delta);
    uniforms.uAlpha.value = stars.alpha * (1 - 0.92 * stars.aside.v);
    uniforms.uGrow.value = stars.grown * 1.06;
    uniforms.uPx.value = (size.height / 2) * 1.303 * gl.getPixelRatio();
    stars.panels.forEach((p, i) => (uniforms.uHot.value[i] = p.hot.v));
    group.matrix.multiplyMatrices(fromPage(camera, page), stars.view);
    group.matrixWorldNeedsUpdate = true;
  });

  return <primitive object={scene.group} />;
};

export default SkillTree;
