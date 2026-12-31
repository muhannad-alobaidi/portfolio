/* eslint-disable react/no-unknown-property */
/* eslint-disable react/prop-types */
/*
  The pictures of the projects, standing on their ring (ring.js says where). They
  are put together out of small blocks, the nearest first, whenever you come to
  look at them. A nerve runs to each one from the hub over the ring; the parts of
  one product share theirs until shortly before they are there.
*/
import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { LAYER, LIGHT, LIT, PLANE, everywhere, fromPage } from '../world/page';
import { prefersReducedMotion } from '../../utils/device';
import { ringTracker } from './trackers';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform vec2 uCrop;
uniform float uAspect, uRound, uAlpha, uLight, uHot, uBuilt;
varying vec2 vUv;
const vec3 NEON = vec3(0.294, 0.91, 1.0);
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  // a rounded sheet; everything measured in its height
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  vec2 q = abs(p) - vec2(uAspect, 1.0) * 0.5 + uRound;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRound;
  float aa = fwidth(d);
  float sheet = 1.0 - smoothstep(-aa, 0.0, d);

  // blocks fall into place from the bottom up
  vec2 cells = floor(vec2(uAspect, 1.0) * 22.0);
  vec2 cell = floor(vUv * cells);
  float turn = hash(cell) * 0.5 + (cell.y / cells.y) * 0.4;
  float in_ = smoothstep(turn, turn + 0.1, uBuilt);
  float fresh = in_ * (1.0 - smoothstep(turn + 0.05, turn + 0.3, uBuilt));

  vec2 uv = vec2((vUv.x - 0.5) * uCrop.x + 0.5, 1.0 - (1.0 - vUv.y) * uCrop.y);
  vec3 c = texture2D(uMap, uv).rgb;
  c = mix(vec3(0.008, 0.035, 0.055), c, uLight);
  c = mix(c, NEON, fresh * 0.75);
  float rim = smoothstep(-3.0 * aa, -aa, d);
  c = mix(c, NEON, rim * (0.22 + 0.7 * uHot) * (0.3 + 0.7 * uLight));
  gl_FragColor = vec4(c, sheet * in_ * uAlpha);
}`;

/* A ribbon that faces you, bent in its shader: over the hub's side, then down. */
const NERVE = {
  vert: /* glsl */ `
#define PLANE ${PLANE.toFixed(4)}
attribute vec2 aAt; // along 0..1, side -1..1
uniform vec3 uHub, uStem, uEnd; // uStem: where the product as a whole is
uniform float uSeed, uTime, uWide, uPx;
varying vec2 vAt;
vec3 way(float u) {
  vec3 bend = vec3(mix(uHub.x, uStem.x, 0.72), 0.0, mix(uHub.z, uStem.z, 0.62));
  bend.y = uHub.y * (PLANE - bend.z) / (PLANE - uHub.z); // seen as high as the hub, however near
  float v = 1.0 - u;
  vec3 p = v * v * uHub + 2.0 * u * v * bend + u * u * uStem;
  // nothing alive grows straight
  float loose = sin(3.1416 * u) * smoothstep(0.2, 0.7, u) * length(uStem - uHub) * 0.015;
  p.x += loose * (sin(u * 9.0 + uSeed) + 0.5 * sin(u * 21.0 + uSeed * 2.7) + 0.4 * sin(uTime * 0.5 + uSeed + u * 3.0));
  p.y += loose * (sin(u * 7.0 + uSeed * 1.9) + 0.4 * sin(u * 17.0 + uSeed));
  return p + (uEnd - uStem) * smoothstep(0.5, 1.0, u);
}
void main() {
  vAt = aAt;
  vec4 a = modelViewMatrix * vec4(way(aAt.x), 1.0);
  vec4 b = modelViewMatrix * vec4(way(aAt.x + 0.01), 1.0);
  a.z = min(a.z, -0.2);
  b.z = min(b.z, -0.2);
  vec2 along = normalize(b.xy / -b.z - a.xy / -a.z + vec2(1e-6, 0.0));
  // thick at the hub, and wide enough for its glow even far away
  float wide = max(uWide * (1.0 + 1.3 * exp(-aAt.x * 9.0)), 3.0 * -a.z / uPx);
  a.xy += vec2(-along.y, along.x) * aAt.y * wide;
  gl_Position = projectionMatrix * a;
}`,
  frag: /* glsl */ `${LIT}
