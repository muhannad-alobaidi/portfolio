/* eslint-disable react/prop-types */
/* eslint-disable react/no-unknown-property */
/*
  Stars, in a box that wraps around the camera: fly as far as you like, there
  are always more, and the near ones pass faster than the far ones.
*/
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { isLowPower, prefersReducedMotion } from '../../utils/device';
import { LAYER, LIGHT, LIT, everywhere } from './page';

const BOX = 70;

const VERT = /* glsl */ `
uniform vec3 uEye;
uniform float uTime, uDpr;
attribute float aSeed;
varying float vLight;
void main() {
  vec3 p = position + vec3(0.03, 0.012, 0.0) * uTime;
  p = mod(p - uEye + ${(BOX / 2).toFixed(1)}, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)} + uEye;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = length(mv.xyz);
  // out at the edge of the box, where they come and go, there is no light
  float seen = smoothstep(${(BOX / 2).toFixed(1)}, 20.0, d) * smoothstep(1.5, 6.0, d);
  vLight = seen * (0.25 + 0.75 * fract(aSeed * 7.0)) * (0.7 + 0.3 * sin(uTime * (0.4 + aSeed) + aSeed * 60.0));
  gl_PointSize = (1.5 + 1.4 * step(0.8, aSeed)) * uDpr * (0.8 + 7.0 / (d + 5.0));
}
`;
const FRAG = /* glsl */ `
${LIT}
varying float vLight;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = lit(vec3(0.78, 0.94, 1.0) * smoothstep(1.0, 0.3, d) * vLight);
}
`;

const Sky = ({ group }) => {
  const calm = useMemo(prefersReducedMotion, []);
  const stars = useMemo(() => {
    const count = isLowPower() ? 350 : 1000;
    const at = new Float32Array(count * 3).map(() => (Math.random() - 0.5) * BOX);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
    geometry.setAttribute(
      'aSeed',
      new THREE.BufferAttribute(new Float32Array(count).map(Math.random), 1)
    );
    const material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uEye: { value: new THREE.Vector3() }, uTime: { value: 0 }, uDpr: { value: 1 } },
      ...LIGHT,
    });
    const o = everywhere(new THREE.Points(geometry, material));
    o.renderOrder = LAYER.sky;
    return o;
  }, []);
  useEffect(
    () => () => {
      stars.geometry.dispose();
      stars.material.dispose();
    },
    [stars]
  );

  useFrame(({ camera, viewport }, dt) => {
    const u = stars.material.uniforms;
    if (!calm) u.uTime.value += Math.min(dt, 1 / 20);
    u.uDpr.value = viewport.dpr;
    stars.parent.updateMatrixWorld();
    stars.worldToLocal(u.uEye.value.copy(camera.position));
  });

  return (
    <group ref={group} matrixAutoUpdate={false}>
      <primitive object={stars} />
    </group>
  );
};

export default Sky;
