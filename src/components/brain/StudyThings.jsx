/* eslint-disable react/no-unknown-property */
/*
  The steps of the education node and what lies on them (study.js says where they
  are): a cap that is thrown, a gamepad that is played, a window that comes apart, a
  net that thinks, and a lock that opens.
*/
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { prefersReducedMotion } from '../../utils/device';
import { sounds } from '../../utils/sound';
import { LAYER, everywhere, fromPage } from '../world/page';
import { CYAN, GLOW_FRAG, blank, picture, rounded, sheet, thick, thing } from './made';
import { studyTracker } from './trackers';

const { smoothstep, lerp } = THREE.MathUtils;
const calm = prefersReducedMotion();
const TAU = Math.PI * 2;
const disc = r => new THREE.Shape().absarc(0, 0, r, 0, TAU);
const tube = (points, r, bend = 0.5) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'catmullrom', bend), 60, r, 10
  );

/* ---------- computer engineering: the cap ---------- */
const cap = () => {
  const t = thing();
  const hat = new THREE.Group();
  t.group.add(hat);
  const dark = { top: '#1d4f78', gloss: 0.9, to: hat };
  t.add(new THREE.CylinderGeometry(0.36, 0.4, 0.34, 48, 1, true).translate(0, -0.16, 0), '#071c30', dark);
  t.add(new THREE.CylinderGeometry(0.395, 0.402, 0.05, 48, 1, true).translate(0, -0.31, 0), CYAN, { glow: 0.8, gloss: 0.2, to: hat });
  const board = thick(rounded(1.02, 1.02, 0.05), 0.03, 0.014).rotateX(-Math.PI / 2).rotateY(Math.PI / 4);
  t.add(board.translate(0, 0.04, 0), '#0b2c49', { ...dark, top: '#1f5c8a' });
  // a line of light round the edge
  const c = 0.7;
  t.add(tube([[0, 0.04, c], [c, 0.04, 0], [0, 0.04, -c], [-c, 0.04, 0], [0, 0.04, c]], 0.007, 0.02), CYAN, { glow: 1, gloss: 0, to: hat });
  t.add(new THREE.SphereGeometry(0.045, 20, 12).scale(1, 0.6, 1).translate(0, 0.08, 0), CYAN, { glow: 0.5, to: hat });
  // over the board to the right corner, and down from there
  t.add(tube([[0, 0.085, 0], [0.3, 0.085, 0.14], [0.56, 0.07, 0.13]], 0.012), CYAN, { glow: 0.7, to: hat });
  const tassel = new THREE.Group();
  tassel.position.set(0.56, 0.07, 0.13);
  hat.add(tassel);
  t.add(tube([[0, 0, 0], [0.015, -0.12, 0.02], [0.015, -0.26, 0.02]], 0.012), CYAN, { glow: 0.7, to: tassel });
  t.add(new THREE.CylinderGeometry(0.022, 0.05, 0.17, 16).translate(0.015, -0.33, 0.02), '#22b9dc', { top: '#8ff3ff', glow: 0.5, to: tassel });
  return {
    ...t,
    wake: () => sounds.leap(),
    move(p, time, since) {
      const { v } = p.act;
      // up, once round, and down again
      const u = calm ? 0 : Math.min(1, since / 1.5) * smoothstep(v, 0, 0.3);
      const high = 4 * u * (1 - u);
      hat.position.y = 0.05 + 0.5 * high;
      hat.rotation.set(0.22 + 0.3 * high, smoothstep(u, 0, 1) * TAU, 0.08 * Math.sin(u * TAU));
      hat.rotation.x += 0.28 * p.out.v; // or only its edge would show
      tassel.rotation.z = calm ? 0 : 0.9 * high + 0.1 * Math.sin(time * 1.6) + 0.25 * v * Math.sin(since * 5) * Math.exp(-since * 0.7);
    },
  };
};

