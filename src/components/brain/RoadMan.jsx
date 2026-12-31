/* eslint-disable react/no-unknown-property */
/*
  Him, at the last stop of the road (HOST in road.js): he waves as you come up to it,
  and goes on typing, his laptop on one hand. What he says is in chat.js. It is the same model as at the desk, with a skeleton of
  its own; as the file only has him typing, the pose is made here, from the upright
  one he was modelled in.
*/
import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { MUHA_MODEL } from '../modelPaths';
import { extendGLTFLoader } from '../../utils/gltfLoader';
import { prefersReducedMotion } from '../../utils/device';
import { LAYER, PLANE, everywhere, fromPage } from '../world/page';
import { speaking } from '../nano/speech';
import { laptop } from './laptop';
import { HOST, smooth } from './road';
import { pathTracker } from './trackers';

const TALL = 6.69; // in the file
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const TURN = 0.5; // he stands half turned to the robot, so you see what he does
const calm = prefersReducedMotion();
const plain = name => name.replace(/^mixamorig:?/, '').replace(/_\d+$/, '');

function build(nodes) {
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;
  group.visible = false;
  const old = nodes.Wolf3D_Head.skeleton;
  const bones = old.bones.map(b => {
    const bone = new THREE.Bone();
    bone.name = plain(b.name);
    return bone;
  });
  old.bones.forEach((b, i) => {
    const up = old.bones.indexOf(b.parent);
    (up < 0 ? group : bones[up]).add(bones[i]);
  });
  const skeleton = new THREE.Skeleton(bones, old.boneInverses.map(m => m.clone()));
  skeleton.pose();
  group.updateMatrixWorld(true);

  const lamp = { value: 0 };
  const materials = [];
  Object.values(nodes).forEach(o => {
    if (!o.isSkinnedMesh) return;
    const material = o.material.clone();
    // no light of the room's reaches this far: it brings its own
    material.onBeforeCompile = shader => {
      shader.uniforms.uLamp = lamp;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uLamp;')
        .replace(
          '#include <opaque_fragment>',
          `outgoingLight += diffuseColor.rgb * uLamp * (0.3 + 0.85 * max(0.0, dot(normal, normalize(vec3(-0.4, 0.6, 0.7)))))
             + vec3(1.0, 0.72, 0.42) * uLamp * 0.3 * pow(1.0 - abs(normal.z), 3.0);
           #include <opaque_fragment>`
        );
    };
    material.customProgramCacheKey = () => 'road-man';
    material.transparent = true; // comes after the road
    materials.push(material);
    const mesh = everywhere(new THREE.SkinnedMesh(o.geometry, material));
    mesh.bind(skeleton, o.bindMatrix);
    mesh.renderOrder = LAYER.brain + 5;
    group.add(mesh);
  });

  const bone = Object.fromEntries(bones.map(b => [b.name, b]));
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  const [q, p] = [new THREE.Quaternion(), new THREE.Quaternion()];
  // everything below is in his own frame: y up, he faces +z. Where a bone is there
  const rootQ = (o, out) => {
    out.identity();
    for (let n = o; n && n !== group; n = n.parent) out.premultiply(n.quaternion);
    return out;
  };
  /* turns a bone by q, as seen from outside of him */
  const apply = o => {
    rootQ(o.parent, p);
    o.quaternion.premultiply(p).premultiply(q).premultiply(p.invert());
  };
  const turn = (name, axis, angle) => {
    q.setFromAxisAngle(axis, angle);
    apply(bone[name]);
  };
  /* points a bone, toward the next one, that way */
  const aim = (name, next, x, y, z) => {
    a.copy(bone[next].position).applyQuaternion(rootQ(bone[name], p)).normalize();
    q.setFromUnitVectors(a, b.set(x, y, z).normalize());
    apply(bone[name]);
  };
  /* turns it about its own length */
  const twist = (name, next, angle) => {
    a.copy(bone[next].position).applyQuaternion(rootQ(bone[name], p)).normalize();
    q.setFromAxisAngle(a, angle);
    apply(bone[name]);
  };
  /* where a bone is */
  const place = (o, out) => {
    out.set(0, 0, 0);
    for (let n = o; n && n !== group; n = n.parent) out.multiply(n.scale).applyQuaternion(n.quaternion).add(n.position);
    return out;
  };
  const [from, to, elbow, along, pole] = Array.from({ length: 5 }, () => new THREE.Vector3());
  /* which way the two halves of an arm go for its hand to be at `to` */
  const reach = (arm, fore, hand, out) => {
    place(bone[arm], from);
    const one = place(bone[fore], elbow).distanceTo(from);
    const two = place(bone[hand], along).distanceTo(elbow);
    along.subVectors(to, from);
    const d = Math.min(along.length(), (one + two) * 0.995);
    along.normalize();
    const k = (one * one - two * two + d * d) / (2 * d);
    pole.addScaledVector(along, -pole.dot(along)).normalize();
    out.arm.copy(along).multiplyScalar(k).addScaledVector(pole, Math.sqrt(Math.max(0, one * one - k * k)));
    out.fore.copy(along).multiplyScalar(d).sub(out.arm).normalize();
    out.arm.normalize();
    return out;
  };
  const [left, right] = [0, 1].map(() => ({ arm: new THREE.Vector3(), fore: new THREE.Vector3() }));
  /* turns a palm to face up (1) or down (-1), most of it in the forearm */
  const palm = (side, up, share) => {
    for (const [name, next, part] of [[`${side}ForeArm`, `${side}Hand`, 0.6], [`${side}Hand`, `${side}HandMiddle1`, 1]]) {
      place(bone[`${side}Hand`], from);
      along.copy(place(bone[`${side}HandMiddle1`], elbow)).sub(from).normalize();
      place(bone[`${side}HandIndex1`], elbow).sub(place(bone[`${side}HandPinky1`], pole));
      const faces = pole.crossVectors(along, elbow).multiplyScalar(side === 'Left' ? 1 : -1).normalize();
      const want = elbow.set(0, up, 0).addScaledVector(along, -up * along.y).normalize();
      const angle = Math.atan2(from.crossVectors(faces, want).dot(along), faces.dot(want));
      twist(name, next, angle * part * share);
    }
  };
  const lap = laptop();
  group.add(lap.group);
  materials.push(...lap.materials);
  const base = bones.map(o => o.quaternion.clone());
  const home = bone.Hips.position.clone();

  /* `up`: 0..1, how far the arm is raised; `t` seconds; `busy`: 0..1, typing; `look`:
     where to, [side, down] */
  const pose = (t, up, busy, look) => {
    bones.forEach((o, i) => o.quaternion.copy(base[i]));
    const breath = Math.sin(t * 1.7);
    const sway = Math.sin(t * 0.55);
    bone.Hips.position.copy(home);
    bone.Hips.position.x += sway * 0.05;
    turn('Spine', Z, sway * 0.012 + up * 0.03);
    turn('Spine2', X, -0.02 + breath * 0.01);
    turn('Neck', Z, -up * 0.05);
    turn('Neck', Y, look[0] * 0.4);
    turn('Neck', X, look[1] * 0.4);
    turn('Head', Y, look[0] * 0.6 + Math.sin(t * 0.43) * 0.04);
    turn('Head', X, look[1] * 0.6 + breath * 0.008);
    // his feet stay where they are
    const lean = -sway * 0.012;
    aim('LeftUpLeg', 'LeftLeg', 0.1 + lean, -1, 0.02);
    aim('LeftLeg', 'LeftFoot', 0.05 + lean, -1, -0.03);
    aim('RightUpLeg', 'RightLeg', -0.1 + lean, -1, 0.02);
    aim('RightLeg', 'RightFoot', -0.05 + lean, -1, -0.03);
    // the laptop lies on his left hand
    lap.group.position.set(0.12, 4.12 + breath * 0.012, 1.5);
    const at = lap.group.position;
    to.set(at.x + 0.28, at.y - 0.14, at.z - 0.5);
    pole.set(0.5, -1, -0.25);
    reach('LeftArm', 'LeftForeArm', 'LeftHand', left);
    aim('LeftArm', 'LeftForeArm', ...left.arm);
    aim('LeftForeArm', 'LeftHand', ...left.fore);
    aim('LeftHand', 'LeftHandMiddle1', -0.35, -0.04, 1);
    palm('Left', 1, 1);
    // the right one types, and goes up into a wave
    const wag = Math.sin(t * 6.2) * up;
    const mix = THREE.MathUtils.lerp;
    const drift = Math.sin(t * 1.3) * busy;
    to.set(at.x - 0.3 + drift * 0.12, at.y + 0.3 + (1 - busy) * 0.05 + Math.sin(t * 11) * 0.012 * busy, at.z - 0.62);
    pole.set(-0.6, -1, -0.2);
    reach('RightArm', 'RightForeArm', 'RightHand', right);
    aim('RightArm', 'RightForeArm', mix(right.arm.x, -0.92, up), mix(right.arm.y, -0.42, up), mix(right.arm.z, 0.22, up));
    aim('RightForeArm', 'RightHand', mix(right.fore.x, -0.3 + wag * 0.32, up), mix(right.fore.y, 1, up), mix(right.fore.z, 0.2, up));
    aim('RightHand', 'RightHandMiddle1', mix(0.12, -0.16 + wag * 0.5, up), mix(-0.22, 1, up), mix(1, 0.08, up));
    palm('Right', -1, 1 - smooth(0.1, 0.7, up));
    ['Index', 'Middle', 'Ring', 'Pinky'].forEach((name, i) => {
      const tap = Math.max(0, Math.sin(t * (13 + i * 2.3) + i * 1.9)) * busy;
      turn(`RightHand${name}1`, X, (0.22 + 0.32 * tap) * (1 - up));
      turn(`RightHand${name}2`, X, 0.3 * (1 - up));
    });
  };
  return { group, lamp, materials, pose, skeleton, lap, up: 0, busy: 1, look: [0, 0], t: 0, m: new THREE.Matrix4(), page: new THREE.Matrix4(), eye: new THREE.Vector3(), q: new THREE.Quaternion(), at: new THREE.Vector3(), size: new THREE.Vector3() };
}

