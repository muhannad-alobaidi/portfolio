/* eslint-disable react/no-unknown-property */
/*
  Something for the desk to stand on: a round floor you can only just make out.
  It is light and nothing else, brightest around the desk and gone well before
  its edge, with the desk and the chair keeping it off the ground beneath them.
*/
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LIGHT, LIT } from '../world/page';
import { CLOCK } from './revealMaterial';

const RADIUS = 8.5;

const Floor = () => {
  const floor = useMemo(() => {
    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(RADIUS, 72).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        ...LIGHT,
        uniforms: { uShow: { value: 0 } },
        vertexShader: `
          varying vec2 vRoom;
          void main() {
            vec4 room = modelMatrix * vec4(position, 1.0);
            vRoom = room.xz;
            gl_Position = projectionMatrix * viewMatrix * room;
          }`,
        fragmentShader: `
          ${LIT}
          uniform float uShow;
          varying vec2 vRoom;
          float box(vec2 p, vec2 middle, vec2 half_) {
            vec2 d = abs(p - middle) - half_;
            return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
          }
          void main() {
            float r = length(vRoom - vec2(-0.3, 1.3)) / ${RADIUS.toFixed(1)};
            float a = pow(1.0 - smoothstep(0.0, 1.0, r), 1.5);
            // two hairlines, turned into it like into a plate
            float line = fwidth(r) * 1.2;
            float edge = smoothstep(line, 0.0, abs(r - 0.66)) * 0.3 + smoothstep(line, 0.0, abs(r - 0.69)) * 0.14;
            // under the desk, the cabinet and the chair
            float dark = min(box(vRoom, vec2(-0.5, 2.65), vec2(3.5, 1.1)), box(vRoom, vec2(2.5, 0.2), vec2(0.6, 1.1)));
            dark = min(dark, length(vRoom) - 0.7);
            a *= mix(0.12, 1.0, smoothstep(-0.5, 1.5, dark));
            // so faint that it would show its steps
            float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
            vec3 c = vec3(0.055, 0.125, 0.165) * a + vec3(0.09, 0.27, 0.33) * edge * a;
            gl_FragColor = lit(c * uShow + grain / 255.0 * step(0.004, a));
          }`,
      })
    );
    mesh.position.set(-0.3, 0.05, 1.3);
    mesh.renderOrder = -1; // first of what can be seen through
    return mesh;
  }, []);
  useEffect(
    () => () => {
      floor.geometry.dispose();
      floor.material.dispose();
    },
    [floor]
  );
  // comes up once the workstation has been built
  useFrame((_, dt) => {
    const { uShow } = floor.material.uniforms;
    uShow.value = THREE.MathUtils.damp(uShow.value, CLOCK.done ? 1 : 0, 1.6, Math.min(dt, 0.05));
  });
  return <primitive object={floor} />;
};

export default Floor;
