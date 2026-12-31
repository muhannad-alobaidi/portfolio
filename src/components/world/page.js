/*
  One camera for the whole site. "Page space" is what it sees, measured on a
  plane in front of it: 0,0 is the middle of the window, HALF is half its height,
  and z points at the viewer. Anything that belongs to the page rather than to a
  place (the name, the ask bot, the brain) lives there and travels with the
  camera; everything else is in the world. Both use the same units.
*/
import * as THREE from 'three';

export const FOV = 75;
export const HALF = 3.5; // half the window's height, in page units
export const PLANE = HALF / Math.tan((FOV / 2) * (Math.PI / 180)); // its distance

const near = new THREE.Matrix4().makeTranslation(0, 0, PLANE);
const away = new THREE.Matrix4().makeTranslation(0, 0, -PLANE);

/* the matrix from the world to the page, for the camera as it is right now */
export const toPage = (camera, out) =>
  out.multiplyMatrices(near, camera.matrixWorldInverse);

/* and back */
export const fromPage = (camera, out) =>
  out.multiplyMatrices(camera.matrixWorld, away);

/* Where the room is seen from. In a window taller than it is wide the camera
   stands `back`, and goes round the middle of the desk instead of round him. */
export const framing = ({ width, height }) => {
  const tall = Math.max(0, 1 - width / height);
  return { back: 1 + 0.8 * tall, look: [0, 2, 1.3 * Math.min(1, tall * 2)] };
};

/* where OrbitControls settles from its starting position */
const first = framing({ width: window.innerWidth, height: window.innerHeight });
const look = new THREE.Vector3(...first.look);
export const START = {
  look,
  pos: new THREE.Vector3(7.4, 4.27, 0).multiplyScalar(first.back).add(look),
};

/* What the scenes tell the painter: how much of the room shows (0..1), and what
   to do to the picture once it is drawn (the reveal's bloom). `ear` is where
   the camera is going to leave the room. */
export const paint = { room: 0, warm: 0, after: null, ear: new THREE.Vector3(0.35, 4.35, 0.44) };

/* renderOrder. What the room draws stays below the veil, which fades it. */
export const LAYER = { veil: 10, sky: 11, tunnel: 15, brain: 20, trail: 30, bots: 31, robot: 32 };

/*
  For things made of light: they add to what is behind them. The shader has to
  end in lit(colour). It is tempting to leave alpha at 0, as light covers nothing,
  but a browser on a wide-gamut screen divides by alpha to convert the colours,
  and drops whatever has none.
*/
export const LIGHT = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
};
export const LIT = /* glsl */ `
vec4 lit(vec3 c) { c = clamp(c, 0.0, 1.0); return vec4(c, max(c.r, max(c.g, c.b))); }
`;

/* The shaders of our own things decide where they go; three can't cull them. */
export const everywhere = o => {
  o.frustumCulled = false;
  return o;
};
