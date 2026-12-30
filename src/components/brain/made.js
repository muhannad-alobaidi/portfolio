/*
  What the things in the brain are made of (ContactThings.jsx, StudyThings.jsx):
  the material, the light they stand in, and a few ways to cut a shape.
*/
import * as THREE from 'three';
import { LAYER, LIGHT, LIT, everywhere } from '../world/page';

/* glass and metal in a studio of their own: lamps that only they reflect */
const VERT = /* glsl */ `
uniform float uMirror;
varying vec3 vN, vP;
varying vec2 vUv;
varying float vHigh;
void main() {
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vN = normalMatrix * normal;
  vP = at.xyz;
  vUv = uv;
  vHigh = position.y;
  gl_Position = projectionMatrix * at;
  // a reflection is behind all there is, or it would hide the robot
  if (uMirror > 0.0) gl_Position.z = mix(gl_Position.w, gl_Position.z, 0.02);
}`;
const FRAG = /* glsl */ `
uniform vec3 uBase, uTop;
uniform float uAlpha, uLight, uGlow, uHot, uGloss, uMetal, uMapped, uFloor, uMirror;
uniform sampler2D uMap;
varying vec3 vN, vP;
varying vec2 vUv;
varying float vHigh;
// a lamp with straight edges, as big as size, seen in direction r
float lamp(vec3 r, vec3 to, vec2 size, float soft) {
  vec3 d = normalize(to);
  float k = dot(r, d);
  if (k < 0.05) return 0.0;
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.01), d));
  vec2 p = abs(vec2(dot(r, side), dot(r, cross(d, side))) / k) - size;
  return smoothstep(soft, -soft, p.x) * smoothstep(soft, -soft, p.y);
}
vec3 studio(vec3 r) {
  vec3 c = mix(vec3(0.006, 0.02, 0.03), vec3(0.05, 0.15, 0.21), smoothstep(-0.5, 1.0, r.y));
  c += vec3(0.86, 0.97, 1.0) * 1.5 * lamp(r, vec3(-0.3, 0.62, 0.75), vec2(0.62, 0.17), 0.07);
  c += vec3(0.2, 0.85, 1.0) * 1.5 * lamp(r, vec3(-0.95, 0.1, 0.28), vec2(0.16, 0.9), 0.1);
  c += vec3(0.42, 0.5, 1.0) * 1.2 * lamp(r, vec3(0.93, 0.05, 0.3), vec2(0.13, 0.8), 0.1);
  c += vec3(0.4, 0.8, 1.0) * 0.35 * lamp(r, vec3(0.35, -0.55, 0.8), vec2(0.5, 0.1), 0.12);
  return c;
}
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(-vP);
  if (dot(n, v) < 0.0) n = -n;
  vec3 paint = mix(uBase, uTop, smoothstep(-0.9, 0.9, vHigh));
  vec3 base = mix(paint, texture2D(uMap, vUv).rgb, uMapped);
  float nv = max(0.0, dot(n, v));
  float day = 0.5 + 0.5 * dot(n, normalize(vec3(-0.45, 0.75, 0.6)));
  vec3 seen = studio(reflect(-v, n));
  float edge = pow(1.0 - nv, 4.0);
  vec3 c = base * mix(0.24 + 0.95 * day * day, 0.12, uMetal);
  c = mix(c, base, uGlow);
  c += seen * mix(vec3(0.13 + 0.87 * edge), base * 1.25, uMetal) * uGloss;
  c += vec3(0.29, 0.91, 1.0) * edge * (0.12 + 0.4 * uHot) * (1.0 - uGlow);
  float a = uAlpha;
  // what the floor gives back fades with the depth
  if (uMirror > 0.0) {
    if (vP.y > uFloor) discard;
    a *= uMirror * 0.42 * exp((vP.y - uFloor) * 2.0);
  }
  gl_FragColor = vec4(clamp(c * uLight, 0.0, 1.0), a);
}`;
export const GLOW_FRAG = /* glsl */ `${LIT}
uniform float uAlpha;
uniform vec3 uBase;
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  gl_FragColor = lit(uBase * pow(max(0.0, 1.0 - d), 2.2) * uAlpha);
}`;
const FLAT_FRAG = /* glsl */ `${LIT}
uniform float uAlpha;
uniform vec3 uBase;
void main() { gl_FragColor = lit(uBase * uAlpha); }`;

