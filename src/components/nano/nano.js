/*
  What the swarm, the robot and the scenes tell each other. Read and written
  every frame, so it is a plain object and never React state.
*/
import * as THREE from 'three';
import { HALF, PLANE } from '../world/page';

export const nano = {
  // where the reveal's beams start: { emitters: [Vector3], center: Vector3 }
  rig: null,
  released: false, // the beams are off, the projectors may go
  assembled: false, // the projectors are in place, the reveal may start

  // the robot. The swarm decides when it is solid and where (NanoSwarm), the
  // robot itself what it does there (Robot)
  solid: 0, // how much of it there is, 0..1
  at: null, // 'desk' | 'dock'
  stays: false, // nobody has called it away
  body: new THREE.Matrix4(), // it, in the room
  form: 'fly', // the pose it is in there
  touring: false,
  visit: null, // pick a spot in the room and a way to get there
  cheer: null,
  order: null, // sends it to pick up the globe
  command: null, // tells it what to do: a key of COMMANDS in life.js
  helping: false, // it has his mouse, and he sits back meanwhile
  thanked: -1e9, // ms: when he nodded at it for that
  notice: null, // { at: Vector3, until: ms }: something in the room he should look at

  onAct: null, // told what they show on the home screen, as they set off (HeroRole)

  crowd: 1, // share of the bots this machine can take, 0..1
  core: null, // { x, y } of the brain in CSS px
  mood: 'idle', // of the ask bot: idle | listen | think | talk
  onDock: null, // told when it is ready to be asked, and when it no longer is
  guide: null, // inside a node: where it should be, and looking at what (brain/guide.js)
  near: false, // it is there
  act: null, // what it should do there once: point, wave
  where: null, // on the page: where it really is, { x, y, unit, z }
};

/* the ask bot's spot in the brain section, CSS px: centre and size of one unit */
export function dock(width, height) {
  return width < 768
    ? { x: 48, y: height - 62, unit: 52 }
    : { x: 92, y: height - 84, unit: 88 };
}

/*
  A spot on the page (see world/page.js), `lift` px higher. The matrix leans
  along the line of sight: this far off the middle a wide lens would stretch the
  robot, and this way it looks as it would straight ahead.
*/
export function spotMatrix(d, { width, height }, out, lift = 0) {
  const { z = 0 } = d; // closer, but no larger
  const px = ((2 * HALF) / height) * (1 - z / PLANE);
  const x = (d.x - width / 2) * px;
  const y = (height / 2 - d.y + lift) * px;
  const unit = d.unit * px;
  return out.set(
    unit, 0, (-x / (PLANE - z)) * unit, x,
    0, unit, (-y / (PLANE - z)) * unit, y,
    0, 0, unit, z,
    0, 0, 0, 1
  );
}

/* palette of a bot, carried in the integer part of its target's w */
export const TINT = { swarm: 0, shell: 1, dark: 2, glow: 3, amber: 4, joint: 5 };
