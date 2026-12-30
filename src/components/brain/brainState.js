/*
  Current brain state: what is on his mind, as a handful of pictures circling the
  twin brain, two lines crossed in an X and one level, each with a tail of light. Every 20 seconds they
  sink back into the brain, one after the other, and the next ones come out of
  the half they belong to.
*/
import * as THREE from 'three';
import { LAYER, LIGHT, LIT, everywhere } from '../world/page';
import { drawSign } from './pieces';

const STAY = 20; // seconds
const LEAVE = 1.9; // of those, to come out, and to go back in
const STAGGER = 0.8; // between one and the next
const L = -1;
const R = 1;

/* [sign, the half it comes from]; each round takes the next SEATS of them */
const THOUGHTS = [
  ['gamepad', L], // gaming
  ['terminal', R], // coding
  ['pencil', L], // drawing
  ['dumbbell', L], // workout
  ['phone', R], // building apps

  ['clapper', L], // movies
  ['joystick', R], // game development
  ['nib', L], // tattoos
  ['graph', R], // AI
  ['heart', R], // telemedicine

  ['cube', L], // 3D
  ['lock', R], // security
  ['palette', L], // design
  ['cloud', R],
  ['sparkle', L], // whatever is next
];
/* Radius in half brains, tilt, lean, where it starts. Two make an X, the third
   is level. They pass between the brain and the nodes round it, 2 across and
   0.8 up or down. All at one pace: with these starts nothing ever meets where
   the lines cross. */
const PACE = 0.2;
const ORBITS = [
  { r: 1.26, tilt: 0.26, lean: 0.7, from: 0 },
  { r: 1.26, tilt: 0.26, lean: -0.7, from: 1.65 },
  { r: 1.38, tilt: 0.24, lean: 0, from: 2.4 },
];
/* [orbit, how far round it]: two on a line keep opposite each other */
const SEATS = [
  [0, 0],
  [1, 0],
  [2, 0],
  [0, 0.5],
  [1, 0.5],
];

const SIDE = 160;
function picture([sign, half]) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE;
  const g = canvas.getContext('2d');
  const [light, deep] =
    half < 0 ? ['#ffd9a0', '#ff6f9f'] : ['#b8fbff', '#2fb4f0'];
  const color = g.createLinearGradient(30, 20, 130, 140);
  color.addColorStop(0, light);
  color.addColorStop(1, deep);
  g.beginPath();
  g.arc(SIDE / 2, SIDE / 2, 66, 0, 7);
  g.fillStyle = 'rgba(3, 14, 22, 0.9)';
  g.shadowColor = deep;
  g.shadowBlur = 20;
  g.fill();
  g.shadowBlur = 0;
  g.lineWidth = 4;
  g.strokeStyle = color;
  g.stroke();
  g.translate(SIDE / 2 - 39, SIDE / 2 - 39);
  g.scale(78 / 24, 78 / 24);
  // the same colours, now in the sign's own measure
  const ink = g.createLinearGradient(2, 0, 22, 24);
  ink.addColorStop(0, light);
  ink.addColorStop(1, deep);
  g.fillStyle = g.strokeStyle = ink;
  drawSign(g, sign);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createBrainState(still) {
  const group = new THREE.Group();
  const pictures = THOUGHTS.map(picture);
  const all = ORBITS.map(o => {
    const plane = new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(o.tilt, 0, o.lean, 'ZXY')
    );
    // flat on the floor, then tilted; uv.x is how far round
    const ring = new THREE.TorusGeometry(o.r, 0.005, 5, 200);
    ring.rotateX(-Math.PI / 2).applyMatrix4(plane);
    const line = everywhere(
      new THREE.Mesh(
        ring,
        new THREE.ShaderMaterial({
          ...LIGHT,
          uniforms: {
            uAlpha: { value: 0 },
            uAt: { value: 0 },
            uTail: { value: new THREE.Vector2() },
          },
          vertexShader: `varying float vAt, vNear;
            void main() {
              vAt = uv.x;
              vNear = position.z;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
          fragmentShader: `${LIT}
            uniform float uAlpha, uAt;
            uniform vec2 uTail; // of the first on it, and of the one opposite
            varying float vAt, vNear;
            void main() {
              float behind = fract(uAt - vAt);
              float tail = exp(-behind * 9.0) * uTail.x
                + exp(-fract(behind + 0.5) * 9.0) * uTail.y;
              float near = 0.35 + 0.65 * smoothstep(-1.4, 1.2, vNear);
              gl_FragColor = lit(vec3(0.3, 0.82, 1.0) * (0.3 + tail) * near * uAlpha);
            }`,
        })
      )
    );
    line.renderOrder = LAYER.brain + 3;
    group.add(line);
    return { ...o, plane, line };
  });
  const items = SEATS.map((_, i) => {
    const item = everywhere(
      new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: pictures[i],
          depthWrite: false,
          toneMapped: false,
        })
      )
    );
    item.renderOrder = LAYER.brain + 4;
    group.add(item);
    return item;
  });

  const home = new THREE.Vector3();
  const spot = new THREE.Vector3();
  let clock = 0;
  let gone = 0; // how far round they all are
  return {
    group,
    /* alpha: how much of it shows; reach: px of half the brain; calls back when
       the next thoughts set out */
    step(dt, alpha, reach, onNew) {
      group.visible = alpha > 0.01;
      if (!group.visible) {
        clock = 0;
        return;
      }
      const round = Math.floor(clock / STAY);
      clock += dt;
      if (Math.floor(clock / STAY) > round) onNew();
      // a little larger next to a small brain, and closer to it
      const small = reach < 100;
      const size = small ? 0.34 : 0.27;
      group.scale.setScalar(small ? 0.93 : 1);
      if (!still) gone += dt * PACE;
      all.forEach(({ line, from }) => {
        line.material.uniforms.uAlpha.value = alpha;
        line.material.uniforms.uAt.value = (from + gone) / (Math.PI * 2);
      });
      items.forEach((item, i) => {
        const [which, round] = SEATS[i];
        const o = all[which];
        const angle = o.from + gone + round * Math.PI * 2;
        const t = clock - i * STAGGER;
        const at = ((t % STAY) + STAY) % STAY;
        const turn = Math.max(0, Math.floor(t / STAY));
        const { smoothstep } = THREE.MathUtils;
        const out =
          t < 0
            ? 0
            : smoothstep(at, 0, LEAVE) *
              (1 - smoothstep(at, STAY - LEAVE, STAY));
        const next = (turn * SEATS.length + i) % THOUGHTS.length;
        spot
          .set(Math.cos(angle) * o.r, 0, -Math.sin(angle) * o.r)
          .applyMatrix4(o.plane);
        const near = smoothstep(spot.z, -1.6, 1);
        // out of the front of its half, and round to its line
        home.set(THOUGHTS[next][1] * 0.42, 0.45 - i * 0.22, 0.5);
        item.position.lerpVectors(home, spot, still ? 1 : out);
        item.position.z += still ? 0 : Math.sin(out * Math.PI) * 0.5;
        const s = size * (still ? 1 : 0.15 + 0.85 * out);
        item.scale.setScalar(s);
        item.material.map = pictures[next];
        item.material.opacity =
          alpha * Math.min(1, out * 2.2) * (0.35 + 0.65 * near);
        o.line.material.uniforms.uTail.value.setComponent(round ? 1 : 0, out);
      });
    },
    dispose() {
      pictures.forEach(p => p.dispose());
      all.forEach(({ line }) => {
        line.geometry.dispose();
        line.material.dispose();
      });
      items.forEach(item => item.material.dispose());
    },
  };
}
