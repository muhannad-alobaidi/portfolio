/*
  The CV as a sheet of paper: the robot holds it, folds it into a dart along real
  creases, and throws it. It goes once round his head and comes to the visitor,
  where it unfolds again. Also the loose sheets that fly about while the robot
  looks for it.

  The sheet is 1 wide with its middle at 0, its top (the nose) at +y and the
  print on +z. Every crease of a dart runs through the middle of the top edge, so
  it is cut into sectors around that point, and folding only ever turns sectors
  about a line through it.
*/
import * as THREE from 'three';
import { CV_PAGE, deliverCv } from '../../utils/cv';
import { getStage, setStage } from '../../utils/stage';
import { sounds } from '../../utils/sound';
import { everywhere } from '../world/page';
import { nano } from './nano';

const { clamp, damp, smoothstep } = THREE.MathUtils;
const RAD = Math.PI / 180;
const H = Math.SQRT2;
const TOP = H / 2;
const SIZE = 0.42; // how wide it is in the room
const KEEL = 9; // degrees from the middle: what you hold a dart by
/* creases, and the bottom corner */
const CUTS = [0, KEEL, Math.atan(0.5 / H) / RAD, 22.5, 45 - KEEL, 45, 45 + KEEL, 67.5, 90 - KEEL, 90];
const LINES = Object.fromEntries(
  [KEEL, 22.5, 45].map(a => [a, new THREE.Vector3(Math.sin(a * RAD), -Math.cos(a * RAD), 0)])
);
const DOWN = new THREE.Vector3(0, -1, 0);
const FOLDS = 4;
const LOOSE = 9;
const FLIGHT = 4.2; // seconds
const READ = 1.5; // that it stays in front of you

/* three corners a sector, both halves */
const CORNERS = [];
for (const side of [1, -1])
  for (let i = 0; i < CUTS.length - 1; i++) {
    const [a, b] = [CUTS[i], CUTS[i + 1]];
    const edge = d => {
      const r = Math.min(H / Math.max(1e-6, Math.cos(d * RAD)), 0.5 / Math.max(1e-6, Math.sin(d * RAD)));
      return new THREE.Vector3(Math.sin(d * RAD) * r, -Math.cos(d * RAD) * r, 0);
    };
    const mid = (a + b) / 2;
    const tri = [new THREE.Vector3(), edge(a), edge(b)];
    // the same way round on both sides
    for (const p of side > 0 ? tri : [tri[0], tri[2], tri[1]]) CORNERS.push({ p, side, mid });
  }

function buildSheet() {
  const n = CORNERS.length;
  const geometry = new THREE.BufferGeometry();
  const at = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  const shade = new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3);
  geometry.setAttribute('position', at);
  geometry.setAttribute('color', shade);
  geometry.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(CORNERS.flatMap(({ p, side }) => [0.5 + p.x * side, 1 + p.y / H]), 2)
  );
  const paint = side => new THREE.MeshBasicMaterial({ color: '#e9eef0', vertexColors: true, side, toneMapped: false });
  const print = paint(THREE.FrontSide);
  // blank until the picture is there: adding one later would mean a new shader
  const none = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  none.needsUpdate = true;
  print.map = none;
  const blank = paint(THREE.BackSide);
  const group = new THREE.Group();
  group.add(everywhere(new THREE.Mesh(geometry, print)), everywhere(new THREE.Mesh(geometry, blank)));

  const v = new THREE.Vector3();
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  /* `f` 0 (flat) .. 4 (a dart): two folds to the middle, in half, wings out */
  const fold = f => {
    const step = i => smoothstep(f, i, i + 1);
    // never quite flat, or the layers would fight over who is on top
    const one = step(0) * Math.PI * 0.975;
    const two = step(1) * Math.PI * 0.965;
    const half = step(2) * 82 * RAD;
    const wings = step(3) * 74 * RAD;
    CORNERS.forEach(({ p, side, mid }, i) => {
      v.copy(p);
      if (mid > 45) v.applyAxisAngle(LINES[45], one);
      if (mid > 22.5 && mid < 67.5) v.applyAxisAngle(LINES[22.5], two);
      // where it has ended up decides whether it is keel or wing
      const now = 22.5 - Math.abs((mid % 45) - 22.5);
      if (now > KEEL) v.applyAxisAngle(LINES[KEEL], -wings);
      v.applyAxisAngle(DOWN, half);
      at.setXYZ(i, v.x * side, v.y + TOP, v.z);
    });
    at.needsUpdate = true;
  };
  /* light from above and from you, a face at a time */
  const light = (matrix, eye) => {
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(at, i).applyMatrix4(matrix);
      b.fromBufferAttribute(at, i + 1).applyMatrix4(matrix).sub(a);
      c.fromBufferAttribute(at, i + 2).applyMatrix4(matrix).sub(a);
      b.cross(c).normalize();
      v.subVectors(eye, a).normalize();
      const lit = 0.4 + 0.2 * Math.abs(b.y) + 0.4 * Math.abs(b.dot(v));
      for (let k = 0; k < 3; k++) shade.setXYZ(i + k, lit * 0.97, lit, lit);
    }
    shade.needsUpdate = true;
  };
  fold(0);
  return { group, print, fold, light, dispose: () => [geometry, print, blank, none].forEach(o => o.dispose()) };
}

