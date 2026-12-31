/*
  What comes out of the sky: snow, fireworks, and one snowball for the visitor.
*/
import * as THREE from 'three';
import { LIGHT, LIT, everywhere } from '../world/page';
import { isLowPower } from '../../utils/device';

const { damp } = THREE.MathUtils;

/* a little of it all the time, and a lot when it is told to */
const FAINT = 0.16;
function snowfall() {
  const count = isLowPower() ? 500 : 1300;
  const at = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    at.set([(Math.random() - 0.5) * 14, Math.random() * 9, (Math.random() - 0.5) * 14], i * 3);
    seed[i] = (i + 0.5) / count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  return everywhere(
    new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        ...LIGHT,
        uniforms: { uFall: { value: 0 }, uScale: { value: 1 }, uAmount: { value: 0 }, uTurn: { value: 0 }, uFade: { value: 1 } },
        vertexShader: `
          uniform float uFall, uScale, uAmount, uTurn;
          attribute float aSeed;
          varying float vShow;
          void main() {
            float own = fract(aSeed * 91.7);
            vec3 p = position;
            p.y = mod(p.y - uFall * (0.75 + own * 0.6), 9.0);
            p.x += sin(uFall * 0.9 + aSeed * 80.0) * 0.35;
            p.z += cos(uFall * 0.7 + own * 60.0) * 0.35;
            float a = uTurn * (0.6 + 0.8 * own); // stirred
            p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            // out of nothing at the top, gone at the floor, and never in your eye
            vShow = smoothstep(9.0, 7.6, p.y) * smoothstep(0.0, 0.5, p.y) * smoothstep(1.2, 3.0, -mv.z)
              * smoothstep(0.0, 0.06, uAmount - aSeed) * (0.45 + 0.55 * own);
            gl_PointSize = (0.045 + 0.05 * own) * uScale / -mv.z;
          }`,
        fragmentShader: `
          ${LIT}
          uniform float uFade;
          varying float vShow;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = lit(vec3(0.86, 0.95, 1.0) * smoothstep(1.0, 0.25, d) * vShow * uFade * 0.85);
          }`,
      })
    )
  );
}

const RISE = 0.95; // seconds up
/* one firework: a spark going up, and what it turns into */
function shell(count) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const seed = new Float32Array(count).map(() => Math.random());
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const o = everywhere(
    new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        ...LIGHT,
        uniforms: {
          uAge: { value: 99 }, uScale: { value: 1 }, uFade: { value: 1 }, uLast: { value: 2.4 }, uGive: { value: 1 },
          uTone: { value: new THREE.Color() }, uOther: { value: new THREE.Color() },
        },
        vertexShader: `
          uniform float uAge, uScale, uLast, uGive;
          attribute float aSeed;
          varying float vShow;
          varying float vMix;
          void main() {
            vec3 p;
            float up = clamp(-uAge / ${RISE.toFixed(2)} + aSeed * 0.16, 0.0, 1.0);
            if (uAge < 0.0) {
              p = vec3(sin(aSeed * 90.0) * 0.02, -5.0 * up * up, cos(aSeed * 70.0) * 0.02);
              vShow = step(aSeed, 0.35) * (1.0 - aSeed * 2.6) * smoothstep(1.0, 0.8, up);
            } else {
              // out at once, then it hangs and sinks
              p = position * (1.0 - exp(-3.2 * uAge)) + vec3(0.0, -0.28 * uAge * uAge * uGive, 0.0);
              float glitter = 0.65 + 0.35 * sin(uAge * 26.0 + aSeed * 80.0) * smoothstep(0.7, 1.4, uAge);
              vShow = glitter * (1.0 - smoothstep(0.45, 1.0, uAge / (uLast * (0.75 + 0.25 * aSeed))));
            }
            vMix = fract(aSeed * 17.0);
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = (uAge < 0.0 ? 0.11 : 0.27 + 0.16 * exp(-5.0 * uAge)) * uScale / -mv.z;
          }`,
        fragmentShader: `
          ${LIT}
          uniform vec3 uTone, uOther;
          uniform float uFade;
          varying float vShow;
          varying float vMix;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            vec3 c = mix(uTone, uOther, step(0.7, vMix));
            float core = smoothstep(0.36, 0.12, d);
            gl_FragColor = lit((mix(c, vec3(1.0), 0.6) * core + c * pow(max(0.0, 1.0 - d), 2.0) * 0.8) * vShow * uFade);
          }`,
      })
    )
  );
  o.visible = false;
  return { o, count, u: o.material.uniforms, dirs: g.attributes.position, heard: true };
}

