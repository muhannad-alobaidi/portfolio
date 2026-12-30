/*
  Him with nothing to do: leaning back, a hand at his chin and the other under
  its elbow. There is no clip for that, so his arms are posed here, on top of
  whatever the typing clip has them do, and blended in and out.
*/
import * as THREE from 'three';

const { clamp } = THREE.MathUtils;

/* from the top of his spine: where a wrist goes, which way the elbow points, and
   how the hand lies there (along the fingers, out of the palm) */
const ARMS = {
  Right: {
    wrist: new THREE.Vector3(-0.1, 0.26, 0.86),
    elbow: new THREE.Vector3(-0.35, -1, 0.35),
    along: new THREE.Vector3(0.22, 0.93, -0.12),
    palm: new THREE.Vector3(0.35, 0, -1),
  },
  Left: {
    wrist: new THREE.Vector3(-0.1, -0.62, 0.72),
    elbow: new THREE.Vector3(0.75, -1, 0.05),
    along: new THREE.Vector3(-1, 0.05, 0.16),
    palm: new THREE.Vector3(0.05, 0.75, -0.6),
  },
};
const LEAN = -0.07; // radians, in each of two joints of his back

/* A bone that is also moved by the mixer. That skips tracks that didn't change,
   so what it wrote and what we made of it have to be told apart. */
const own = bone => ({ bone, base: new THREE.Quaternion(), made: new THREE.Quaternion(9) });

const a = new THREE.Vector3();
const b = new THREE.Vector3();
const c = new THREE.Vector3();
const n = new THREE.Vector3();
const to = new THREE.Vector3();
const bend = new THREE.Vector3();
const q = new THREE.Quaternion();
const p = new THREE.Quaternion();
const basis = new THREE.Matrix4();
const X = new THREE.Vector3(1, 0, 0);

/* turn a bone by `q`, in the room */
function turn(bone, by) {
  bone.parent.getWorldQuaternion(p);
  bone.quaternion.premultiply(p).premultiply(by).premultiply(p.invert());
  bone.updateMatrixWorld(true);
}

export function createThinking(find) {
  const back = ['Spine', 'Spine1'].map(name => own(find(name)));
  const top = find('Spine2');
  const arms = Object.entries(ARMS).map(([side, pose]) => ({
    ...pose,
    parts: ['Arm', 'ForeArm', 'Hand'].map(name => own(find(side + name))),
  }));
  const all = [...back, ...arms.flatMap(arm => arm.parts)];
  let was = 0;

  /* `k`: 0 the clip as it is .. 1 all of this; `t` for his breath */
  return function think(k, t) {
    if (!k && !was) return;
    was = k;
    for (const o of all) {
      if (o.bone.quaternion.equals(o.made)) o.bone.quaternion.copy(o.base);
      else o.base.copy(o.bone.quaternion);
    }
    if (k) {
      const breath = Math.sin(t * 1.5) * 0.008;
      for (const { bone } of back) turn(bone, q.setFromAxisAngle(X, (LEAN + breath) * k));
      top.updateWorldMatrix(true, true);

      for (const { parts, wrist, elbow, along, palm } of arms) {
        const [upper, fore, hand] = parts.map(o => o.bone);
        top.getWorldPosition(to).add(wrist);
        to.y += Math.sin(t * 1.5 - 0.4) * 0.008;
        upper.getWorldPosition(a);
        fore.getWorldPosition(b);
        hand.getWorldPosition(c);
        const l1 = a.distanceTo(b);
        const l2 = b.distanceTo(c);
        // the elbow, from the three sides of the triangle
        const reach = to.sub(a);
        const d = clamp(reach.length(), 0.2, (l1 + l2) * 0.995);
        reach.normalize();
        bend.copy(elbow).addScaledVector(reach, -elbow.dot(reach)).normalize();
        const cos = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
        const at = reach.clone().multiplyScalar(cos).addScaledVector(bend, Math.sqrt(1 - cos * cos));
        const end = a.clone().addScaledVector(reach, d);

        turn(upper, q.setFromUnitVectors(n.subVectors(b, a).normalize(), at));
        fore.getWorldPosition(b);
        hand.getWorldPosition(c);
        turn(fore, q.setFromUnitVectors(n.subVectors(c, b).normalize(), end.sub(b).normalize()));

        // a wrist only turns so far: the forearm takes half of it
        const y = along.clone().normalize();
        const x = new THREE.Vector3().crossVectors(y, palm).normalize();
        basis.makeBasis(x, y, new THREE.Vector3().crossVectors(x, y));
        const aim = new THREE.Quaternion().setFromRotationMatrix(basis);
        hand.getWorldQuaternion(p);
        q.copy(aim).multiply(p.invert());
        const axis = end;
        if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        const twist = 2 * Math.atan2(axis.x * q.x + axis.y * q.y + axis.z * q.z, q.w);
        turn(fore, q.setFromAxisAngle(axis, twist * 0.5));
        hand.getWorldQuaternion(p);
        turn(hand, q.copy(aim).multiply(p.invert()));

        for (const o of parts) o.bone.quaternion.slerpQuaternions(o.base, o.bone.quaternion.clone(), k);
        upper.updateMatrixWorld(true);
      }
    }
    for (const o of all) o.made.copy(o.bone.quaternion);
  };
}