/* ---------- game development: the pad ---------- */
const pad = () => {
  const t = thing();
  const s = new THREE.Shape()
    .moveTo(-0.34, 0.33).lineTo(0.34, 0.33)
    .bezierCurveTo(0.56, 0.36, 0.63, 0.22, 0.68, 0.02)
    .bezierCurveTo(0.74, -0.22, 0.76, -0.44, 0.58, -0.46)
    .bezierCurveTo(0.42, -0.47, 0.38, -0.2, 0.2, -0.2)
    .lineTo(-0.2, -0.2)
    .bezierCurveTo(-0.38, -0.2, -0.42, -0.47, -0.58, -0.46)
    .bezierCurveTo(-0.76, -0.44, -0.74, -0.22, -0.68, 0.02)
    .bezierCurveTo(-0.63, 0.22, -0.56, 0.36, -0.34, 0.33);
  t.add(thick(s, 0.1, 0.07), '#0a2238', { top: '#2a6f9c', gloss: 1.1 });
  const face = 0.125;
  // the cross
  const arm = () => thick(rounded(0.24, 0.08, 0.02), 0.03, 0.01);
  const cross = new THREE.Group();
  cross.position.set(-0.42, 0.12, face);
  t.group.add(cross);
  t.add(arm(), '#cfe6f0', { glow: 0.35, to: cross });
  t.add(arm().rotateZ(Math.PI / 2), '#cfe6f0', { glow: 0.35, to: cross });
  const buttons = [['#4be8ff', 0, 0.1], ['#ff6b8a', 0.1, 0], ['#6ee7a8', 0, -0.1], ['#9d8bff', -0.1, 0]].map(([c, x, y]) => {
    const m = t.add(thick(disc(0.047), 0.03, 0.012), c, { glow: 0.6, gloss: 0.8 });
    m.position.set(0.42 + x, 0.12 + y, face);
    return m;
  });
  const sticks = [-0.2, 0.2].map(x => {
    const g = new THREE.Group();
    g.position.set(x, -0.05, face - 0.01);
    t.group.add(g);
    t.add(thick(disc(0.125), 0.01, 0.006), '#04101a', { gloss: 0.5 }).position.set(x, -0.05, face - 0.01);
    t.add(new THREE.CylinderGeometry(0.04, 0.05, 0.1, 20).rotateX(Math.PI / 2).translate(0, 0, 0.05), '#0a2234', { to: g });
    t.add(thick(disc(0.09), 0.02, 0.018).translate(0, 0, 0.11), '#123b57', { top: '#2d7da6', gloss: 1.2, to: g });
    return g;
  });
  const lamp = t.add(thick(rounded(0.2, 0.022, 0.01), 0.01, 0.004), CYAN, { glow: 1, gloss: 0 });
  lamp.position.set(0, 0.24, face);
  return {
    ...t,
    wake: () => {
      sounds.tap();
      setTimeout(sounds.tap, 170);
      setTimeout(sounds.tap, 420);
    },
    move(p, time) {
      const v = calm ? 0 : p.act.v;
      sticks.forEach((g, i) => {
        const a = time * (i ? 2.1 : -1.7) + i;
        g.rotation.set(0.32 * v * Math.sin(a), 0.32 * v * Math.cos(a * 0.8), 0);
      });
      // one after the other, as in a combination
      buttons.forEach((m, i) => {
        const on = v * Math.max(0, Math.sin(time * 3.2 - i * 1.4)) ** 6;
        m.position.z = face - 0.03 * on;
        m.material.uniforms.uGlow.value = 0.6 + 0.4 * on;
        m.scale.setScalar(1 + 0.12 * on);
      });
      cross.rotation.set(0.12 * v * Math.sin(time * 2.3), 0.12 * v * Math.cos(time * 1.9), 0);
      lamp.scale.x = 0.7 + 0.3 * p.act.v;
    },
  };
};

