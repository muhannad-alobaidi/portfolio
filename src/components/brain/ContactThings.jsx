/* eslint-disable react/no-unknown-property */
/*
  The badge, the letter and the phone of the contact node (contact.js says where
  they are). Each does what it is for once it is touched: the badge finds its
  connections, the envelope opens and hands out the letter, the phone rings.
*/
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { prefersReducedMotion } from '../../utils/device';
import { sounds } from '../../utils/sound';
import { LAYER, fromPage } from '../world/page';
import { CYAN, GLOW_FRAG, blank, mirror, picture, rounded, sheet, thick, thing } from './made';
import { contactTracker } from './trackers';

const { smoothstep, lerp } = THREE.MathUtils;
const calm = prefersReducedMotion();

/* ---------- the badge ---------- */
const LINKS = [[-1.25, 0.75, -0.3], [-1.4, -0.3, 0.2], [-0.78, -0.98, -0.2], [0.6, -1, 0.3], [1.35, -0.45, -0.3], [1.3, 0.6, 0.25], [0.35, 1.3, -0.25]];
const badge = () => {
  const t = thing();
  t.add(thick(rounded(1.56, 1.56, 0.34), 0.12, 0.075), '#0650a4', { top: '#1f8bf0' });
  const letters = new THREE.Group();
  letters.position.set(-0.5, -0.45, 0.14);
  t.group.add(letters);
  const white = { to: letters, glow: 0.55, gloss: 0.3 };
  const stem = new THREE.Shape().moveTo(0, 0).lineTo(0.2, 0).lineTo(0.2, 0.62).lineTo(0, 0.62);
  t.add(thick(stem, 0.05, 0.015), '#f4fbff', white);
  const n = new THREE.Shape()
    .moveTo(0.32, 0).lineTo(0.32, 0.62).lineTo(0.52, 0.62).lineTo(0.52, 0.54)
    .bezierCurveTo(0.62, 0.68, 0.98, 0.7, 1, 0.36).lineTo(1, 0).lineTo(0.8, 0).lineTo(0.8, 0.32)
    .bezierCurveTo(0.8, 0.52, 0.52, 0.52, 0.52, 0.32).lineTo(0.52, 0);
  t.add(thick(n, 0.05, 0.015), '#f4fbff', white);
  const dot = t.add(thick(new THREE.Shape().absarc(0, 0, 0.125, 0, Math.PI * 2), 0.05, 0.015), '#f4fbff', white);
  const ball = new THREE.SphereGeometry(0.085, 20, 14);
  const people = LINKS.map((_, i) => t.add(ball, i % 3 ? '#1273d6' : CYAN, { glow: 0.25, gloss: 1.3 }));
  const strings = new THREE.BufferGeometry();
  const ends = new THREE.BufferAttribute(new Float32Array(LINKS.length * 6), 3);
  strings.setAttribute('position', ends);
  const lines = t.light(THREE.LineSegments, strings, CYAN);
  return {
    ...t,
    wake: () => sounds.received(),
    move(p, time) {
      const { v } = p.act;
      const hop = calm ? 0 : v * Math.max(0, Math.sin(time * 4.2)) ** 2 * Math.max(0, Math.sin(time * 1.05));
      dot.position.set(0.1, 0.82 + 0.16 * hop, 0);
      LINKS.forEach(([x, y, z], i) => {
        const out = smoothstep(v, i * 0.07, 0.55 + i * 0.07);
        const sway = calm ? 0 : 0.05 * Math.sin(time * 1.1 + i * 2);
        const at = [x * out + sway * out, y * out + sway * out, -0.15 + z * out];
        people[i].position.set(...at);
        people[i].scale.setScalar(0.001 + out);
        ends.setXYZ(i * 2, x * 0.4, y * 0.4, -0.15);
        ends.setXYZ(i * 2 + 1, ...at);
      });
      ends.needsUpdate = true;
      lines.material.uniforms.uAlpha.value = p.alpha * p.light * 0.55 * smoothstep(v, 0.2, 0.8);
    },
  };
};