uniform float uAlpha, uHot, uGrow, uShare, uSeed, uTime;
varying vec2 vAt;
void main() {
  float d = abs(vAt.y);
  float u = vAt.x;
  float core = exp(-d * d * 22.0) + 0.16 * (1.0 - d) * (1.0 - d);
  float there = smoothstep(uGrow, uGrow - 0.06, u);
  float tip = there * smoothstep(uGrow - 0.14, uGrow, u) * (1.0 - smoothstep(1.0, 1.1, uGrow));
  float run = pow(0.5 + 0.5 * cos(6.2832 * (u - uTime * 0.13 + uSeed * 0.31)), 70.0);
  float end = smoothstep(0.93, 1.0, u);
  float share = mix(uShare, 1.0, smoothstep(0.55, 0.8, u));
  vec3 c = vec3(0.29, 0.8, 1.0) * (0.5 + 0.35 * uHot);
  c += vec3(0.7, 0.95, 1.0) * (run * (0.7 + 0.5 * uHot) + tip * 1.2 + end * 0.45);
  gl_FragColor = lit(c * core * there * share * uAlpha);
}`,
};

const BITS = 56;
const ribbon = () => {
  const at = [];
  const index = [];
  for (let i = 0; i <= BITS; i++) {
    at.push(i / BITS, -1, i / BITS, 1);
    if (i < BITS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((at.length / 2) * 3), 3));
  g.setAttribute('aAt', new THREE.BufferAttribute(new Float32Array(at), 2));
  g.setIndex(index);
  return g;
};

const nerve = (geometry, clock) => {
  const mesh = everywhere(
    new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        ...LIGHT,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        depthTest: false,
        vertexShader: NERVE.vert,
        fragmentShader: NERVE.frag,
      })
    )
  );
  mesh.material.uniforms = {
    uHub: { value: new THREE.Vector3() },
    uStem: { value: new THREE.Vector3() },
    uEnd: { value: new THREE.Vector3() },
    uSeed: { value: 0 },
    uWide: { value: 0.036 },
    uShare: { value: 1 },
    uAlpha: { value: 0 },
    uHot: { value: 0 },
    ...clock,
  };
  mesh.visible = false;
  return mesh;
};

const calm = prefersReducedMotion();

const make = leaf => {
  const tall = leaf.project.type === 'mobile';
  const mesh = everywhere(
    new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uMap: { value: null },
          uCrop: { value: new THREE.Vector2(1, 1) },
          uAspect: { value: 1 },
          uRound: { value: tall ? 0.055 : 0.035 },
          uAlpha: { value: 0 },
          uLight: { value: 1 },
          uHot: { value: 0 },
          uBuilt: { value: 0 },
        },
      })
    )
  );
  mesh.visible = false;
  return { mesh, src: leaf.project.image, map: null, built: 0 };
};

const ProjectRing = ({ leaves, progress }) => {
  const gl = useThree(s => s.gl);
  const ring = useMemo(() => {
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    const sheets = leaves.map(make);
    const clock = { uTime: { value: 0 }, uGrow: { value: 0 }, uPx: { value: 400 } };
    const line = ribbon();
    sheets.forEach(s => {
      s.nerve = nerve(line, clock);
      group.add(s.nerve, s.mesh);
    });
    return { group, sheets, clock, page: new THREE.Matrix4(), order: [], loading: false };
  }, [leaves]);

  useEffect(
    () => () =>
      ring.sheets.forEach(({ mesh, map, nerve }) => {
        nerve.geometry.dispose();
        nerve.material.dispose();
        mesh.geometry.dispose();
        mesh.material.dispose();
        map?.dispose();
      }),
    [ring]
  );

  // one after the other, so that no frame has to take more than one
  const load = async () => {
    ring.loading = true;
    const loader = new THREE.TextureLoader();
    for (const s of ring.sheets) {
      try {
        const map = await loader.loadAsync(s.src);
        const { width, height } = map.image;
        await map.image.decode?.();
        map.anisotropy = 8;
        gl.initTexture(map);
        s.map = map;
        const u = s.mesh.material.uniforms;
        u.uMap.value = map;
        s.real = width / height;
      } catch {
        // that one stays away
      }
      await new Promise(done => setTimeout(done, 60));
    }
  };

  useFrame(({ camera, size, gl }, delta) => {
    if (!ring.loading && progress.current > 1.6 && progress.current < 2.5) load();
    const r = ringTracker.current;
    const on = !!r && r.alpha > 0.01;
    ring.group.visible = on;
    if (!on) {
      ring.sheets.forEach(s => (s.built = 0));
      ring.clock.uGrow.value = 0;
      return;
    }
    const dt = Math.min(0.05, delta);
    const { uTime, uGrow, uPx } = ring.clock;
    if (!calm) uTime.value += dt;
    if (r.alpha > 0.25) uGrow.value = calm ? 1.2 : Math.min(1.2, uGrow.value + dt * 0.75);
    uPx.value = (size.height / 2) * 1.303 * gl.getPixelRatio();
    ring.sheets.forEach((s, i) => {
      const p = r.panels[i];
      const { mesh } = s;
      if (s.map && r.alpha > 0.35 + Math.min(0.5, p.far * 0.12))
        s.built = Math.min(1.25, s.built + dt * 0.95);
      mesh.visible = !!s.map && p.alpha > 0.01 && s.built > 0;
      if (!mesh.visible) return;
      mesh.position.set(p.x, p.y, p.z);
      mesh.rotation.y = p.yaw;
      mesh.scale.set(p.w, p.h, 1);
      const u = mesh.material.uniforms;
      u.uAspect.value = p.aspect;
      // filled from the top, whatever shape the picture has
      u.uCrop.value.set(Math.min(1, p.aspect / s.real), Math.min(1, s.real / p.aspect));
      u.uAlpha.value = p.alpha;
      u.uLight.value = p.light;
      u.uHot.value = p.hot.v;
      u.uBuilt.value = s.built;
    });
    ring.sheets.forEach(({ nerve }, i) => {
      const p = r.panels[i];
      const { items } = r.slots[p.slot];
      const u = nerve.material.uniforms;
      u.uAlpha.value = r.nerves * p.alpha * (0.3 + 0.7 * p.light);
      nerve.visible = u.uAlpha.value > 0.01;
      if (!nerve.visible) return;
      const lead = p.out.v > 0.001 ? p : r.panels[items[0]];
      u.uHub.value.set(...r.hub);
      u.uStem.value.set(lead.x, lead.y + lead.h / 2, lead.z);
      u.uEnd.value.set(p.x, p.y + p.h / 2, p.z);
      u.uSeed.value = p.slot * 2.4;
      u.uShare.value = 1 / items.length + (1 - 1 / items.length) * p.out.v;
      u.uHot.value = Math.max(p.hot.v, 1 - Math.min(1, p.far));
    });
    ring.order = r.panels.map((p, i) => i).sort((a, b) => r.panels[a].z - r.panels[b].z);
    ring.order.forEach((i, k) => {
      const at = LAYER.brain + 6 + (3 * k) / ring.order.length;
      ring.sheets[i].mesh.renderOrder = at;
      ring.sheets[i].nerve.renderOrder = at - 0.001; // behind its picture, over those further away
    });
    ring.group.matrix.copy(fromPage(camera, ring.page));
    ring.group.matrixWorldNeedsUpdate = true;
  });

  return <primitive object={ring.group} />;
};

export default ProjectRing;