export const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
blank.needsUpdate = true;
export const CYAN = '#4be8ff';
// as they are seen: these shaders write what goes on the screen
export const color = c => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace);

/* one thing: its parts share how much they show, how light and how warm it is */
export const thing = () => {
  const shared = { uAlpha: { value: 0 }, uLight: { value: 1 }, uHot: { value: 0 }, uFloor: { value: 0 } };
  const group = new THREE.Group();
  const add = (geometry, base, { top = base, map, glow = 0, gloss = 1, metal = 0, to = group } = {}) => {
    const mesh = everywhere(
      new THREE.Mesh(
        geometry,
        new THREE.ShaderMaterial({
          vertexShader: VERT,
          fragmentShader: FRAG,
          transparent: true,
          side: THREE.DoubleSide,
          uniforms: {
            ...shared,
            uMirror: { value: 0 },
            uMetal: { value: metal },
            uBase: { value: color(base) },
            uTop: { value: color(top) },
            uGlow: { value: glow },
            uGloss: { value: gloss },
            uMap: { value: map || blank },
            uMapped: { value: map ? 1 : 0 },
          },
        })
      )
    );
    mesh.renderOrder = LAYER.brain + 6;
    to.add(mesh);
    return mesh;
  };
  const light = (Kind, geometry, base, frag = FLAT_FRAG) => {
    const mesh = everywhere(
      new Kind(
        geometry,
        new THREE.ShaderMaterial({
          ...LIGHT,
          vertexShader: VERT,
          fragmentShader: frag,
          uniforms: { uAlpha: { value: 0 }, uBase: { value: color(base) } },
        })
      )
    );
    mesh.renderOrder = LAYER.brain + 5;
    group.add(mesh);
    return mesh;
  };
  return { group, shared, add, light };
};

export const rounded = (w, h, r) => {
  const s = new THREE.Shape();
  const [x, y] = [w / 2, h / 2];
  s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
};
/* cut out of a sheet, its edges rounded, its middle at z = 0 */
export const thick = (shape, depth, bevel) =>
  new THREE.ExtrudeGeometry(shape, {
    depth, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 5, curveSegments: 20,
  }).translate(0, 0, -depth / 2);
/* flat, with a picture that fills it */
export const sheet = (w, h, r) => {
  const g = new THREE.ShapeGeometry(rounded(w, h, r), 12);
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
};
export const picture = (w, h, draw) => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w, h];
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 8;
  const paint = () => {
    draw(canvas.getContext('2d'), w, h);
    map.needsUpdate = true;
  };
  paint();
  document.fonts?.load('500 40px Poppins').then(paint, () => {});
  return map;
};

/* the same thing upside down, for the floor to show; it copies every move */
export const mirror = from => {
  const pairs = [];
  const shown = { value: 1 };
  const copy = o => {
    const own = o.isMesh ? new THREE.Mesh(o.geometry, o.material.clone()) : new THREE.Group();
    if (o.isMesh) {
      own.material.uniforms = { ...o.material.uniforms, uMirror: shown };
      own.renderOrder = LAYER.brain + 4;
      everywhere(own);
      // first only how near it is: it is faint, and must not show what is behind it
      const solid = new THREE.Mesh(o.geometry, own.material.clone());
      solid.material.uniforms = own.material.uniforms;
      solid.material.colorWrite = false;
      solid.renderOrder = LAYER.brain + 3.5;
      own.add(everywhere(solid));
    }
    own.matrixAutoUpdate = false;
    pairs.push([o, own]);
    o.children.filter(c => !c.isLine && c.material?.fragmentShader !== FLAT_FRAG).forEach(c => own.add(copy(c)));
    return own;
  };
  const top = copy(from);
  const group = new THREE.Group();
  group.add(top);
  return {
    group,
    move(much) {
      shown.value = much;
      group.visible = much > 0.01;
      pairs.forEach(([o, own]) => {
        o.updateMatrix();
        own.matrix.copy(o.matrix);
        own.visible = o.visible;
      });
    },
  };
};