const RoadMan = () => {
  const { nodes } = useGLTF(MUHA_MODEL, true, true, extendGLTFLoader);
  const man = useMemo(() => build(nodes), [nodes]);
  const gl = useThree(s => s.gl);
  const scene = useThree(s => s.scene);
  const camera = useThree(s => s.camera);
  useEffect(() => {
    man.group.visible = true;
    gl.compile(man.group, camera, scene); // now, not on the way to him
    man.group.visible = false;
    // the shapes and pictures are the model's own
    return () => {
      man.materials.forEach(m => m.dispose());
      man.skeleton.dispose();
      man.lap.dispose();
    };
  }, [man, gl, camera, scene]);

  useFrame((state, delta) => {
    const path = pathTracker.current;
    const s = path?.walk.v ?? 0;
    // gone while you read about another job
    const show = path ? path.alpha * smooth(17, 22, s) * (1 - path.aside.v * (1 - path.panels[path.host].out.v)) : 0;
    man.group.visible = show > 0.01;
    if (!man.group.visible) {
      man.t = 0;
      return;
    }
    const dt = Math.min(delta, 1 / 20);
    man.t = calm ? 0 : man.t + dt;
    // waves as you get here, and goes back to work
    const here = s > HOST.s - 3.5;
    if (!here) man.t %= 1;
    const line = here ? speaking() : null;
    const talks = line?.who === 'host';
    const wave = here && man.t < 5;
    const { damp } = THREE.MathUtils;
    man.up = calm ? 0 : damp(man.up, wave ? 1 : 0, 4.5, dt);
    // in bursts, and not while he talks
    man.busy = calm ? 0 : damp(man.busy, talks || Math.sin(man.t * 0.9) < -0.75 ? 0 : 1, 7, dt);
    // at you, at the robot, or at what he is doing
    const aside = path.aside.v > 0.5 ? -1.1 : 0.45;
    const you = [-TURN, 0.02];
    const robot = [aside, 0.05];
    const look = calm || wave ? you : talks ? (line.to === 'you' ? you : robot) : line?.to === 'host' ? robot : [0.05, 0.42];
    man.look = calm ? you : man.look.map((v, i) => damp(v, look[i], 4, dt));
    man.pose(man.t, man.up, man.busy, man.look);

    man.at.set(...path.him);
    // he stands half turned away from you
    man.eye.set(0, 0, PLANE).applyMatrix4(man.m.copy(path.view).invert()).sub(man.at);
    man.q.setFromAxisAngle(Y, Math.atan2(man.eye.x, man.eye.z) + TURN);
    man.m.compose(man.at, man.q, man.size.setScalar(HOST.high / TALL));
    man.group.matrix.multiplyMatrices(fromPage(state.camera, man.page), path.view).multiply(man.m);
    man.group.matrixWorldNeedsUpdate = true;
    man.lamp.value = 0.9;
    man.materials.forEach(m => (m.opacity = show));
  });

  return <primitive object={man.group} />;
};

export default RoadMan;
