/* eslint-disable react/no-unknown-property */
/* eslint-disable react/prop-types */
/*
  The pictures of the projects, standing on their ring (ring.js says where). They
  are put together out of small blocks, the nearest first, whenever you come to
  look at them.
*/
import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { LAYER, everywhere, fromPage } from '../world/page';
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
    sheets.forEach(s => group.add(s.mesh));
    return { group, sheets, page: new THREE.Matrix4(), order: [], loading: false };
  }, [leaves]);

  useEffect(
    () => () =>
      ring.sheets.forEach(({ mesh, map }) => {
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

  useFrame(({ camera }, delta) => {
    if (!ring.loading && progress.current > 1.6 && progress.current < 2.5) load();
    const r = ringTracker.current;
    const on = !!r && r.alpha > 0.01;
    ring.group.visible = on;
    if (!on) {
      ring.sheets.forEach(s => (s.built = 0));
      return;
    }
    const dt = Math.min(0.05, delta);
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
    ring.order = r.panels.map((p, i) => i).sort((a, b) => r.panels[a].z - r.panels[b].z);
    ring.order.forEach((i, k) => {
      ring.sheets[i].mesh.renderOrder = LAYER.brain + 6 + (3 * k) / ring.order.length;
    });
    ring.group.matrix.copy(fromPage(camera, ring.page));
    ring.group.matrixWorldNeedsUpdate = true;
  });

  return <primitive object={ring.group} />;
};

export default ProjectRing;