/* ---------- the letter ---------- */
const envelope = () => {
  const [w, h] = [2.1, 1.4];
  const t = thing();
  t.add(thick(rounded(w, h, 0.07), 0.02, 0.012), '#061a2b', { top: '#0b2d45' }).position.z = -0.07;
  const paper = picture(720, 480, (c, W, H) => {
    c.fillStyle = '#f3f8fb';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#0c3a50';
    c.font = '500 62px Poppins, sans-serif';
    c.fillText('Hi Muhannad,', 58, 106);
    c.fillStyle = '#b9ced9';
    [560, 600, 500, 580, 330].forEach((l, i) => {
      c.beginPath();
      c.roundRect(58, 158 + i * 52, l, 13, 7);
      c.fill();
    });
  });
  const letter = t.add(sheet(1.86, 1.24, 0.04), '#ffffff', { map: paper, glow: 0.75, gloss: 0.08 });
  const pocket = new THREE.Shape()
    .moveTo(-w / 2, h / 2 - 0.03).lineTo(-w / 2, -h / 2 + 0.07).quadraticCurveTo(-w / 2, -h / 2, -w / 2 + 0.07, -h / 2)
    .lineTo(w / 2 - 0.07, -h / 2).quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + 0.07).lineTo(w / 2, h / 2 - 0.03)
    .lineTo(0.1, -0.09).quadraticCurveTo(0, -0.16, -0.1, -0.09);
  t.add(thick(pocket, 0.02, 0.012), '#051a33', { top: '#14608a', gloss: 0.55 }).position.z = 0.035;
  // a thread of light along the edges
  const thread = (points, to) => {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.05);
    return t.add(new THREE.TubeGeometry(path, 90, 0.009, 8), CYAN, { glow: 1, gloss: 0, to });
  };
  const mouth = thread([[-w / 2 + 0.02, h / 2 - 0.06, 0.062], [-0.1, -0.1, 0.062], [0, -0.145, 0.062], [0.1, -0.1, 0.062], [w / 2 - 0.02, h / 2 - 0.06, 0.062]]);
  const flap = new THREE.Group();
  t.group.add(flap);
  const lid = new THREE.Shape().moveTo(-w / 2, 0).lineTo(w / 2, 0).lineTo(0.12, -0.8).quadraticCurveTo(0, -0.89, -0.12, -0.8);
  t.add(thick(lid, 0.02, 0.012), '#1b7ba6', { top: '#0b3a5c', gloss: 0.6, to: flap });
  // its lining, which only shows once it is open
  const lining = t.add(new THREE.ShapeGeometry(lid, 12), '#46d9f2', { top: '#0f6f94', glow: 0.6, gloss: 0.4, to: flap });
  lining.scale.set(0.9, 0.88, 1);
  lining.position.set(0, -0.02, -0.026);
  thread([[-w / 2 + 0.03, -0.03, 0.026], [-0.12, -0.8, 0.026], [0, -0.855, 0.026], [0.12, -0.8, 0.026], [w / 2 - 0.03, -0.03, 0.026]], flap);
  const seal = t.add(thick(new THREE.Shape().absarc(0, 0, 0.13, 0, Math.PI * 2), 0.02, 0.018), '#18b4d6', { top: '#8ff3ff', to: flap, glow: 0.3, gloss: 1.4 });
  seal.position.set(0, -0.7, 0.035);
  return {
    ...t,
    wake: () => sounds.crease(),
    move(p) {
      const { v } = p.act;
      const lift = smoothstep(v, 0, 0.55);
      mouth.visible = lift > 0.02; // until then it is right under the edge of the flap
      flap.rotation.x = -lift * 3.3;
      // it comes over from the front, and ends up behind the letter
      flap.position.set(0, h / 2 - 0.02, lerp(0.085, -0.075, smoothstep(lift, 0.4, 0.9)));
      letter.position.set(0, -0.05 + 0.82 * smoothstep(v, 0.52, 1), -0.02);
    },
  };
};

