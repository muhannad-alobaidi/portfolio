/*
  The workstation without gravity: the desk, the chair, everything on the desk and
  him, each on its own way up, and he does not take it calmly.

  Nothing is moved for good. apply() is the last to touch the room in a frame and
  undo() the first in the next, so whoever else moves these things (the typing
  clip, his mouse, his phone, the robot) finds them where they belong.
*/
import * as THREE from 'three';
import { phoneProp } from '../../utils/stage';

const { smoothstep } = THREE.MathUtils;

/* [how high, how far it turns about x, y and z, how late it leaves (0..1)] */
const DRIFT = {
  desk: [0.42, 0.035, 0.05, 0.03, 0.12],
  chair: [0.3, 0.1, 0.45, 0.08, 0.2],
  him: [1.25, 0.16, 0.22, 0.13, 0.25],
  monitor: [1.15, 0.13, 0.2, 0.1, 0.1],
  keyboard: [1.25, 0.35, 0.3, 0.3, 0],
  mouse: [1.75, 1.1, 1.3, 0.9, 0],
  pad: [0.8, 0.2, 0.3, 0.25, 0.08],
  laptop: [1.15, 0.3, 0.4, 0.25, 0.06],
  tray: [0.85, 0.12, 0.25, 0.14, 0.1],
};
const SMALL = [1.6, 0.7, 1, 0.7, 0]; // whatever else lies about
const APART = 0.75; // and how far that goes sideways

/* of muha/desk.glb: the parts of the laptop, and what comes loose by itself */
const LAPTOP = /^mesh_4_(1[89]|2[0-6])$/;
const LOOSE = [
  ['mesh_0'], ['mesh_0_1'], ['mesh_0_2'], ['mesh_0_3'], ['mesh_0_4'], ['mesh_0_5', 'mesh_0_6'], ['mesh_0_8'],
  ['mesh_4_1'], ['mesh_4_2'], ['mesh_4_17'],
  ...[2, 3, 4, 5, 6, 7].map(n => [`paper_A400${n}`]),
];

const move = new THREE.Matrix4();
const turn = new THREE.Matrix4();
const local = new THREE.Matrix4();
const angles = new THREE.Euler();

function collect(scene) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const items = [];
  const add = (name, parts, how = DRIFT[name], aside = 0) => {
    parts = parts.filter(Boolean);
    if (!parts.length) return;
    box.makeEmpty();
    const parents = new Map();
    for (const o of parts) {
      box.expandByObject(o);
      if (!parents.has(o.parent)) parents.set(o.parent, []);
      parents.get(o.parent).push({ o, auto: true, home: new THREE.Matrix4() });
    }
    const way = items.length * 2.4; // never two the same way
    items.push({
      how, parents,
      seed: items.length * 1.7 + 1,
      middle: box.getCenter(new THREE.Vector3()),
      x: Math.cos(way) * aside,
      z: Math.sin(way) * aside,
    });
  };
  const get = name => scene.getObjectByName(name);

  add('desk', [get('mesh_0_7')]);
  add('chair', [get('RootNode001')]);
  add('him', [get('Armature001')]);
  items.at(-1).middle.set(0, 2.6, 0); // skinned, so its box says little
  const on = { monitor: [], keyboard: [], mouse: [], pad: [] };
  const [size, at] = [new THREE.Vector3(), new THREE.Vector3()];
  for (const o of get('RootNode')?.children ?? []) {
    box.setFromObject(o).getCenter(at);
    box.getSize(size);
    if (at.z > 2.3 || at.y > 2.9) on.monitor.push(o);
    else if (/^(Object|Text)/.test(o.name)) on.keyboard.push(o);
    else (size.x > 0.8 ? on.pad : on.mouse).push(o);
  }
  for (const name in on) add(name, on[name]);
  const laptop = [get('laptop_pane')];
  scene.traverse(o => LAPTOP.test(o.name) && laptop.push(o));
  add('laptop', laptop);
  add('tray', [get('mesh_4')]);
  LOOSE.forEach((names, i) => {
    const [high, ...rest] = SMALL;
    add(names[0], names.map(get), [high * (0.65 + ((i * 0.37) % 0.75)), ...rest], APART);
  });
  add('phone', [phoneProp.group], SMALL, 0.3);
  return items;
}

/*
  Him. Where each limb points, in the room (he faces +z, his left is +x): first
  his arms fly up, then he paddles about.
*/
const LIMBS = [
  ['LeftArm', 'LeftForeArm', [0.75, 0.5, 0.35], [0.95, -0.05, 0.35]],
  ['LeftForeArm', 'LeftHand', [0.35, 0.9, 0.3], [0.7, 0.35, 0.65]],
  ['RightArm', 'RightForeArm', [-0.75, 0.5, 0.35], [-0.95, -0.05, 0.35]],
  ['RightForeArm', 'RightHand', [-0.35, 0.9, 0.3], [-0.7, 0.35, 0.65]],
  ['LeftUpLeg', 'LeftLeg', [0.3, 0.1, 1], [0.28, -0.6, 0.75]],
  ['LeftLeg', 'LeftFoot', [0.12, -0.55, 0.8], [0.12, -0.85, -0.45]],
  ['RightUpLeg', 'RightLeg', [-0.3, 0.1, 1], [-0.28, -0.6, 0.75]],
  ['RightLeg', 'RightFoot', [-0.12, -0.55, 0.8], [-0.12, -0.85, -0.45]],
];
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);

