/*
  The globe on his cabinet, which the robot can't leave alone. It is a mesh of the
  desk model, moved by its own matrix: pushed along the top, over the edge, down
  to the floor, where it bounces and stays until the robot is sent to get it or the
  room is out of sight.
*/
import * as THREE from 'three';

const NAME = 'mesh_0_2';
/* the model as measured, from its middle: the ball sits high, the foot is a disc */
const BALL = { up: 0.07, r: 0.21 };
const FOOT = { down: 0.34, r: 0.15 };
const FLOOR = 0.06;
const GRAVITY = 11; // of a small thing in no hurry
const LYING = 1.43; // ball and foot both touching
const Z = new THREE.Vector3(0, 0, 1);
const Y = new THREE.Vector3(0, 1, 0);

/* how far below its middle it reaches, tipped over by `a` */
const reach = a => {
  const c = Math.cos(a);
  return Math.max(BALL.r - BALL.up * c, FOOT.down * c + FOOT.r * Math.abs(Math.sin(a)));
};

/* `hit(at, force)` hears about every bounce. */
export function takeGlobe(scene, hit) {
  const mesh = scene.getObjectByName(NAME);
  if (!mesh) return null;
  mesh.updateWorldMatrix(true, false);
  const world = mesh.matrixWorld.clone();
  const home = new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3());
  const parent = mesh.parent.matrixWorld.clone().invert();
  mesh.matrixAutoUpdate = false;

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const spin = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const at = home.clone();
  const speed = new THREE.Vector3();
  let tip = 0;
  let turn = 0;
  let tipping = 0;
  let state = 'up'; // up | falling | down | held
  const from = { at: new THREE.Vector3(), tip: 0, upright: 0 };

  const place = () => {
    // T(at) · R · T(-home) · where it was
    q.setFromAxisAngle(Z, -tip).multiply(spin.setFromAxisAngle(Y, turn));
    m.compose(at, q, one);
    mesh.matrix
      .makeTranslation(-home.x, -home.y, -home.z)
      .premultiply(m)
      .premultiply(parent)
      .multiply(world);
    mesh.matrixWorldNeedsUpdate = true;
  };

  return {
    at,
    home,
    get up() {
      return state === 'up';
    },
    get height() {
      return at.y - reach(tip) - FLOOR;
    },
    /* along the top, by a hand: it wobbles, and turns a little */
    push(d) {
      at.x += d;
      turn += d * 0.9;
      tip = Math.min(0.12, tip + d * 0.5);
      at.y = home.y;
      place();
    },
    fall() {
      if (state !== 'up') return;
      state = 'falling';
      speed.set(0.95, 0.5, 0.06);
      tipping = 3.1;
    },
    get down() {
      return state === 'down';
    },
    /* by both hands: carry() takes it from where it is now to `to`, upright */
    take() {
      state = 'held';
      from.at.copy(at);
      from.tip = tip;
      from.upright = Math.round(tip / (Math.PI * 2)) * Math.PI * 2;
    },
    carry(to, k) {
      at.lerpVectors(from.at, to, k);
      tip = from.tip + (from.upright - from.tip) * k;
      place();
    },
    /* out of its hands: back in its place if that is right below, or down it goes */
    release(drop) {
      if (state !== 'held') return;
      if (drop) {
        state = 'falling';
        speed.set(0.1, 0, 0.1);
        tipping = 1.2;
        return;
      }
      state = 'up';
      at.copy(home);
      tip = turn = 0;
      place();
    },
    reset() {
      if (state === 'up' && at.equals(home) && !tip) return;
      state = 'up';
      at.copy(home);
      tip = turn = tipping = 0;
      place();
    },
    step(dt) {
      if (state === 'down' || state === 'held') return;
      if (state === 'up') {
        // comes back upright after a nudge
        if (tip <= 0) return;
        tip = Math.max(0, tip - dt * 0.35);
        place();
        return;
      }
      speed.y -= GRAVITY * dt;
      at.addScaledVector(speed, dt);
      tip += tipping * dt;
      const low = FLOOR + reach(tip);
      if (at.y <= low) {
        at.y = low;
        const force = -speed.y;
        if (force > 0.5) {
          hit(at, Math.min(1, force / 6));
          speed.y = force * 0.38;
          speed.x *= 0.62;
          speed.z += force * 0.05;
          tipping *= 0.35;
        } else speed.y = 0;
      }
      if (at.y - low < 0.02) {
        // rolls out, and lies down on its side
        const rest = Math.round((tip - LYING) / (Math.PI * 2)) * Math.PI * 2 + LYING;
        tipping += ((rest - tip) * 26 - tipping * 5) * dt;
        speed.x *= Math.exp(-1.9 * dt);
        speed.z *= Math.exp(-1.6 * dt);
        turn += speed.z * dt * 2;
        if (speed.length() < 0.03 && Math.abs(tipping) < 0.03 && Math.abs(rest - tip) < 0.02)
          state = 'down';
      }
      place();
    },
    /* leaves the model as it was found */
    dispose() {
      mesh.matrixAutoUpdate = true;
    },
  };
}
