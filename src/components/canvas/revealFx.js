/*
  Everything around the model during the reveal: sparks, light beams, glyph rain
  and bloom. Plain three objects, built once per reveal and disposed when it
  ends, so none of this costs anything in the settled scene.

  All motion is a function of the shared REVEAL uniforms, evaluated on the GPU.
  The buffers are static and nothing here does per-frame CPU work.
*/
import * as THREE from 'three';
import { REVEAL, ADDITIVE } from './revealMaterial';

/* ── surface sampling ───────────────────────────────────────────────────── */

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();

/*
  `count` random world-space points on the meshes under `root`. Meshes are
  picked by the size of their bounds rather than their vertex count: otherwise
  the densely modelled small props would soak up most of the points.
*/
export function sampleSurface(root, count) {
  const meshes = [];
  const box = new THREE.Box3();
  let total = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes.position) return;
    box.setFromObject(o);
    const w = box.getSize(A).lengthSq();
    if (!isFinite(w) || w <= 0) return;
    total += w;
    meshes.push({ o, upTo: total });
  });

  const out = new Float32Array(count * 3);
  if (!meshes.length) return out;

  for (let i = 0; i < count; i++) {
    const r = Math.random() * total;
    const { o } = meshes.find(m => m.upTo >= r) || meshes[meshes.length - 1];
    const { index, attributes } = o.geometry;
    const tris = Math.floor((index ? index.count : attributes.position.count) / 3);
    const t = Math.floor(Math.random() * tris) * 3;
    const at = k => (index ? index.getX(t + k) : t + k);
    // getVertexPosition, not the raw attribute: it applies skinning
    o.getVertexPosition(at(0), A);
    o.getVertexPosition(at(1), B);
    o.getVertexPosition(at(2), C);
    let u = Math.random();
    let v = Math.random();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    B.sub(A);
    C.sub(A);
    A.addScaledVector(B, u).addScaledVector(C, v);
    A.applyMatrix4(o.matrixWorld).toArray(out, i * 3);
  }
  return out;
}

const randoms = n => Float32Array.from({ length: n }, Math.random);

/* ── sparks ─────────────────────────────────────────────────────────────────
   Each one belongs to a surface point. It appears above the build line, drifts
   in as the line approaches, and lands on the surface as the line arrives. */
export function createSparks(points, dpr) {
  const n = points.length / 3;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  geometry.setAttribute('aRand', new THREE.BufferAttribute(randoms(n * 4), 4));

  const material = new THREE.ShaderMaterial({
    ...ADDITIVE,
    uniforms: { ...REVEAL, uDpr: { value: dpr } },
    vertexShader: /* glsl */ `
      attribute vec4 aRand;
      uniform float uFront, uSpan, uTime, uDpr;
      varying float vGlow;
      void main() {
        float reach = uSpan * (0.10 + 0.26 * aRand.w * aRand.w);
        float d = position.y - uFront;
        float k = clamp(d / reach, 0.0, 1.0);

        vec3 p = position;
        vec3 dir = aRand.xyz * 2.0 - 1.0;
        p += dir * vec3(0.13, 0.07, 0.13) * uSpan * k;
        p.y += k * uSpan * 0.07;
        p.xz += 0.012 * uSpan * k * vec2(sin(uTime * 2.3 + aRand.x * 40.0),
                                         cos(uTime * 1.9 + aRand.y * 40.0));

        // born faint at the top of its reach, brightest on contact, then gone
        float landed = smoothstep(-0.03 * uSpan, 0.0, d);
        vGlow = pow(1.0 - k, 1.25) * landed * step(d, reach);
        vGlow *= 0.65 + 0.35 * sin(uTime * 14.0 + aRand.z * 60.0);

        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = vGlow > 0.004
          ? uDpr * (0.7 + aRand.z * 1.6) * (16.0 + 24.0 * vGlow) / -mv.z
          : 0.0;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vGlow;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float dotted = smoothstep(0.45, 0.1, r) + 0.35 * exp(-r * r * 5.0);
        if (r > 1.0) discard;
        vec3 c = vec3(0.55, 0.88, 0.96) * dotted * vGlow * 1.5;
        gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));
      }
    `,
  });
  const o = new THREE.Points(geometry, material);
  o.frustumCulled = false;
  o.renderOrder = 3;
  return o;
}

/* ── beams ──────────────────────────────────────────────────────────────────
   Fans of hairlines from a few fixed emitters to the points being built. Each
   line owns one target for good and is lit only while the build line is near
   it, which reads as the fan tracking the line upward. */