/* ---------- web development: the window ---------- */
const site = () => {
  const t = thing();
  const [w, h] = [1.44, 1];
  t.add(thick(rounded(w, h, 0.07), 0.03, 0.014), '#061a2b', { top: '#123f5e' });
  const part = (x, y, wide, high, draw, r = 0.03) => {
    const k = 420;
    const g = new THREE.Group();
    g.position.set(x, y, 0.04);
    t.group.add(g);
    t.add(sheet(wide, high, r), '#ffffff', { map: picture(Math.round(wide * k), Math.round(high * k), draw), glow: 0.85, gloss: 0.35, to: g });
    return g;
  };
  const bar = (c, x, y, l, high = 14) => {
    c.beginPath();
    c.roundRect(x, y, l, high, high / 2);
    c.fill();
  };
  const head = part(0, 0.42, w - 0.05, 0.11, (c, W, H) => {
    c.fillStyle = '#0d2f47';
    c.fillRect(0, 0, W, H);
    ['#ff6b6b', '#ffd166', '#6ee7a8'].forEach((tone, i) => {
      c.fillStyle = tone;
      c.beginPath();
      c.arc(26 + i * 24, H / 2, 7, 0, TAU);
      c.fill();
    });
    c.fillStyle = '#1f5673';
    bar(c, 120, H / 2 - 9, W * 0.6, 18);
  });
  // what the page is made of; they stand on layers
  const parts = [
    part(-0.3, 0.13, 0.72, 0.4, (c, W, H) => {
      const g = c.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#0fb5d8');
      g.addColorStop(1, '#2450d8');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#fff';
      bar(c, 24, 34, W * 0.55, 22);
      c.fillStyle = 'rgba(255,255,255,.6)';
      bar(c, 24, 74, W * 0.42, 12);
      c.fillStyle = '#04121c';
      bar(c, 24, H - 54, 92, 30);
    }),
    part(0.39, 0.13, 0.52, 0.4, (c, W, H) => {
      c.fillStyle = '#0a2436';
      c.fillRect(0, 0, W, H);
      c.font = '700 74px Poppins, sans-serif';
      c.textAlign = 'center';
      c.fillStyle = '#4be8ff';
      c.fillText('</>', W / 2, H / 2 + 26);
    }),
    ...[-0.46, 0, 0.46].map((x, i) =>
      part(x, -0.27, 0.4, 0.3, (c, W, H) => {
        c.fillStyle = '#0f3450';
        c.fillRect(0, 0, W, H);
        c.fillStyle = ['#4be8ff', '#9d8bff', '#6ee7a8'][i];
        c.beginPath();
        c.arc(32, 34, 14, 0, TAU);
        c.fill();
        c.fillStyle = '#7fb0c6';
        bar(c, 20, 66, W - 50, 10);
        bar(c, 20, 88, W - 80, 10);
      })
    ),
  ];
  parts.push(head);
  const deep = [0.16, 0.28, 0.12, 0.2, 0.3, 0.05];
  const base = parts.map(g => g.position.clone());
  return {
    ...t,
    wake: () => sounds.rustle(0.18, 0.05),
    move(p, time) {
      parts.forEach((g, i) => {
        const out = smoothstep(p.act.v, i * 0.08, 0.6 + i * 0.08);
        g.position.z = 0.04 + deep[i] * out + (calm ? 0 : 0.015 * out * Math.sin(time * 1.3 + i));
        g.position.x = base[i].x * (1 + 0.06 * out);
        g.position.y = base[i].y - (g === head ? 0 : 0.03 * out);
      });
    },
    turn: 0.32, // seen from the side, or there would be no layers
  };
};

/* ---------- AI: the net ---------- */
const net = () => {
  const t = thing();
  const layers = [3, 4, 4, 2].map((n, l) =>
    Array.from({ length: n }, (_, i) => [(l - 1.5) * 0.44, (i - (n - 1) / 2) * 0.29, 0.13 * Math.cos(i * 2.4 + l)])
  );
  const ball = new THREE.SphereGeometry(0.068, 24, 16);
  const nodes = layers.flatMap((layer, l) =>
    layer.map(at => {
      const m = t.add(ball, l === 0 || l === 3 ? '#1fb6da' : '#1558b8', { top: l === 0 || l === 3 ? '#7ff0ff' : '#4d9dff', glow: 0.25, gloss: 1.2 });
      m.position.set(...at);
      m.userData.l = l;
      return m;
    })
  );
  const ways = layers.slice(1).flatMap((layer, l) => layers[l].flatMap(a => layer.map(b => [a, b, l])));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(ways.flatMap(([a, b]) => [...a, ...b]), 3));
  const lines = t.light(THREE.LineSegments, g, CYAN);
  // thoughts, on their way through it
  const spark = new THREE.SphereGeometry(0.016, 10, 8);
  const sparks = Array.from({ length: 12 }, (_, i) => {
    const m = t.add(spark, '#d8fbff', { glow: 1, gloss: 0 });
    m.userData.at = i;
    return m;
  });
  return {
    ...t,
    wake: () => sounds.settle(),
    move(p, time) {
      const { v } = p.act;
      const beat = calm ? 1 : (time * (0.35 + 0.3 * v)) % 1.5;
      nodes.forEach(m => {
        const on = Math.max(0, 1 - Math.abs(beat * 3 - m.userData.l) * 1.3);
        m.material.uniforms.uGlow.value = 0.2 + (0.25 + 0.55 * v) * on;
        m.scale.setScalar(1 + 0.22 * on * (0.3 + 0.7 * v));
      });
      sparks.forEach(m => {
        const l = Math.floor(beat * 3);
        const u = beat * 3 - l;
        const here = l < 3 ? ways.filter(w => w[2] === l) : [];
        m.visible = !calm && here.length > 0 && v > 0.05;
        if (!m.visible) return;
        const [a, b] = here[(m.userData.at * 5) % here.length];
        m.position.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u));
        m.scale.setScalar(v * Math.sin(Math.PI * u) + 0.01);
      });
      lines.material.uniforms.uAlpha.value = p.alpha * p.light * (0.22 + 0.25 * v);
    },
  };
};