function createPanic(find) {
  const limbs = LIMBS.map(([name, end, shock, swim], i) => ({
    bone: find(name),
    end: find(end),
    shock: new THREE.Vector3(...shock).normalize(),
    swim: new THREE.Vector3(...swim).normalize(),
    leg: i > 3,
    lower: i % 2,
    side: i % 4 < 2 ? 1 : -1,
    was: new THREE.Quaternion(),
  }));
  const joints = [['Spine1', X], ['Head', Y]].map(([name, axis]) => ({ bone: find(name), axis, was: new THREE.Quaternion() }));
  const [a, b, to] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const [q, p] = [new THREE.Quaternion(), new THREE.Quaternion()];
  // turn a bone by q in the room, `k` of the way
  const by = ({ bone, was }, k) => {
    was.copy(bone.quaternion);
    bone.parent.getWorldQuaternion(p);
    bone.quaternion.premultiply(p).premultiply(q).premultiply(p.invert());
    bone.quaternion.slerpQuaternions(was, q.copy(bone.quaternion), k);
    bone.updateMatrixWorld(true);
  };
  return {
    /* `k`: 0 as he was .. 1 all of it; `t`: seconds since it began */
    pose(k, t) {
      const calmer = smoothstep(t, 1.6, 4);
      const wild = 1 - 0.72 * calmer;
      const pace = 9 - 6.4 * calmer;
      // the beat slows down without a jump: its integral, not pace * t
      const s = Math.min(t, 1.6);
      const u = Math.min(Math.max(t - 1.6, 0) / 2.4, 1);
      const beat = 9 * s + 2.4 * (9 * u - 6.4 * (u ** 3 - u ** 4 / 2)) + pace * Math.max(0, t - 4);
      const [back, head] = joints;
      q.setFromAxisAngle(X, -0.2 * (1 - calmer) + 0.1 * calmer + 0.05 * Math.sin(beat * 0.5));
      by(back, k);
      for (const l of limbs) {
        l.end.getWorldPosition(b);
        l.bone.getWorldPosition(a);
        to.lerpVectors(l.shock, l.swim, calmer);
        // legs in turn; arms nearly together, the forearms behind
        const w = Math.sin(beat * (l.leg ? 0.8 : 1) + (l.leg ? l.side * 1.57 : l.side * 0.5) - l.lower * 0.9);
        if (l.leg) to.z += w * 0.5 * wild;
        else {
          to.y += w * 0.5 * (0.45 + 0.55 * wild);
          to.z += Math.cos(beat * 0.9 + l.side) * 0.25;
        }
        q.setFromUnitVectors(b.sub(a).normalize(), to.normalize());
        by(l, k);
      }
      // what is going on, left and right
      q.setFromAxisAngle(Y, Math.sin(t * 2.1) * 0.55 * (1 - 0.5 * calmer));
      by(head, k);
    },
    undo() {
      for (const o of [...limbs, ...joints]) o.bone.quaternion.copy(o.was);
    },
  };
}

/* `find` gives a bone of his by name */
export function createAdrift(scene, find) {
  let items = null;
  let panic = null;
  let moved = false;
  let since = 0;
  return {
    undo() {
      if (!moved) return;
      moved = false;
      panic.undo();
      for (const { parents } of items)
        for (const parts of parents.values())
          for (const part of parts) {
            part.o.matrix.copy(part.home);
            part.o.matrixAutoUpdate = part.auto;
            part.o.matrixWorldNeedsUpdate = true;
          }
    },
    /* `k`: 0 as heavy as ever .. 1 no weight */
    apply(k, t, dt) {
      if (k <= 0) {
        since = 0;
        return;
      }
      items ??= collect(scene);
      panic ??= createPanic(find);
      moved = true;
      since += dt;
      panic.pose(smoothstep(k, 0.28, 0.7), since);
      for (const { how, seed, middle, x: dx, z: dz, parents } of items) {
        const [high, x, y, z, late] = how;
        const f = smoothstep(k, late, 1);
        const lift = f * high * (1 + 0.09 * Math.sin(t * 0.9 + seed));
        angles.set(f * x * Math.sin(t * 0.5 + seed), f * y * Math.sin(t * 0.36 + seed * 2), f * z * Math.sin(t * 0.43 + seed * 3));
        move
          .makeTranslation(middle.x + dx * f, middle.y + lift, middle.z + dz * f)
          .multiply(turn.makeRotationFromEuler(angles))
          .multiply(turn.makeTranslation(-middle.x, -middle.y, -middle.z));
        for (const [parent, parts] of parents) {
          local.copy(parent.matrixWorld).invert().multiply(move).multiply(parent.matrixWorld);
          for (const part of parts) {
            const { o } = part;
            part.auto = o.matrixAutoUpdate;
            if (part.auto) o.updateMatrix();
            part.home.copy(o.matrix);
            o.matrixAutoUpdate = false;
            o.matrix.premultiply(local);
            o.matrixWorldNeedsUpdate = true;
          }
        }
      }
    },
  };
}
