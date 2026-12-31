/* eslint-disable react/prop-types */
/* eslint-disable react/no-unknown-property */
/*
  The way from his ear to his brain: a tunnel of nerves, warm on the left and
  cyan on the right like the two halves they lead to, with thoughts racing
  ahead of you. It opens out of his ear over the room, and its far end opens in
  turn on the brain, which is drawn after it.

  One plane over the window. A place on it is an angle and, the nearer to the
  middle, a depth; there is no geometry to fly through.
*/
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TUNNEL, band, bend, clamp01 } from '../../utils/sceneTransition';
import { prefersReducedMotion } from '../../utils/device';
import { LAYER, everywhere } from './page';

const LONG = 30; // how much of it goes by

const FRAG = /* glsl */ `
uniform float uAspect, uPixel, uGone, uTime, uOpen, uEnd, uLight;
uniform vec2 uBend;
varying vec2 vAt;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

vec3 warm(float h) {
  return h < 0.4 ? vec3(1.0, 0.45, 0.72) : h < 0.75 ? vec3(0.68, 0.5, 1.0) : vec3(1.0, 0.7, 0.36);
}
vec3 cold(float h) {
  return h < 0.5 ? vec3(0.29, 0.91, 1.0) : h < 0.8 ? vec3(0.2, 0.62, 0.95) : vec3(0.55, 1.0, 0.88);
}

/* one layer of n nerves along the wall */
vec3 nerves(float a, float z, float r, float n, float side, float seed) {
  a += 0.012 * sin(z * 0.7 + seed) + 0.006 * sin(z * 1.9 + a * 12.566 + seed);
  float x = a * n;
  float id = floor(x) + seed * 31.0;
  float h = hash(id);
  float d = abs(fract(x) - 0.3 - 0.4 * h);
  float soft = n * uPixel / (6.283 * r); // a pixel, in nerves
  float thick = 0.035 + 0.05 * hash(id + 5.0);
  float line = (1.0 - smoothstep(thick, thick + soft * 1.5 + 0.03, d)) * min(1.0, thick * 2.0 / soft);
  // thoughts: a bright head, a long tail
  float t = fract(z * 0.07 - uTime * (0.25 + 0.3 * h) + h * 9.0);
  float thought = pow(t, 7.0) * step(0.35, hash(id + 9.0));
  float halo = exp(-d * 11.0) * thought;
  return mix(warm(hash(id + 2.0)), cold(hash(id + 3.0)), side) * (line * (0.2 + 1.5 * thought) + halo * 0.55);
}

void main() {
  vec2 p = vec2(vAt.x * uAspect, vAt.y);
  float R = length(p);
  // it winds: the far end wanders, the near end is all round you
  vec2 q = p - uBend * (1.0 - smoothstep(0.0, 1.3, R));
  float r = length(q) + 1e-3;
  float a = atan(q.y, q.x) / 6.28318;
  float deep = 0.6 / r;
  float z = deep + uGone;
  float side = smoothstep(-0.35, 0.35, q.x / (r + 0.12));

  vec3 c = nerves(a, z, r, 22.0, side, 1.0) + 0.6 * nerves(a, z * 1.3, r, 46.0, side, 2.0);
  // the wall itself, in soft folds
  float fold = 0.5 + 0.5 * sin(z * 2.6 + 0.8 * sin(a * 12.566 + 1.0));
  c += mix(vec3(0.16, 0.05, 0.11), vec3(0.02, 0.11, 0.15), side) * (0.25 + 0.75 * fold * fold);
  c *= smoothstep(0.02, 0.5, r) * (1.0 - 0.45 * smoothstep(0.9, 2.2, R));
  c += vec3(0.008, 0.027, 0.05);
  // light at the end of it
  c += mix(vec3(0.62, 0.42, 0.75), vec3(0.3, 0.75, 0.9), side) * uLight * exp(-r * r * 26.0) * 0.55;

  // out of the ear: a soft edge that isn't quite round
  float way = R * (1.0 + 0.05 * sin(a * 18.85 + 1.0) + 0.03 * sin(a * 31.4));
  float inside = 1.0 - smoothstep(uOpen * 0.72, uOpen + 0.002, way);
  // and out of the other end
  float wall = smoothstep(uEnd * 0.55, uEnd + 0.001, r);
  float alpha = inside * wall;
  gl_FragColor = vec4(min(c, 1.0) * alpha, alpha);
}
`;

const Tunnel = ({ progress }) => {
  const calm = useMemo(prefersReducedMotion, []);
  const plane = useMemo(() => {
    const o = everywhere(
      new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
          fragmentShader: FRAG,
          uniforms: {
            uAspect: { value: 1 },
            uPixel: { value: 0.002 },
            uGone: { value: 0 },
            uTime: { value: 0 },
            uOpen: { value: 0 },
            uEnd: { value: 0 },
            uLight: { value: 0 },
            uBend: { value: new THREE.Vector2() },
          },
          transparent: true,
          depthTest: false,
          depthWrite: false,
          premultipliedAlpha: true,
        })
      )
    );
    o.renderOrder = LAYER.tunnel;
    return o;
  }, []);
  useEffect(
    () => () => {
      plane.geometry.dispose();
      plane.material.dispose();
    },
    [plane]
  );

  useFrame(({ size, viewport }, dt) => {
    const p = progress.current;
    plane.visible = !calm && p > TUNNEL.from && p < TUNNEL.to;
    if (!plane.visible) return;
    const u = plane.material.uniforms;
    const aspect = size.width / size.height;
    const corner = Math.hypot(aspect, 1);
    u.uAspect.value = aspect;
    u.uPixel.value = 2 / (size.height * viewport.dpr);
    u.uTime.value += Math.min(dt, 1 / 20);
    const share = (a, b) => clamp01((p - a) / (b - a));
    // slowly out of the ear, then all at once
    u.uOpen.value = corner * 1.5 * share(TUNNEL.from, TUNNEL.wide) ** 2.4;
    u.uEnd.value = corner * 2 * share(TUNNEL.end, TUNNEL.to) ** 2;
    u.uLight.value = band(p, TUNNEL.wide, TUNNEL.end);
    u.uGone.value = LONG * band(p, TUNNEL.from, TUNNEL.to + 0.05);
    u.uBend.value.set(...bend(p));
  });

  return <primitive object={plane} />;
};

export default Tunnel;