export function createBeams(points, center, span, reach) {
  const n = points.length / 3;
  // none on the side the camera opens from, where one would stand in the way
  const emitters = [1.55, 2.5, 3.35, 4.2, 5.0].map(
    (a, i) =>
      new THREE.Vector3(
        center.x + Math.cos(a) * reach * 1.25,
        center.y + span * (0.32 + 0.09 * (i % 3)),
        center.z + Math.sin(a) * reach * 1.25
      )
  );
  const pos = new Float32Array(n * 6);
  const along = new Float32Array(n * 2);
  const target = new Float32Array(n * 2);
  const rand = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const e = emitters[i % emitters.length];
    e.toArray(pos, i * 6);
    pos.set(points.subarray(i * 3, i * 3 + 3), i * 6 + 3);
    along[i * 2 + 1] = 1;
    target.fill(points[i * 3 + 1], i * 2, i * 2 + 2);
    rand.fill(Math.random(), i * 2, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('aAlong', new THREE.BufferAttribute(along, 1));
  geometry.setAttribute('aTarget', new THREE.BufferAttribute(target, 1));
  geometry.setAttribute('aRand', new THREE.BufferAttribute(rand, 1));

  const material = new THREE.ShaderMaterial({
    ...ADDITIVE,
    uniforms: { ...REVEAL, uBeams: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aAlong, aTarget, aRand;
      uniform float uFront, uSpan, uTime, uBeams;
      varying float vAlong;
      varying float vPower;
      void main() {
        float d = abs(aTarget - uFront) / (uSpan * (0.03 + 0.07 * aRand));
        vPower = (1.0 - smoothstep(0.4, 1.0, d)) * uBeams;
        vPower *= 0.35 + 0.65 * abs(sin(uTime * (3.0 + 5.0 * aRand) + aRand * 90.0));
        vAlong = aAlong;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
        if (vPower < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlong;
      varying float vPower;
      void main() {
        float a = vPower * (0.10 + 0.55 * smoothstep(0.0, 0.9, vAlong));
        vec3 c = vec3(0.42, 0.92, 0.80) * a;
        gl_FragColor = vec4(c, max(c.g, c.b));
      }
    `,
  });
  const o = new THREE.LineSegments(geometry, material);
  o.frustumCulled = false;
  o.renderOrder = 2;
  o.userData.emitters = emitters; // the nano bots stand here as projectors
  return o;
}

/* ── glyph rain ─────────────────────────────────────────────────────────────
   One full-screen quad behind the model: columns of mirrored glyphs down both
   sides, leaving the middle clear. Screen-space on purpose, so the columns hold
   still while the camera orbits. */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function glyphAtlas() {
  const cell = 64;
  const canvas = document.createElement('canvas');
  canvas.width = cell * 6;
  canvas.height = cell * 6;
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff';
  g.font = `bold ${cell * 0.82}px ui-monospace, Menlo, Consolas, monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  [...GLYPHS].forEach((ch, i) => {
    g.fillText(ch, ((i % 6) + 0.5) * cell, (Math.floor(i / 6) + 0.54) * cell);
  });
  const t = new THREE.CanvasTexture(canvas);
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  return t;
}

export function createRain() {
  const material = new THREE.ShaderMaterial({
    ...ADDITIVE,
    uniforms: {
      uTime: REVEAL.uTime,
      uRain: { value: 0 },
      uAspect: { value: 1 },
      uAtlas: { value: glyphAtlas() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.9999, 1.0); // far plane: model occludes
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uRain, uAspect;
      uniform sampler2D uAtlas;
      varying vec2 vUv;

      float h(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
      }

      float layer(float rows, float seed, float density) {
        vec2 g = vec2(vUv.x * uAspect * rows * 1.05, vUv.y * rows);
        float col = floor(g.x) + seed * 71.0;
        float row = floor(g.y);
        vec2 f = fract(g);

        float r = h(vec2(col, seed));
        // density gate moves with uRain, so columns join and leave one by one
        float on = step(r, density * uRain);
        // two streaks per column, each a head with a fading tail above it
        float speed = 0.10 + 0.22 * h(vec2(col, seed + 1.0));
        float phase = fract(vUv.y * 0.8 + uTime * speed + r * 17.0);
        float tail = pow(1.0 - phase, 2.4);
        float gap = step(0.22, h(vec2(col, row + floor(uTime * 0.7))));

        float swap = floor(uTime * (1.5 + 5.0 * h(vec2(row, col))));
        float id = floor(h(vec2(col + swap, row)) * 36.0);
        vec2 cell = vec2(mod(id, 6.0), floor(id / 6.0));
        vec2 st = vec2(1.0 - f.x, 1.0 - f.y); // mirrored
        float ink = texture2D(uAtlas, vec2(cell.x + st.x, 6.0 - cell.y - st.y) / 6.0).a;
        return ink * on * tail * gap * (0.35 + 0.65 * h(vec2(seed, col)));
      }

      void main() {
        float side = abs(vUv.x - 0.5) * 2.0;
        float edge = smoothstep(0.42, 0.72, side);
        if (edge <= 0.0 || uRain <= 0.0) discard;
        float v = layer(46.0, 1.0, 0.50) * 1.25
                + layer(62.0, 2.0, 0.45) * 0.55
                + layer(84.0, 3.0, 0.40) * 0.30;
        v *= edge * smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
        vec3 c = mix(vec3(0.05, 0.62, 0.50), vec3(0.60, 0.88, 0.80),
                     smoothstep(0.35, 1.0, v)) * min(v, 1.0);
        gl_FragColor = vec4(c, max(c.g, c.b));
      }
    `,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  o.frustumCulled = false;
  o.renderOrder = 1;
  o.raycast = () => {}; // full-screen, and must never eat a click on the monitor
  return o;
}

/* ── bloom ──────────────────────────────────────────────────────────────────
   Hand-rolled rather than an <EffectComposer>. The composer renders the scene
   into its own target with tone mapping off, and both of those are part of
   three's program key: mounting it, and unmounting it at the end, would each
   recompile every material in the scene mid-animation. This one draws the scene
   to the canvas as usual, copies the pixels, blurs down a mip chain and adds
   the result back on top, so the scene's programs never change. */
const LEVELS = 5;

export function createBloom() {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vertexShader = /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
  `;
  const base = { vertexShader, depthTest: false, depthWrite: false };

  const down = new THREE.ShaderMaterial({
    ...base,
    uniforms: {
      uMap: { value: null },
      uPx: { value: new THREE.Vector2() },
      uKey: { value: 0 },
    },
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec2 uPx;
      uniform float uKey;
      varying vec2 vUv;
      vec3 tap(vec2 o) {
        vec3 c = texture2D(uMap, vUv + o * uPx).rgb;
        float m = max(c.r, max(c.g, c.b));
        return c * mix(1.0, smoothstep(0.32, 0.95, m), uKey);
      }
      void main() {
        vec3 c = tap(vec2(0.0)) * 0.25
          + (tap(vec2(-1.0,-1.0)) + tap(vec2(1.0,-1.0))
           + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0))) * 0.1875;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  const upShader = /* glsl */ `
    uniform sampler2D uMap;
    uniform vec2 uPx;
    uniform float uGain;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(uMap, vUv).rgb * 4.0;
      c += (texture2D(uMap, vUv + vec2(uPx.x, 0.0)).rgb
          + texture2D(uMap, vUv - vec2(uPx.x, 0.0)).rgb
          + texture2D(uMap, vUv + vec2(0.0, uPx.y)).rgb
          + texture2D(uMap, vUv - vec2(0.0, uPx.y)).rgb) * 2.0;
      c += texture2D(uMap, vUv + uPx).rgb + texture2D(uMap, vUv - uPx).rgb
         + texture2D(uMap, vUv + vec2(uPx.x, -uPx.y)).rgb
         + texture2D(uMap, vUv + vec2(-uPx.x, uPx.y)).rgb;
      c *= uGain / 16.0;
      gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));
    }
  `;
  const up = new THREE.ShaderMaterial({
    ...base,
    ...ADDITIVE,
    depthTest: false,
    uniforms: {
      uMap: { value: null },
      uPx: { value: new THREE.Vector2() },
      uGain: { value: 1 },
    },
    fragmentShader: upShader,
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), down);
  quad.frustumCulled = false;
  scene.add(quad);

  const size = new THREE.Vector2();
  let frame = null;
  let mips = [];

  const release = () => {
    frame?.dispose();
    mips.forEach(m => m.dispose());
    frame = null;
    mips = [];
  };

  const allocate = () => {
    release();
    frame = new THREE.FramebufferTexture(size.x, size.y);
    frame.minFilter = THREE.LinearFilter;
    frame.magFilter = THREE.LinearFilter;
    for (let i = 1; i <= LEVELS; i++) {
      mips.push(
        new THREE.WebGLRenderTarget(
          Math.max(1, size.x >> i),
          Math.max(1, size.y >> i),
          { depthBuffer: false }
        )
      );
    }
  };

  return {
    compile(gl) {
      for (const m of [down, up]) {
        quad.material = m;
        gl.compile(scene, camera);
      }
    },
    /* call right after the scene has been drawn to the canvas */
    render(gl, gain) {
      if (gain <= 0.001) return;
      gl.getDrawingBufferSize(size);
      if (!frame || frame.image.width !== size.x || frame.image.height !== size.y) {
        allocate();
      }
      gl.copyFramebufferToTexture(frame);

      const autoClear = gl.autoClear;
      gl.autoClear = false;

      quad.material = down;
      mips.forEach((m, i) => {
        const src = i ? mips[i - 1] : null;
        down.uniforms.uMap.value = src ? src.texture : frame;
        down.uniforms.uPx.value.set(
          1 / (src ? src.width : size.x),
          1 / (src ? src.height : size.y)
        );
        down.uniforms.uKey.value = i ? 0 : 1;
        gl.setRenderTarget(m);
        gl.render(scene, camera);
      });

      quad.material = up;
      for (let i = LEVELS - 1; i >= 0; i--) {
        up.uniforms.uMap.value = mips[i].texture;
        up.uniforms.uPx.value.set(1 / mips[i].width, 1 / mips[i].height);
        up.uniforms.uGain.value = i ? 0.85 : gain;
        gl.setRenderTarget(i ? mips[i - 1] : null);
        gl.render(scene, camera);
      }

      gl.setRenderTarget(null);
      gl.autoClear = autoClear;
    },
    dispose() {
      release();
      down.dispose();
      up.dispose();
      quad.geometry.dispose();
    },
  };
}