/* points on the letters, 0,0 in their middle and 1 high */
function dotted(text, count) {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 110;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = '700 110px Poppins, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 160, 60);
  const { data } = g.getImageData(0, 0, 320, 110);
  const on = [];
  for (let y = 0; y < 110; y += 2) for (let x = 0; x < 320; x += 2) if (data[(y * 320 + x) * 4 + 3] > 128) on.push([(x - 160) / 80, (55 - y) / 80]);
  return Array.from({ length: count }, (_, i) => on[Math.floor((i / count) * on.length)] ?? [0, 0]);
}

const TONES = [['#ff5a68', '#ffd98a'], ['#ffc24d', '#ffffff'], ['#4be8ff', '#b9f6ff'], ['#6be58f', '#ffe9a8'], ['#c48bff', '#ff9ad5']];

function snowball() {
  const g = new THREE.IcosahedronGeometry(0.115, 3);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + 0.05 * Math.sin(x * 60) * Math.sin(y * 52 + 1) + 0.04 * Math.sin(z * 71);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#f4fbff', roughness: 0.9, emissive: '#9fc8dc', emissiveIntensity: 0.18 }));
  o.visible = false;
  return o;
}

/* on the glass between you and the room */
function splatter() {
  const o = everywhere(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { uAge: { value: 9 }, uAspect: { value: 1 }, uSeed: { value: 0 }, uFade: { value: 1 } },
        vertexShader: `
          uniform float uAspect, uAge;
          varying vec2 vAt;
          void main() {
            vAt = position.xy * 1.35;
            float slip = 0.42 * pow(max(0.0, uAge - 0.7) / 2.6, 2.0);
            vec2 size = vec2(0.62) / vec2(max(uAspect, 1.0), max(1.0 / uAspect, 1.0));
            gl_Position = vec4(position.xy * size + vec2(-0.1, 0.12 - slip), 0.0, 1.0);
          }`,
        fragmentShader: `
          uniform float uAge, uSeed, uFade;
          varying vec2 vAt;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.55); }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
          }
          void main() {
            float hit = 1.0 - exp(-16.0 * uAge);
            float melt = smoothstep(0.9, 3.3, uAge);
            vec2 p = vAt / hit;
            // it runs down in threads as it melts
            p.y += melt * 0.55 * noise(vec2(p.x * 7.0, 3.0)) * smoothstep(0.7, -0.9, p.y);
            float arms = noise(p / (length(p) + 0.01) * 1.9 + 9.0) * 0.5 + noise(p / (length(p) + 0.01) * 5.0) * 0.12;
            float grain = noise(p * 13.0) * 0.6 + noise(p * 31.0) * 0.4;
            float body = 0.36 + arms - length(p) - grain * 0.16 - melt * 0.42;
            // and crumbs around it
            float crumbs = smoothstep(0.86, 0.93, noise(p * 9.0 + 4.0)) * smoothstep(1.25, 0.5, length(p)) * (1.0 - melt);
            float show = max(smoothstep(0.0, 0.07, body), crumbs * 0.8);
            vec3 c = mix(vec3(0.66, 0.79, 0.88), vec3(1.0), smoothstep(0.0, 0.3, body) * 0.6 + grain * 0.4);
            gl_FragColor = vec4(c, show * (0.94 - 0.3 * melt) * (1.0 - smoothstep(2.7, 3.5, uAge)) * uFade);
          }`,
      })
    )
  );
  o.renderOrder = 9; // over the room, under the veil
  o.visible = false;
  return o;
}