/* ---------- ethical hacking: the lock ---------- */
const lock = () => {
  const t = thing();
  const arch = new THREE.Group();
  arch.position.set(-0.22, 0.12, 0); // it turns round its left leg
  t.group.add(arch);
  const bow = Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI - (i / 12) * Math.PI;
    return [0.22 + 0.22 * Math.cos(a), 0.2 + 0.22 * Math.sin(a), 0];
  });
  t.add(tube([[0, -0.2, 0], [0, 0, 0], ...bow, [0.44, 0.06, 0]], 0.052), '#7d97a5', { top: '#d8e8ef', metal: 1, to: arch });
  t.add(thick(rounded(0.84, 0.66, 0.13), 0.18, 0.06).translate(0, -0.22, 0), '#08263f', { top: '#2580ab', gloss: 1.1 });
  const hole = new THREE.Shape().absarc(0, 0.05, 0.075, -0.35 * Math.PI, 1.35 * Math.PI).lineTo(-0.06, -0.14).lineTo(0.06, -0.14);
  const key = t.add(thick(hole, 0.01, 0.006), CYAN, { glow: 0.5, gloss: 0.2 });
  key.position.set(0, -0.2, 0.152);
  const rim = t.add(new THREE.TorusGeometry(0.18, 0.009, 10, 60), CYAN, { glow: 0.9, gloss: 0 });
  rim.position.set(0, -0.215, 0.15);
  const scan = t.light(THREE.Mesh, new THREE.RingGeometry(0.97, 1, 64), CYAN);
  scan.position.set(0, -0.215, 0.16);
  return {
    ...t,
    wake: () => sounds.click(),
    move(p, time, since) {
      const { v } = p.act;
      arch.position.y = 0.12 + 0.17 * smoothstep(v, 0.25, 0.6);
      arch.rotation.y = -0.75 * smoothstep(v, 0.5, 1);
      key.material.uniforms.uGlow.value = 0.5 + 0.5 * v;
      rim.scale.setScalar(1 + 0.06 * v);
      const u = calm ? 1 : (since % 2.4) / 1.6;
      scan.scale.setScalar(0.2 + 0.5 * Math.min(1, u));
      scan.material.uniforms.uAlpha.value = p.alpha * p.light * v * 0.6 * Math.max(0, 1 - u);
    },
  };
};

const MAKE = { 'COMPUTER ENG': cap, 'GAME DEV': pad, 'WEB DEV': site, 'AI DEVELOPMENT': net, 'ETHICAL HACKING': lock };