/* how it is held: where, in the frame of the robot, and turned which way */
const basis = (x, y, z, tilt = 0) =>
  new THREE.Quaternion()
    .setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
    .premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HOLDS = {
  // for you to read
  show: { pos: V(0, 0.5, 0.4), quat: basis(V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), -0.12) },
  // lying in front of it, nose away
  fold: { pos: V(0, 0.52, 0.46), quat: basis(V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0), 0.35) },
  aim: { pos: V(0, 0.86, 0.46), quat: basis(V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0), -0.35) },
};
/* once round him, over the monitor and out */
const ROUND = [V(-2.9, 4.3, 2.1), V(-2.1, 5.1, 0.1), V(-0.2, 5.5, -1.6), V(1.8, 5.3, -0.1), V(1.7, 5.0, 2.3)];

export function createPaper() {
  const sheet = buildSheet();
  const group = new THREE.Group();
  group.add(sheet.group);
  sheet.group.matrixAutoUpdate = false;
  sheet.group.visible = false;

  const loose = everywhere(
    new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.3, 0.42),
      new THREE.MeshStandardMaterial({ color: '#dfe7ea', roughness: 0.9, side: THREE.DoubleSide }),
      LOOSE
    )
  );
  loose.visible = false;
  group.add(loose);
  const sheets = Array.from({ length: LOOSE }, () => ({
    life: 0, at: V(0, 0, 0), speed: V(0, 0, 0), turn: new THREE.Euler(), rate: V(0, 0, 0), sway: 0,
  }));
  let next = 0;

  let mode = 'none'; // none | held | flying | shown | leaving
  let hold = HOLDS.show;
  let folded = 0;
  let want = 0;
  let size = 0;
  let t = 0;
  let curve = null;
  let texture = null;
  const at = V(0, 0, 0);
  const quat = new THREE.Quaternion();
  const end = V(0, 0, 0);
  const goal = V(0, 0, 0);
  const pos = V(0, 0, 0);
  const local = { pos: V(0, 0, 0), quat: new THREE.Quaternion() };
  const [x, y, z] = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = V(1, 1, 1);

  const put = camera => {
    sheet.group.matrix.compose(at, quat, s.setScalar(size * SIZE));
    sheet.group.matrixWorldNeedsUpdate = true;
    sheet.fold(folded);
    sheet.light(sheet.group.matrix, camera.position);
  };
  /* in front of your eyes, as large as the window allows */
  const before = (camera, out) => {
    const seen = 2 * Math.tan((camera.fov / 2) * RAD);
    const d = Math.max((SIZE * H) / (seen * 0.74), SIZE / (seen * camera.aspect * 0.8));
    return out.set(0, 0, -d).applyMatrix4(camera.matrixWorld);
  };

  return {
    group,
    at,
    get away() {
      return mode === 'flying' || mode === 'shown' || mode === 'leaving';
    },
    load(gl) {
      if (texture) return;
      texture = new THREE.TextureLoader().load(CV_PAGE, () => {
        gl.initTexture(texture);
        sheet.print.map = texture;
      });
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
    },
    take() {
      mode = 'held';
      hold = HOLDS.show;
      folded = want = size = 0;
      local.pos.copy(hold.pos);
      local.quat.copy(hold.quat);
    },
    /* lies in its hands another way */
    turn(how) {
      hold = HOLDS[how];
    },
    /* one fold further */
    crease() {
      want = Math.min(FOLDS, want + 1);
      sounds.crease();
    },
    hide() {
      mode = 'none';
      sheet.group.visible = false;
      if (getStage().letter) setStage({ letter: false });
    },
    throw(camera) {
      camera.updateMatrixWorld();
      before(camera, end);
      // comes in from a little to one side, not out of nowhere
      const last = ROUND[ROUND.length - 1];
      curve = new THREE.CatmullRomCurve3(
        [at.clone(), ...ROUND, last.clone().lerp(end, 0.55).add(V(0, 0.35, 0)), end.clone()],
        false,
        'centripetal'
      );
      curve.getLength();
      mode = 'flying';
      want = folded = FOLDS;
      t = 0;
    },
    /* a few sheets out of the tray */
    scatter(from, count) {
      sounds.rustle(0.35, 0.09);
      for (let i = 0; i < count; i++) {
        const o = sheets[next++ % LOOSE];
        o.life = 1;
        o.sway = Math.random() * 6;
        o.at.copy(from).add(V((Math.random() - 0.5) * 0.4, 0.1, (Math.random() - 0.5) * 0.5));
        o.speed.set((Math.random() - 0.5) * 2.2, 2 + Math.random() * 1.3, (Math.random() - 0.2) * 2);
        o.turn.set(Math.random() * 3, Math.random() * 6, Math.random() * 3);
        o.rate.set((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 7);
      }
    },
    /* in the frame of the robot, once that has been posed */
    held(body, camera, dt) {
      if (mode !== 'held') return;
      size = damp(size, 1, 9, dt);
      folded = Math.min(want, folded + dt * 2.7);
      local.pos.lerp(hold.pos, 1 - Math.exp(-7 * dt));
      local.quat.slerp(hold.quat, 1 - Math.exp(-7 * dt));
      at.copy(local.pos).applyMatrix4(body);
      quat.setFromRotationMatrix(m.extractRotation(body)).multiply(local.quat);
      sheet.group.visible = true;
      put(camera);
    },
    /* everything it does by itself. `spark` leaves a bit of light behind */
    step(dt, camera, spark) {
      loose.visible = false;
      sheets.forEach((o, i) => {
        if (o.life > 0) {
          loose.visible = true;
          o.life = Math.max(0, o.life - dt / 3.4);
          // up it goes like anything, down like paper: from side to side
          o.speed.y = Math.max(o.speed.y - 6 * dt, -0.62);
          const drift = Math.exp(-1.7 * dt);
          o.speed.x *= drift;
          o.speed.z *= drift;
          o.sway += dt * 3.4;
          o.at.addScaledVector(o.speed, dt);
          o.at.x += Math.cos(o.sway) * 0.55 * dt;
          const calmer = Math.exp(-0.9 * dt);
          o.rate.multiplyScalar(calmer);
          o.turn.x += o.rate.x * dt;
          o.turn.y += o.rate.y * dt;
          o.turn.z += o.rate.z * dt + Math.sin(o.sway) * 0.9 * dt;
        }
        loose.setMatrixAt(i, m.compose(o.at, q.setFromEuler(o.turn), s.setScalar(smoothstep(o.life, 0, 0.22))));
      });
      loose.instanceMatrix.needsUpdate = true;

      if (mode === 'none' || mode === 'held') return;
      const { phone, monitor, laptop } = getStage();
      if (phone || monitor || laptop) {
        // no longer there to catch it
        this.hide();
        deliverCv();
        return;
      }
      camera.updateMatrixWorld();
      before(camera, goal);
      t += dt;
      if (mode === 'flying') {
        const k = Math.min(1, t / FLIGHT);
        // off quickly, and it slows down as it gets to you
        const u = 1 - (1 - k) ** 1.55;
        curve.getPointAt(u, pos);
        // you may have moved since it was thrown
        pos.addScaledVector(end.subVectors(goal, curve.points[curve.points.length - 1]), smoothstep(u, 0.4, 1));
        curve.getTangentAt(u, y);
        curve.getTangentAt(Math.min(1, u + 0.05), x);
        const bank = clamp((y.x * x.z - y.z * x.x) * 3.2, -1, 1);
        at.copy(pos);
        at.y += Math.sin(t * 5) * 0.03 * (1 - u);
        // nose first, leaning into the turn, with one roll on the way
        x.set(0, 1, 0).addScaledVector(z.crossVectors(y, x.set(0, 1, 0)).normalize(), bank);
        z.copy(x).addScaledVector(y, -x.dot(y)).normalize();
        z.applyAxisAngle(y, smoothstep(u, 0.3, 0.52) * Math.PI * 2);
        x.crossVectors(y, z);
        q.setFromRotationMatrix(m.makeBasis(x, y, z));
        const open = smoothstep(k, 0.8, 1);
        quat.copy(q).slerp(camera.quaternion, open);
        folded = FOLDS * (1 - smoothstep(k, 0.8, 1));
        if (k < 0.8) spark(at);
        if (k >= 0.8 && !getStage().letter) {
          setStage({ letter: true });
          sounds.rustle(0.7, 0.1);
        }
        if (k >= 1) {
          mode = 'shown';
          t = 0;
        }
      } else {
        // in front of you, and then down, to where downloads go
        const go = mode === 'leaving' ? smoothstep(t, 0, 0.75) : 0;
        at.copy(goal);
        x.setFromMatrixColumn(camera.matrixWorld, 1);
        at.addScaledVector(x, -go * go * goal.distanceTo(camera.position) * 0.95);
        quat.copy(camera.quaternion).multiply(q.setFromAxisAngle(z.set(1, 0, 0), Math.sin(t * 1.6) * 0.04 * (1 - go)));
        folded = 0;
        size = 1 - go;
        if (mode === 'shown' && t > READ) {
          mode = 'leaving';
          t = 0;
          sounds.received();
          deliverCv();
        } else if (mode === 'leaving' && go >= 1) {
          this.hide();
          return;
        }
      }
      if (mode === 'flying') nano.notice = { at, until: performance.now() + 500 };
      put(camera);
    },
    dispose() {
      sheet.dispose();
      loose.geometry.dispose();
      loose.material.dispose();
      loose.dispose();
      texture?.dispose();
    },
  };
}
