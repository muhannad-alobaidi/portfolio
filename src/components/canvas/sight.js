/*
  Can the camera see a point in the room, or is something in front of it? Asked
  every frame for every label, so it is answered with a few boxes around what is
  big enough to hide things, and not with the models themselves.
*/
import * as THREE from 'three';

/* [x0, y0, z0, x1, y1, z1] */
const BOXES = [
  [-0.78, 1.7, -1.5, 0.92, 4.75, -0.55], // the back of his chair
  [-0.62, 2.0, -0.6, 1.05, 4.0, 0.35], // him
  [-0.12, 4.0, -0.4, 0.68, 4.85, 0.55], // his head
  [-1.72, 2.98, 2.98, 1.34, 4.58, 3.24], // monitor
  [-0.55, 2.62, 3.1, 0.2, 3.6, 3.4], // and its stand
  [-3.85, 2.62, 2.75, -2.3, 3.35, 4.2], // papers
  [-4.7, 2.36, 1.12, 3.05, 2.6, 6.3], // desk
  [1.6, 0.06, -1.25, 3.42, 2.09, 4.4], // cabinet
].map(b => new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]), new THREE.Vector3(b[3], b[4], b[5])));
/* the lid of the laptop stands at an angle: a box in a frame of its own */
const LID = new THREE.Box3(new THREE.Vector3(-0.53, -0.36, -0.06), new THREE.Vector3(0.53, 0.33, -0.01));
const toLid = new THREE.Matrix4()
  .makeRotationY(Math.atan2(0.679, -0.734))
  .setPosition(-2.4835, 3.03, 2.1645)
  .invert();

const ray = new THREE.Ray();
const turned = new THREE.Ray();
const hit = new THREE.Vector3();

export function visible(point, camera) {
  ray.origin.copy(camera.position);
  const far = ray.direction.subVectors(point, ray.origin).length();
  ray.direction.divideScalar(far);
  // things don't hide what is on them
  const blocks = (box, r) => r.intersectBox(box, hit) && hit.distanceTo(r.origin) < far - 0.12;
  return !BOXES.some(b => blocks(b, ray)) && !blocks(LID, turned.copy(ray).applyMatrix4(toLid));
}

/* the same, but it has to stay that way for a moment: no flicker at the edges */
export function watcher() {
  let seen = false;
  let since = 0;
  return (now, dt) => {
    since = now === seen ? 0 : since + dt;
    if (since > 0.18) seen = now;
    return seen;
  };
}