/* ---------- the steps ---------- */
const DEEP = 2.6; // how far down they can be seen
const STEP_VERT = /* glsl */ `
uniform vec3 uSize;
varying vec3 vAt, vN;
void main() {
  vN = normal;
  vAt = position * uSize;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vAt, 1.0);
}`;
/* dark glass, lit from within its top */
const STEP_FRAG = /* glsl */ `
uniform vec3 uSize;
uniform float uAlpha, uHot;
varying vec3 vAt, vN;
float line(float d, float w) { return smoothstep(w, 0.0, d); }
void main() {
  vec3 glow = vec3(0.29, 0.91, 1.0);
  vec2 rim = uSize.xz * 0.5 - abs(vAt.xz);
  vec3 c;
  float a;
  if (vN.y > 0.5) {
    float edge = min(rim.x, rim.y);
    float mid = exp(-dot(vAt.xz, vAt.xz) * (3.2 - uHot));
    c = mix(vec3(0.022, 0.085, 0.13), vec3(0.05, 0.2, 0.29), smoothstep(-0.5, 0.5, -vAt.z / uSize.z));
    c += glow * (mid * (0.16 + 0.3 * uHot) + line(edge, 0.022) * (0.5 + 0.4 * uHot) + line(edge, 0.16) * 0.09);
    a = 0.94;
  } else {
    float side = abs(vN.x) > 0.5 ? rim.y : rim.x;
    float down = -vAt.y;
    float fade = exp(-down * 1.25);
    c = vec3(0.016, 0.062, 0.1) * (abs(vN.x) > 0.5 ? 0.6 : 1.0) + vec3(0.02, 0.1, 0.15) * fade;
    c += glow * (line(down, 0.022) * (0.75 + 0.25 * uHot) + line(down, 0.3) * (0.07 + 0.12 * uHot) + line(side, 0.014) * 0.3 * fade);
    a = 0.94 * smoothstep(uSize.y, uSize.y * 0.12, down);
  }
  gl_FragColor = vec4(min(c, 1.0), a * uAlpha);
}`;
const makeStep = () =>
  everywhere(
    new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1).translate(0, -0.5, 0),
      new THREE.ShaderMaterial({
        vertexShader: STEP_VERT,
        fragmentShader: STEP_FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: { uSize: { value: new THREE.Vector3(1, DEEP, 1) }, uAlpha: { value: 0 }, uHot: { value: 0 } },
      })
    )
  );

const make = () => {
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;
  group.visible = false;
  const stairs = new THREE.Group();
  stairs.matrixAutoUpdate = false;
  group.add(stairs);
  const things = Object.fromEntries(
    Object.entries(MAKE).map(([label, build]) => {
      const it = build();
      const place = new THREE.Group();
      place.add(it.group);
      const halo = it.light(THREE.Mesh, new THREE.PlaneGeometry(3, 3), '#2fb9dc', GLOW_FRAG);
      place.add(halo); // it stays as it is while the thing turns
      halo.position.z = -0.7;
      halo.renderOrder = LAYER.brain + 4;
      group.add(place);
      const step = makeStep();
      stairs.add(step);
      return [label, { ...it, place, halo, step, awake: false, since: 0 }];
    })
  );
  return { group, stairs, things, page: new THREE.Matrix4(), time: 0 };
};

const StudyThings = () => {
  const all = useMemo(make, []);
  useEffect(
    () => () =>
      all.group.traverse(o => {
        o.geometry?.dispose();
        const map = o.material?.uniforms.uMap?.value;
        if (map && map !== blank) map.dispose();
        o.material?.dispose();
      }),
    [all]
  );

  useFrame(({ camera }, delta) => {
    const stage = studyTracker.current;
    all.group.visible = !!stage && stage.alpha > 0.01;
    if (!all.group.visible) return;
    const dt = Math.min(0.05, delta);
    all.time += dt;
    const { size } = stage.plan;
    stage.panels.forEach(p => {
      const it = all.things[p.label];
      const { uSize, uAlpha, uHot } = it.step.material.uniforms;
      it.step.visible = p.step > 0.01;
      it.step.position.set(...p.at);
      it.step.renderOrder = LAYER.brain + 3 - p.rank * 0.1; // the far ones first
      uSize.value.set(size[0], DEEP, size[1]);
      uAlpha.value = p.step;
      uHot.value = Math.max(p.hot.v, 0.6 * p.out.v);

      it.place.visible = p.alpha > 0.01;
      const awake = p.act.v > 0.12 && stage.alpha > 0.6;
      if (awake && !it.awake) {
        it.since = 0;
        it.wake();
      }
      it.awake = awake;
      if (awake) it.since += dt;
      it.place.position.set(p.x, p.y, p.z);
      it.place.scale.setScalar(p.size);
      it.group.rotation.set(p.pitch, p.yaw + (it.turn || 0) * p.act.v, 0);
      it.shared.uAlpha.value = p.alpha;
      it.shared.uLight.value = p.light;
      it.shared.uHot.value = Math.max(p.hot.v, p.out.v);
      it.halo.material.uniforms.uAlpha.value = p.alpha * p.light * 0.26 * Math.max(0.35 * p.hot.v, p.out.v);
      it.move(p, all.time, it.since);
    });
    all.stairs.matrix.copy(stage.view);
    all.group.matrix.copy(fromPage(camera, all.page));
    all.group.matrixWorldNeedsUpdate = true;
  });

  return <primitive object={all.group} />;
};

export default StudyThings;
