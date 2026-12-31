/*
  Two more presents for the robot: a dog (pup.js), and a remote control with one
  button, which it is told not to press. That one switches off gravity.
*/
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sounds } from '../../utils/sound';
import { confetti, createParcel } from './gifts';
import { createPup } from './pup';
import { ball, fuse, rod, spring, weightless } from './shapes';

const { damp, smoothstep } = THREE.MathUtils;

export const PUP = new THREE.Vector3(-3.72, 0.06, -3.62);
export const REMOTE = new THREE.Vector3(-2.85, 0.06, -4.45);
const TALL = 0.44;

function createBox(paper, at, red, gold, delay, calm) {
  const parcel = createParcel(paper, { w: 0.54, tall: TALL, red, gold, name: 'Robot' });
  parcel.group.position.copy(at);
  parcel.group.rotation.y = 0.2;
  const bits = confetti();
  bits.position.copy(at).y += TALL;
  let age = 0;
  let since = 0;
  const it = {
    group: parcel.group,
    bits,
    opened: false,
    shake: 0,
    get ready() {
      return age > delay + 0.9;
    },
    get since() {
      return it.opened ? since : 0;
    },
    open() {
      it.opened = true;
      it.shake = since = 0;
      bits.material.uniforms.uAge.value = 0;
      sounds.pop();
    },
    step(dt, up) {
      if (up) age += dt;
      since += dt;
      const k = calm ? +up : spring((age - delay) / 0.9);
      const gone = it.opened ? smoothstep(since, 5, 5.7) : 0;
      parcel.group.visible = k > 0 && gone < 1;
      parcel.group.scale.setScalar(Math.max(1e-3, k * (1 - gone)));
      parcel.group.rotation.z = Math.sin(since * 34) * 0.07 * it.shake;
      parcel.group.position.y = at.y + Math.abs(Math.sin(since * 17)) * 0.07 * it.shake;
      parcel.lift(it.since);
      const { uAge } = bits.material.uniforms;
      uAge.value = Math.min(9, uAge.value + dt);
      bits.visible = uAge.value < 4.8;
    },
    dispose() {
      parcel.dispose();
      bits.geometry.dispose();
      bits.material.dispose();
    },
  };
  return it;
}

function sign() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const g = c.getContext('2d');
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const paint = () => {
    g.fillStyle = '#ffd257';
    g.fillRect(0, 0, 256, 96);
    g.fillStyle = '#1a1206';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 40px Poppins, sans-serif';
    g.fillText('DO NOT', 128, 28);
    g.fillText('PRESS', 128, 70);
    map.needsUpdate = true;
  };
  paint();
  document.fonts?.load('700 40px Poppins').then(paint, () => {});
  return map;
}

/* stands on its end; the button faces +z */
function createRemote() {
  const o = new THREE.Group();
  const tilt = new THREE.Group(); // up at whoever looks down at it
  tilt.rotation.x = -0.5;
  o.add(tilt);
  const plastic = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.15 });
  const hot = new THREE.MeshStandardMaterial({ color: '#e01b30', emissive: '#ff1a30', emissiveIntensity: 0.5, roughness: 0.25 });
  const map = sign();
  const paper = new THREE.MeshStandardMaterial({ map, roughness: 0.7 });
  const body = new THREE.Mesh(
    fuse(
      [new RoundedBoxGeometry(0.25, 0.36, 0.075, 4, 0.03).translate(0, 0.18, 0), '#1b242d'],
      [new THREE.TorusGeometry(0.081, 0.013, 10, 32).translate(0, 0.235, 0.038), '#c9d3da'],
      [rod(0.006, 0.2, 8).translate(0.085, 0.45, 0), '#c9d3da'],
      [ball(0.017, 0.085, 0.555, 0), '#ffb44d']
    ),
    plastic
  );
  const button = new THREE.Mesh(new THREE.SphereGeometry(0.07, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1).rotateX(Math.PI / 2), hot);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.071), paper);
  plate.position.set(0, 0.082, 0.039);
  tilt.add(body, button, plate);
  o.visible = false;
  let down = 0;
  return {
    o,
    press: () => (down = 1),
    step(dt, t) {
      down = Math.max(0, down - dt * 3.5);
      button.position.set(0, 0.235, 0.036 - 0.026 * Math.sin(down * Math.PI));
      hot.emissiveIntensity = 0.5 + 0.35 * Math.sin(t * 5) + down * 2;
    },
    dispose() {
      for (const m of [body, button, plate]) m.geometry.dispose();
      for (const m of [plastic, hot, map, paper]) m.dispose();
    },
  };
}

export function createExtras(calm) {
  const group = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12, side: THREE.DoubleSide });
  const kennel = createBox(paper, PUP, '#5b38a6', '#ffd98a', 2.9, calm);
  const secret = createBox(paper, REMOTE, '#d9641a', '#fff4e2', 3.1, calm);
  const pup = createPup(calm);
  const remote = createRemote();
  const toy = new THREE.Mesh(ball(0.075), new THREE.MeshStandardMaterial({ vertexColors: false, color: '#e0263a', roughness: 0.4 }));
  toy.visible = false;
  const light = [weightless(kennel.group, PUP, 4), weightless(secret.group, REMOTE, 5)];
  group.add(...light.map(l => l.pivot), kennel.bits, secret.bits, pup.root, remote.o, toy);

  let off = false;
  let loose = 0; // 0 as heavy as ever .. 1 no weight
  let rate = 0;
  let held = false;
  const rest = () => {
    remote.o.position.copy(REMOTE);
    remote.o.quaternion.identity();
    remote.o.scale.setScalar(1);
  };
  return {
    group,
    kennel,
    secret,
    pup,
    remote,
    toy,
    light,
    owns: o => o === remote.o,
    /* gravity, on and off */
    gravity(on) {
      if (off === !on) return;
      off = !on;
      rate = 0;
    },
    get loose() {
      return loose;
    },
    take: () => (held = true),
    putDown() {
      held = false;
      off = false;
      toy.visible = false;
      if (secret.opened) rest();
      if (kennel.opened && !pup.root.visible) pup.appear(PUP);
      if (kennel.opened) pup.settle();
    },
    step(dt, t, up) {
      kennel.step(dt, up);
      secret.step(dt, up);
      if (secret.opened && !held && secret.since < 5.7) {
        const r = smoothstep(secret.since, 0.15, 1.5);
        remote.o.visible = true;
        remote.o.position.copy(REMOTE).y += 0.05 + 0.75 * r;
        remote.o.scale.setScalar(0.5 + 0.5 * r);
      }
      remote.step(dt, t);
      if (off) loose = damp(loose, 1, 0.9, dt);
      else if (loose > 0) {
        // and down it all comes
        rate += 7 * dt;
        loose = Math.max(0, loose - rate * dt);
        if (!loose) {
          sounds.thud(0.7);
          sounds.clink();
        }
      }
      pup.float(loose);
      pup.step(dt, t);
    },
    dispose() {
      [kennel, secret, pup, remote].forEach(o => o.dispose());
      paper.dispose();
      toy.geometry.dispose();
      toy.material.dispose();
    },
  };
}