export function createWeather(calm, onBurst) {
  const group = new THREE.Group();
  const snow = snowfall();
  const many = isLowPower() ? 150 : 260;
  const shells = Array.from({ length: 6 }, () => shell(many));
  const letters = shell(many * 3);
  const ball = snowball();
  const splat = splatter();
  group.add(snow, letters.o, ...shells.map(s => s.o), ball, splat);

  let left = 0; // seconds of heavy snow
  let whirl = 0;
  let turn = 0;
  const away = new THREE.Vector3();
  const right = new THREE.Vector3();

  /* behind the room as you see it: `x` to the side, `y` up */
  const sky = (camera, x, y, out) => {
    away.set(-camera.position.x, 0, -camera.position.z).normalize();
    right.set(-away.z, 0, away.x);
    return out.copy(away).multiplyScalar(4).addScaledVector(right, x * Math.min(1, camera.aspect)).setY(y);
  };
  const fire = (s, tone) => {
    s.u.uAge.value = -RISE;
    s.u.uTone.value.set(tone[0]);
    s.u.uOther.value.set(tone[1]);
    s.heard = false;
    s.dirs.needsUpdate = true;
  };
  return {
    group,
    ball,
    heavy: seconds => (left = seconds),
    /* somebody has shaken it */
    stir: () => (whirl = 2.6),
    launch(camera, x, y) {
      const s = shells[turn % shells.length];
      const wide = 1.25 + Math.random() * 0.6;
      const ring = turn % 3 === 2;
      for (let i = 0; i < s.count; i++) {
        const h = 1 - (2 * (i + 0.5)) / s.count;
        const a = i * 2.39996;
        const flat = Math.sqrt(1 - h * h);
        const k = wide * (ring ? 1 : 0.72 + Math.random() * 0.28);
        s.dirs.setXYZ(i, Math.cos(a) * flat * k, h * k, Math.sin(a) * flat * k);
      }
      sky(camera, x, y, s.o.position);
      fire(s, TONES[turn++ % TONES.length]);
    },
    /* it opens into a word, the right way round for you */
    write(camera, text, y) {
      sky(camera, 0, y, letters.o.position);
      const k = 1.85 * Math.min(1, camera.aspect * 1.1);
      dotted(text, letters.count).forEach(([u, v], i) => letters.dirs.setXYZ(i, right.x * u * k, v * k, right.z * u * k));
      letters.u.uLast.value = 4.6;
      letters.u.uGive.value = 0.12;
      fire(letters, ['#ffc24d', '#fff3cf']);
    },
    hit() {
      splat.material.uniforms.uAge.value = 0;
      splat.material.uniforms.uSeed.value = Math.random() * 50;
    },
    step(dt, scale, fade, aspect, up, loose = 0) {
      left = Math.max(0, left - dt);
      const u = snow.material.uniforms;
      u.uAmount.value = damp(u.uAmount.value, !up ? 0 : left > 0 ? 1.06 : FAINT, 0.7, dt);
      if (!calm) u.uFall.value += dt * (0.55 + 0.35 * u.uAmount.value) * (1 - 1.8 * loose);
      whirl = damp(whirl, 0, 0.45, dt);
      if (!calm) u.uTurn.value += whirl * dt;
      u.uScale.value = scale;
      u.uFade.value = fade;
      for (const s of [...shells, letters]) {
        s.u.uAge.value += dt;
        s.o.visible = s.u.uAge.value < s.u.uLast.value;
        s.u.uScale.value = scale;
        s.u.uFade.value = fade;
        if (!s.heard && s.u.uAge.value >= 0) {
          s.heard = true;
          onBurst();
        }
      }
      const w = splat.material.uniforms;
      w.uAge.value += dt;
      w.uAspect.value = aspect;
      w.uFade.value = fade;
      splat.visible = w.uAge.value < 3.5;
    },
    dispose() {
      for (const o of [snow, letters.o, ...shells.map(s => s.o), ball, splat]) {
        o.geometry.dispose();
        o.material.dispose();
      }
    },
  };
}