/* ---------- the phone ---------- */
const RING = 2.6; // seconds from one ring to the next
const phone = () => {
  const [w, h] = [1.04, 2.06];
  const t = thing();
  const body = new THREE.Group(); // what shakes
  t.group.add(body);
  t.add(thick(rounded(w, h, 0.17), 0.07, 0.035), '#6f8794', { top: '#c3d6df', metal: 1, to: body });
  t.add(sheet(w - 0.055, h - 0.055, 0.15), '#010507', { gloss: 0.6, to: body }).position.z = 0.0715;
  const call = picture(512, 1040, (c, W, H) => {
    c.fillStyle = '#031019';
    c.fillRect(0, 0, W, H);
    // a night sky of soft colours
    [['#0fb5d8', 0.1, 0.12, 0.75], ['#2450d8', 1, 0.34, 0.8], ['#0a8f9f', 0.15, 0.72, 0.7], ['#5b36c9', 0.95, 0.95, 0.55]].forEach(([tone, x, y, r]) => {
      const g = c.createRadialGradient(W * x, H * y, 0, W * x, H * y, W * r);
      g.addColorStop(0, `${tone}b0`);
      g.addColorStop(1, `${tone}00`);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    });
    c.fillStyle = '#01080c';
    c.beginPath();
    c.roundRect(W / 2 - 62, 30, 124, 34, 17);
    c.fill();
    c.textAlign = 'center';
    c.fillStyle = 'rgba(190,232,245,.8)';
    c.font = '400 32px Poppins, sans-serif';
    c.fillText('calling', W / 2, 176);
    c.fillStyle = '#fff';
    c.font = '500 60px Poppins, sans-serif';
    c.fillText('Muhannad', W / 2, 246);
    // his mark, in a ring
    c.fillStyle = 'rgba(2,14,22,.55)';
    c.strokeStyle = 'rgba(140,240,255,.75)';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(W / 2, 480, 118, 0, 7);
    c.fill();
    c.stroke();
    c.fillStyle = '#4be8ff';
    c.font = '700 74px Poppins, sans-serif';
    c.fillText('<MA/>', W / 2, 505);
    // a receiver on either button; one of them lies down
    [['#e5484d', 0.27, 2.36], ['#2fbf71', 0.73, 0]].forEach(([fill, x, turn]) => {
      c.save();
      c.translate(W * x, H - 180);
      c.fillStyle = fill;
      c.beginPath();
      c.arc(0, 0, 62, 0, 7);
      c.fill();
      c.rotate(turn);
      c.strokeStyle = '#fff';
      c.lineCap = 'round';
      c.lineWidth = 11;
      c.beginPath();
      c.arc(22, -22, 40, Math.PI * 0.5, Math.PI);
      c.stroke();
      c.lineWidth = 19;
      c.beginPath();
      c.moveTo(-19, -25);
      c.lineTo(-13, -13);
      c.moveTo(13, 13);
      c.lineTo(25, 19);
      c.stroke();
      c.restore();
    });
  });
  t.add(sheet(w - 0.09, h - 0.09, 0.13), '#ffffff', { map: call, glow: 0.95, gloss: 0.6, to: body }).position.z = 0.074;
  const arcs = [0, 1, 2].flatMap(i =>
    [0, Math.PI].map(side => {
      const m = t.light(THREE.Mesh, new THREE.RingGeometry(0.985, 1, 40, 1, side - 0.62, 1.24), CYAN);
      m.userData.i = i;
      return m;
    })
  );
  let rang = -1;
  return {
    ...t,
    wake: () => (rang = -1),
    move(p, time, since) {
      const { v } = p.act;
      const at = since % RING;
      const on = calm ? 0 : v * smoothstep(at, 0, 0.08) * (1 - smoothstep(at, 0.85, 1.1));
      body.rotation.z = on * 0.055 * Math.sin(time * 46);
      body.position.x = on * 0.018 * Math.sin(time * 61);
      const count = Math.floor(since / RING);
      // twice, and then it only shows it
      if (v > 0.25 && count !== rang) {
        rang = count;
        if (count < 2) sounds.ring();
      }
      arcs.forEach(m => {
        const u = calm ? 0.35 + m.userData.i * 0.2 : (at / 1.7 - m.userData.i * 0.16);
        m.scale.setScalar(0.85 + 0.75 * Math.max(0, u));
        m.material.uniforms.uAlpha.value =
          p.alpha * p.light * v * 0.7 * (calm ? 0.6 : smoothstep(u, 0, 0.15) * (1 - smoothstep(u, 0.4, 1)));
      });
    },
  };
};

const MAKE = { LINKEDIN: badge, EMAIL: envelope, PHONE: phone };

const FLOOR = -1.12; // below the middle of each

const make = () => {
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;
  group.visible = false;
  const things = Object.fromEntries(
    Object.entries(MAKE).map(([label, build]) => {
      const it = build();
      // what it does by itself, inside of where it is
      const place = new THREE.Group();
      place.add(it.group);
      const glow = (w, h) => {
        const m = it.light(THREE.Mesh, new THREE.PlaneGeometry(w, h), '#2fb9dc', GLOW_FRAG);
        place.add(m); // it stays as it is while the thing turns
        return m;
      };
      const pool = glow(2.7, 0.34);
      pool.position.y = FLOOR;
      const halo = glow(4.6, 4.2); // a lamp behind it
      halo.position.z = -0.9;
      halo.renderOrder = LAYER.brain + 3;
      const under = mirror(it.group);
      under.group.scale.y = -1;
      under.group.position.y = 2 * FLOOR;
      place.add(under.group);
      group.add(place);
      return [label, { ...it, place, pool, halo, under, awake: false, since: 0 }];
    })
  );
  return { group, things, page: new THREE.Matrix4(), time: 0 };
};

const ContactThings = () => {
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
    const stage = contactTracker.current;
    all.group.visible = !!stage && stage.alpha > 0.01;
    if (!all.group.visible) return;
    const dt = Math.min(0.05, delta);
    all.time += dt;
    stage.panels.forEach(p => {
      const it = all.things[p.label];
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
      it.group.rotation.set(p.pitch, p.yaw, 0);
      it.shared.uAlpha.value = p.alpha;
      it.shared.uLight.value = p.light;
      it.shared.uHot.value = Math.max(p.hot.v, p.out.v);
      it.pool.material.uniforms.uAlpha.value = p.alpha * p.light * (0.3 + 0.35 * p.act.v);
      it.halo.material.uniforms.uAlpha.value = p.alpha * p.light * (0.2 + 0.2 * p.act.v);
      it.shared.uFloor.value = p.y + FLOOR * p.size;
      it.move(p, all.time, it.since);
      it.under.move(p.mirror);
    });
    all.group.matrix.copy(fromPage(camera, all.page));
    all.group.matrixWorldNeedsUpdate = true;
  });

  return <primitive object={all.group} />;
};

export default ContactThings;
