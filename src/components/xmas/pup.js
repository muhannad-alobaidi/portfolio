/*
  Byte: a very small robot dog, out of the second of the robot's presents. It runs
  where it is told, brings back what is thrown, and lives by the tree after that.
*/
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sounds } from '../../utils/sound';
import { nano } from '../nano/nano';
import { ball, fuse, rod } from './shapes';

const { clamp, damp } = THREE.MathUtils;
const FLOOR = 0.06;
/* where it likes to sit */
const SPOTS = [[-4.8, -2.35], [-4.95, -1.2], [-4.75, -3.2]].map(([x, z]) => new THREE.Vector3(x, FLOOR, z));
const shortest = a => Math.atan2(Math.sin(a), Math.cos(a));

export function createPup(calm) {
  const shell = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.08 });
  const glow = new THREE.MeshBasicMaterial({ color: '#6af0ff', toneMapped: false });
  const all = [];
  const add = (parent, g, material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, material);
    o.position.set(x, y, z);
    parent.add(o);
    all.push(o);
    return o;
  };
  const pivot = (parent, x, y, z) => {
    const o = new THREE.Group();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const [white, joint, dark, red] = ['#dbe5ec', '#25333f', '#06121b', '#c1152a'];
  const root = new THREE.Group();
  const body = pivot(root, 0, 0.19, 0);
  add(
    body,
    fuse(
      [new RoundedBoxGeometry(0.17, 0.15, 0.3, 4, 0.065), white],
      [new RoundedBoxGeometry(0.176, 0.05, 0.2, 3, 0.02).translate(0, -0.05, 0), joint],
      // a red collar and its bell
      [new THREE.TorusGeometry(0.068, 0.018, 8, 24).rotateX(0.5).translate(0, 0.055, 0.135), red],
      [ball(0.024, 0, 0.0, 0.185), '#f0c04e']
    ),
    shell
  );
  const head = pivot(body, 0, 0.11, 0.17);
  add(
    head,
    fuse(
      [new RoundedBoxGeometry(0.23, 0.18, 0.18, 4, 0.075).translate(0, 0.06, 0.02), white],
      [new RoundedBoxGeometry(0.18, 0.1, 0.03, 3, 0.014).translate(0, 0.078, 0.1), dark],
      [new RoundedBoxGeometry(0.1, 0.066, 0.08, 3, 0.03).translate(0, 0.012, 0.125), white],
      [ball(0.019, 0, 0.034, 0.166), dark]
    ),
    shell
  );
  const eyes = [-0.045, 0.045].map(x => add(head, new RoundedBoxGeometry(0.03, 0.048, 0.012, 3, 0.006), glow, x, 0.084, 0.116));
  const ears = [-1, 1].map(s => {
    const ear = pivot(head, s * 0.108, 0.12, 0.01);
    add(ear, fuse([new RoundedBoxGeometry(0.03, 0.13, 0.08, 3, 0.014).translate(s * 0.012, -0.055, 0), joint]), shell);
    return ear;
  });
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => {
    const leg = pivot(body, x * 0.062, -0.05, z * 0.1);
    add(leg, fuse([rod(0.021, 0.1, 10).translate(0, -0.05, 0), joint], [new RoundedBoxGeometry(0.052, 0.04, 0.068, 3, 0.018).translate(0, -0.12, 0.008), white]), shell);
    return leg;
  });
  const tail = pivot(body, 0, 0.05, -0.145);
  add(tail, fuse([rod(0.009, 0.13, 8).translate(0, 0.065, 0), joint], [ball(0.024, 0, 0.14, 0), '#ffb44d']), shell);
  root.visible = false;
  root.scale.setScalar(1.25);

  const at = root.position;
  const to = new THREE.Vector3();
  const hop = { t: 1, from: new THREE.Vector3(), high: 0, takes: 0.7 };
  const him = new THREE.Vector3();
  let yaw = 0;
  let stride = 0;
  let speed = 0;
  let pace = 1.7;
  let going = false;
  let sit = 0;
  let own = false; // left to itself
  let bored = 5;
  let bark = 0;
  let float = 0;
  const heading = p => Math.atan2(p.x - at.x, p.z - at.z);

  const pup = {
    root,
    get busy() {
      return going || hop.t < 1;
    },
    /* where its mouth is, for what it carries */
    mouth: out => out.set(0, 0.0, 0.2).applyMatrix4(head.matrixWorld),
    bark() {
      bark = 1;
      sounds.bark();
    },
    appear(p) {
      at.copy(p);
      root.visible = true;
      own = false;
    },
    leap(p, high = 0.9, takes = 0.75) {
      hop.from.copy(at);
      to.copy(p);
      Object.assign(hop, { t: 0, high, takes });
      going = false;
      if (to.distanceTo(at) > 0.05) yaw = heading(to);
      sounds.leap();
    },
    run(p, fast = 2.3) {
      to.copy(p);
      pace = fast;
      going = true;
      own = false;
    },
    free() {
      own = true;
      bored = 6;
    },
    /* no weight at all, 0..1 */
    float: k => (float = k),
    /* wherever it was: on the floor, and on its own */
    settle() {
      if (!root.visible) return;
      hop.t = 1;
      going = false;
      at.copy(SPOTS[0]);
      pup.free();
    },
    step(dt, t) {
      if (!root.visible) return;
      him.setFromMatrixPosition(nano.body);
      if (hop.t < 1) {
        hop.t = Math.min(1, hop.t + dt / hop.takes);
        at.lerpVectors(hop.from, to, hop.t).y += hop.high * 4 * hop.t * (1 - hop.t);
        if (hop.t === 1) sounds.step();
      }
      if (own && !going && !float && (bored -= dt) < 0 && !calm) {
        const next = SPOTS.filter(s => s.distanceTo(at) > 0.5 && s.distanceTo(him) > 0.6);
        bored = 6 + Math.random() * 7;
        if (next.length) {
          to.copy(next[(Math.random() * next.length) | 0]);
          pace = 1;
          going = true;
        }
      }
      let turn = 0;
      if (going) {
        const d = Math.hypot(to.x - at.x, to.z - at.z);
        turn = shortest(heading(to) - yaw);
        speed = damp(speed, pace * Math.max(0.12, Math.cos(turn)) * Math.min(1, d * 3 + 0.15), 8, dt);
        const step = Math.min(d, speed * dt);
        at.x += ((to.x - at.x) / Math.max(d, 1e-4)) * step;
        at.z += ((to.z - at.z) / Math.max(d, 1e-4)) * step;
        at.y = FLOOR;
        if (d < 0.04) going = false;
      } else {
        speed = damp(speed, 0, 10, dt);
        // it only has eyes for the robot
        if (hop.t === 1 && him.distanceTo(at) < 9) turn = shortest(heading(him) - yaw);
      }
      yaw += turn * (1 - Math.exp((going ? -9 : -4) * dt));
      const was = Math.floor(stride / Math.PI);
      stride += speed * dt * 15;
      if (speed > 0.3 && Math.floor(stride / Math.PI) !== was) sounds.step();
      sit = damp(sit, own && !going && !float ? 1 : 0, 5, dt);
      bark = Math.max(0, bark - dt * 3.2);

      const run = clamp(speed / 1.8, 0, 1);
      const lift = calm ? 0 : float;
      root.rotation.set(lift * Math.sin(t * 0.7) * 1.1, yaw + lift * t * 0.5, lift * Math.sin(t * 0.5 + 1) * 0.8);
      body.position.y = 0.19 + Math.abs(Math.sin(stride)) * 0.035 * run - sit * 0.035 + lift * (0.9 + Math.sin(t * 0.9) * 0.12);
      body.rotation.x = -sit * 0.5 + Math.sin(stride) * 0.09 * run;
      const paddle = lift * Math.sin(t * 11) * 0.7;
      legs.forEach((leg, i) => {
        const front = i < 2;
        const phase = i === 0 || i === 3 ? 0 : Math.PI;
        const air = hop.t < 1 ? (front ? -0.9 : 0.9) : 0;
        leg.rotation.x = Math.sin(stride + phase) * 0.85 * run + sit * (front ? 0.5 : -0.95) + air + paddle * (phase ? 1 : -1);
      });
      const up = going ? 0 : clamp((him.y + 0.6 - at.y) / Math.max(0.6, Math.hypot(him.x - at.x, him.z - at.z)), -0.1, 0.8);
      head.rotation.x = damp(head.rotation.x, -up * 0.6 + sit * 0.4 - bark * 0.35, 9, dt);
      head.rotation.z = damp(head.rotation.z, going || calm ? 0 : Math.sin(t * 0.45) > 0.55 ? 0.38 : 0, 5, dt);
      ears.forEach((ear, i) => (ear.rotation.z = (i ? 1 : -1) * (0.16 + 0.5 * Math.abs(Math.sin(stride)) * run + bark * 0.7 + lift * 1.2)));
      tail.rotation.set(-0.7, 0, calm ? 0 : Math.sin(t * (13 + 6 * run)) * 0.55);
      const blink = t % 3.7 < 0.12 ? 0.1 : 1;
      eyes.forEach(e => (e.scale.y = blink));
    },
    dispose() {
      all.forEach(o => o.geometry.dispose());
      shell.dispose();
      glow.dispose();
    },
  };
  // its parts turn about their joints: nothing here is where three expects it
  root.traverse(o => (o.frustumCulled = false));
  return pup;
}
