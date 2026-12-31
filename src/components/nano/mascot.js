/*
  Nano, what the swarm turns into when it has nothing better to do: a small
  round-cornered robot with a visor, an amber antenna and short legs.

  buildMascot() returns the parts; animate() poses them. Its origin is the point
  it sits, stands or lies on, and it faces +Z. `solid` (0..1) assembles it out of
  small cubes, which is what hides the handover between the swarm and the solid
  model. `lamp` is a light of its own, for where the room's lights don't reach.
*/
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { festive } from '../../utils/season';
import { LIGHT, LIT } from '../world/page';
import { felt, fur } from '../xmas/hat';
import { TINT } from './nano';

const { damp, clamp } = THREE.MathUtils;

/* How each surface takes the light, on top of what three makes of it. `n` faces
   the camera at z 1; `vCell` is the place on the part itself. */
const FINISH = {
  // lacquer: cool light wraps round the edge and warms towards the shadow
  shell: `
    outgoingLight *= mix(vec3(0.72, 0.8, 0.9), vec3(1.0), smoothstep(-0.7, 0.5, n.y));
    outgoingLight += mix(vec3(0.1, 0.55, 0.75), vec3(0.42, 0.4, 0.9), smoothstep(0.2, -0.8, n.y)) * pow(1.0 - n.z, 2.6) * 0.42;`,
  // a screen behind glass: a glow from below, fine lines, one long reflection
  visor: `
    float front = smoothstep(0.02, 0.05, vCell.z);
    // however bright the room, the eyes have to be read
    outgoingLight *= 0.5 / (1.0 + 3.0 * max(outgoingLight.g, outgoingLight.b));
    float lines = 0.88 + 0.12 * sin(vCell.y * 420.0);
    outgoingLight += vec3(0.02, 0.13, 0.18) * smoothstep(0.13, -0.17, vCell.y) * lines * front;
    float slant = vCell.x * 0.8 + vCell.y;
    outgoingLight += vec3(0.5, 0.72, 0.8) * front * smoothstep(0.0, 0.11, vCell.y)
      * (0.09 * smoothstep(0.012, 0.0, abs(slant + 0.07) - 0.036) + 0.06 * smoothstep(0.008, 0.0, abs(slant - 0.02) - 0.01));
    outgoingLight += vec3(0.16, 0.6, 0.75) * pow(1.0 - n.z, 3.0) * 0.5;`,
  steel: `outgoingLight += vec3(0.3, 0.6, 0.7) * pow(1.0 - n.z, 2.0) * 0.25;`,
  joint: `outgoingLight += vec3(0.12, 0.34, 0.44) * pow(1.0 - n.z, 2.0) * 0.4;`,
};

function assembled(material, uSolid, uLamp, finish = '') {
  const lit = material.isMeshStandardMaterial;
  material.onBeforeCompile = shader => {
    shader.uniforms.uSolid = uSolid;
    shader.uniforms.uLamp = uLamp;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCell;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCell = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vCell;\nuniform float uSolid, uLamp;'
      )
      .replace(
        'void main() {',
        `void main() {
          vec3 cell = floor(vCell * 26.0);
          if (fract(sin(dot(cell, vec3(12.99, 78.23, 37.72))) * 43758.55) >= uSolid) discard;`
      )
      .replace(
        '#include <opaque_fragment>',
        `${
          lit
            ? `outgoingLight += diffuseColor.rgb * uLamp * (0.42
                + 0.95 * max(0.0, dot(normal, normalize(vec3(-0.35, 0.75, 0.6)))))
                + vec3(0.29, 0.91, 1.0) * uLamp * 0.3 * pow(1.0 - abs(normal.z), 3.0);
              { vec3 n = vec3(normal.xy, clamp(abs(normal.z), 0.0, 1.0)); ${FINISH[finish] ?? ''} }`
            : ''
        }
        #include <opaque_fragment>`
      );
  };
  material.customProgramCacheKey = () => (lit ? `nano-${finish}` : 'nano');
  // drawn after the veil, or the room's fade would take it along
  material.transparent = true;
  return material;
}

/*
  How it can hold itself, as numbers that can be blended. `lift` raises all of it
  off its origin, `turn` and `lean` turn it and tip it forward, `fold` tips only
  what is above the hips and `neck` tips the head back. Hips at 0 put the thighs
  flat ahead, at a quarter turn they stand on them; knees at 0 hang down from
  there. Arms go `out` sideways and `fwd`, and `grip` keeps them from swinging
  along; `elbow` bends them. `curl` is where the head goes when it falls asleep.
*/
const Q = Math.PI / 2;
const pose = fields => ({
  turn: 0, lift: 0, lean: 0, fold: 0, neck: 0, curl: 0, up: 0, hipZ: 0, hipL: 0, hipR: 0,
  kneeL: 0, kneeR: 0, out: 0.18, fwd: 0, grip: 0, elbow: 0, swing: 0, down: 0.55, ...fields,
});
const UPRIGHT = { lift: 0.355, hipL: Q, hipR: Q, kneeL: -Q, kneeR: -Q };
export const POSES = {
  // on an edge, legs dangling
  sit: pose({ hipZ: 0.08, kneeL: -0.05, kneeR: -0.05, out: 0.24, fwd: 0.05, elbow: 0.5, swing: 1, down: 0.4 }),
  stand: pose({ ...UPRIGHT, fwd: -0.1, out: 0.2, elbow: 0.42 }),
  // on its back, hands behind its head, one knee up and the other foot on it
  lie: pose({ fold: -1.24, up: 0.16, hipZ: 0.05, hipL: -0.95, hipR: -0.8, kneeL: -0.1, kneeR: -0.95, out: 2.5, fwd: -0.35, down: 0.8 }),
  fly: pose({ lift: 0.2, lean: 0.42, hipZ: 0.04, hipL: 1.3, hipR: 1.05, kneeL: -0.75, kneeR: -0.45, out: 0.4, fwd: -0.75, elbow: 0.3, swing: 0.25, down: 0.3 }),
  // hovering on its jets, one knee up
  float: pose({ turn: 0.5, lift: 0.12, lean: 0.2, fold: -0.04, hipZ: 0.04, hipL: 1.42, hipR: 0.72, kneeL: -1.32, kneeR: -0.4, out: 0.55, fwd: -0.35, elbow: 0.7, swing: 0.2, down: 0.4 }),
  // on the floor like a teddy bear, something in its hands
  floor: pose({ hipZ: 0.06, hipL: 0.03, hipR: 0.03, kneeL: -1.36, kneeR: -1.42, fold: 0.05, out: -0.2, fwd: 1.05, grip: 1, down: 0.6 }),
  // a cat on something warm: belly down, chin on its paws
  loaf: pose({ lift: 0.17, lean: Q, neck: Q, curl: 1.15, hipZ: 0.03, hipL: -Q, hipR: -Q, kneeL: Q, kneeR: Q, out: -0.3, fwd: 2.86, grip: 1 }),
  carry: pose({ ...UPRIGHT, out: -0.2, fwd: 1.05, grip: 1, down: 0.6 }),
  push: pose({ ...UPRIGHT, lift: 0.34, lean: 0.17, fwd: 1.42, out: -0.05, grip: 1 }),
  // bent over something low that it moves about, both hands on it
  steer: pose({ lift: 0.24, hipL: -0.1, hipR: -0.1, kneeL: -0.3, kneeR: -0.3, hipZ: -0.02, lean: 0.4, fold: 0.75, fwd: 1.62, out: -0.36, grip: 1, elbow: 0.04, down: 1.05 }),
  // head first into something, feet in the air
  dive: pose({ lift: 0.3, lean: 2.3, hipL: 1.65, hipR: 1.4, kneeL: -0.55, kneeR: -0.3, fwd: 2.5, out: 0.15, grip: 1, elbow: 0.3, down: 0.1 }),
  // a paper plane: drawn back, and let go; and a bow
  windup: pose({ ...UPRIGHT, hipL: 1.35, hipR: 1.75, fold: -0.26, fwd: 1.75, out: -0.22, grip: 1, elbow: 0.35, down: 0.3 }),
  pitch: pose({ ...UPRIGHT, hipL: 1.9, hipR: 1.35, fold: 0.42, fwd: 1.95, out: 0.05, grip: 1, down: 0.3 }),
  bow: pose({ ...UPRIGHT, fold: 0.85, fwd: 0.5, out: 0.1, grip: 1, elbow: 0.9, down: 0.1 }),
  // over the edge, to see what happened down there
  peer: pose({ ...UPRIGHT, fold: 0.42, fwd: -0.5, out: 0.42, grip: 1, down: 0.8 }),
  // hanging by its head from your hand
  held: pose({ ...UPRIGHT, hipL: 1.2, hipR: 1.36, kneeL: -0.9, kneeR: -1.15, out: 2.15, fwd: 0.1, grip: 1, elbow: 0.5, down: 0.5 }),
  // and let go of
  fall: pose({ ...UPRIGHT, hipL: 1.0, hipR: 1.75, kneeL: -0.7, kneeR: -1.5, out: 1.7, fwd: 0.2, grip: 1, elbow: 0.25, down: 0.8 }),
  // knees bent, both hands down at something on the floor
  stoop: pose({ lift: 0.29, hipL: 0.68, hipR: 0.68, kneeL: -0.72, kneeR: -0.72, hipZ: -0.02, lean: 0.06, fold: 0.5, fwd: 0.85, out: -0.12, grip: 1, elbow: 0.1, down: 0.8 }),
  // something big in its arms
  haul: pose({ ...UPRIGHT, fold: -0.07, fwd: 0.72, out: -0.1, grip: 1, elbow: 0.45, down: 0.5 }),
};
/* close enough to another one for the swarm to leave from */
export const LIKE = {
  carry: 'stand', push: 'stand', steer: 'stand', dive: 'stand', windup: 'stand', pitch: 'stand', bow: 'stand', peer: 'stand', held: 'stand', fall: 'stand', stoop: 'stand', haul: 'stand',
};
/* everything animate() remembers */
const FRESH = {
  act: null, at: 0, next: 4, blink: 2, yaw: 0, pitch: 0, sleepy: 0, open: 1, talk: 0, squash: 0, sink: 0, jet: 0,
  walk: 0, stride: 0, tap: 0, kick: 0, wide: 0,
};

export function buildMascot() {
  const uSolid = { value: 0 };
  const uLamp = { value: 0 };
  const make = (Type, options, tint, finish) => {
    const m = assembled(new Type(options), uSolid, uLamp, finish);
    m.userData.tint = tint;
    return m;
  };
  const { MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial } = THREE;
  const shell = make(
    MeshPhysicalMaterial,
    { color: '#d3dee6', roughness: 0.42, metalness: 0.04, clearcoat: 0.9, clearcoatRoughness: 0.16 },
    TINT.shell,
    'shell'
  );
  const dark = make(
    MeshPhysicalMaterial,
    { color: '#040c13', roughness: 0.3, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 },
    TINT.dark,
    'visor'
  );
  const joint = make(MeshStandardMaterial, { color: '#25333f', roughness: 0.62, metalness: 0.15 }, TINT.joint, 'joint');
  const steel = make(MeshStandardMaterial, { color: '#93a9b8', roughness: 0.26, metalness: 0.9 }, TINT.joint, 'steel');
  const glow = make(MeshBasicMaterial, { color: '#6af0ff', toneMapped: false }, TINT.glow);
  const amber = make(MeshBasicMaterial, { color: '#ffb44d', toneMapped: false }, TINT.amber);

  // the light its eyes throw on the inside of the glass
  const halo = new THREE.ShaderMaterial({
    ...LIGHT,
    uniforms: { uSolid },
    vertexShader: `
      varying vec2 vAt;
      void main() {
        vAt = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      ${LIT}
      uniform float uSolid;
      varying vec2 vAt;
      void main() {
        float a = pow(max(0.0, 1.0 - length(vAt)), 2.0);
        gl_FragColor = lit(vec3(0.1, 0.5, 0.62) * a * uSolid);
      }`,
  });

  // white where it leaves the foot, blue where it ends
  const flame = new THREE.ShaderMaterial({
    ...LIGHT,
    side: THREE.DoubleSide,
    vertexShader: `
      varying float vAlong;
      void main() {
        vAlong = uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      ${LIT}
      varying float vAlong;
      void main() {
        float hot = pow(1.0 - vAlong, 3.0);
        gl_FragColor = lit(mix(vec3(0.12, 0.62, 1.0), vec3(0.85, 1.0, 1.0), hot) * pow(1.0 - vAlong, 1.3) * 0.8);
      }`,
  });

  const box = (w, h, d, r = 0.05) =>
    new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2) * 0.99);
  /* a panel with properly round corners, its middle at 0 */
  const panel = (w, h, d, r) => {
    const [x, y, b] = [w / 2, h / 2, 0.014];
    const s = new THREE.Shape();
    s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r);
    s.quadraticCurveTo(x, y, x - r, y).lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r);
    s.lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 4, curveSegments: 10,
    });
    return g.translate(0, 0, b - d / 2);
  };
  const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const pivot = (parent, x, y, z) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  /* what never moves against each other is one mesh */
  const at = (g, x = 0, y = 0, z = 0) => g.translate(x, y, z);
  const fuse = (parent, material, ...parts) => {
    const flat = parts.map(g => (g.index ? g.toNonIndexed() : g));
    const mesh = add(parent, mergeGeometries(flat), material);
    [...parts, ...flat].forEach(g => g.dispose());
    return mesh;
  };
  const ball = r => new THREE.SphereGeometry(r, 18, 14);
  const ring = (r, thick) => new THREE.TorusGeometry(r, thick, 8, 26); // round z
  const tube = (r1, r2, h) => new THREE.CylinderGeometry(r1, r2, h, 18);
  const pill = (r, h) => new THREE.CapsuleGeometry(r, h, 6, 16);
  /* a pin through a joint, from side to side, with a cap at both ends */
  const pin = (r, w) => tube(r, r, w).rotateZ(Q);

  const root = new THREE.Group();
  const whole = pivot(root, 0, 0, 0);
  const body = pivot(whole, 0, 0, 0);
  fuse(body, shell, at(box(0.38, 0.27, 0.3, 0.12), 0, 0.235, 0), at(box(0.34, 0.1, 0.27, 0.05), 0, 0.062, 0));
  // the waist, and the sockets the arms sit in
  fuse(
    body,
    joint,
    at(box(0.31, 0.06, 0.24, 0.03), 0, 0.115, 0),
    at(pin(0.066, 0.4), 0, 0.29, 0),
    at(box(0.2, 0.2, 0.05, 0.03), 0, 0.225, -0.145)
  );
  fuse(body, steel, at(ring(0.052, 0.011), 0, 0.225, 0.151));
  fuse(body, dark, at(tube(0.05, 0.05, 0.02).rotateX(Q), 0, 0.225, 0.146));
  const chest = add(body, ball(0.027).scale(1, 1, 0.5), amber, 0, 0.225, 0.158);
  // vents on its back
  fuse(body, glow, ...[-0.045, 0, 0.045].map(y => at(box(0.11, 0.014, 0.01, 0.005), 0, 0.225 + y, -0.171)));

  const head = pivot(body, 0, 0.39, 0);
  // a neck that gives: three rings on a ball
  fuse(head, joint, at(ball(0.062), 0, 0, 0), ...[-0.022, 0.004, 0.03].map(y => at(ring(0.062, 0.015).rotateX(Q), 0, y, 0)));
  fuse(head, shell, at(box(0.64, 0.46, 0.44, 0.19), 0, 0.24, -0.005), ...[-1, 1].map(s => at(pin(0.072, 0.03), s * 0.366, 0.24, 0)));
  fuse(
    head,
    joint,
    at(panel(0.555, 0.345, 0.1, 0.15), 0, 0.23, 0.182),
    ...[-1, 1].map(s => at(pin(0.105, 0.075), s * 0.325, 0.24, 0))
  );
  add(head, panel(0.515, 0.305, 0.1, 0.135), dark, 0, 0.23, 0.198);
  fuse(head, glow, ...[-1, 1].map(s => at(ring(0.05, 0.007).rotateY(Q), s * 0.383, 0.24, 0)));
  const eye = panel(0.082, 0.128, 0.03, 0.036);
  const shine = new THREE.PlaneGeometry(0.3, 0.34);
  const eyes = [-0.115, 0.115].map(x => {
    const e = add(head, eye, glow, x, 0.25, 0.252);
    const h = add(e, shine, halo, 0, 0, -0.002);
    h.userData.ghost = true; // light, nothing a bot could sit on
    return e;
  });
  const mouth = add(head, box(0.09, 0.018, 0.02, 0.009), glow, 0, 0.135, 0.248);
  const antenna = pivot(head, 0, 0.455, 0);
  fuse(antenna, joint, at(ball(0.034), 0, 0.004, 0), ...[0, 1, 2].map(i => at(ring(0.018 - i * 0.002, 0.006).rotateX(Q), 0, 0.036 + i * 0.015, 0)));
  fuse(antenna, steel, at(tube(0.007, 0.009, 0.12), 0, 0.075, 0));
  add(antenna, ball(0.04), amber, 0, 0.155, 0);

  // Christmas: over one ear, clear of the antenna
  const red = make(MeshStandardMaterial, { color: '#c1152a', roughness: 0.75, side: THREE.DoubleSide }, TINT.amber);
  const white = make(MeshStandardMaterial, { color: '#f7f4ee', roughness: 0.95 }, TINT.shell);
  if (festive) {
    const hat = pivot(head, 0.185, 0.425, 0);
    hat.rotation.z = -0.5;
    hat.scale.setScalar(0.27);
    add(hat, felt(), red);
    add(hat, fur(), white);
  }

  const elbows = [];
  const arms = [-1, 1].map(s => {
    const arm = pivot(body, s * 0.2, 0.3, 0);
    const out = s * 0.035;
    fuse(arm, shell, at(ball(0.066).scale(0.92, 1, 1), s * 0.03, 0.002, 0));
    fuse(arm, joint, at(pill(0.032, 0.075), out, -0.066, 0), at(ball(0.04), out, -0.122, 0));
    fuse(arm, steel, at(ring(0.036, 0.008).rotateX(Q), out, -0.066, 0), at(pin(0.021, 0.092), out, -0.122, 0));
    // the forearm widens to a cuff; a palm, three fingers and a thumb
    const elbow = pivot(arm, out, -0.122, 0);
    elbows.push(elbow);
    fuse(elbow, shell, at(tube(0.04, 0.052, 0.075), 0, -0.058, 0), at(ring(0.046, 0.007).rotateX(Q), 0, -0.095, 0));
    fuse(
      elbow,
      joint,
      at(tube(0.03, 0.03, 0.03), 0, -0.1, 0),
      at(box(0.07, 0.055, 0.082, 0.026), 0, -0.13, 0),
      ...[-0.027, 0, 0.027].map(z => at(pill(0.0135, 0.026), 0, -0.165, z)),
      at(pill(0.0135, 0.022).rotateX(-0.9), -s * 0.016, -0.137, 0.048)
    );
    return arm;
  });
  // thighs lie on the seat, the shins hang from the knee
  const legs = [-1, 1].map(s => {
    const hip = pivot(whole, s * 0.1, 0.06, 0.08);
    fuse(hip, joint, at(ball(0.056)), at(pill(0.036, 0.11).rotateX(Q), 0, 0, 0.085), at(ball(0.046), 0, 0, 0.17));
    fuse(hip, shell, at(box(0.092, 0.07, 0.09, 0.034), 0, 0.012, 0.085));
    fuse(hip, steel, at(pin(0.025, 0.106), 0, 0, 0.17));
    const knee = pivot(hip, 0, 0, 0.17);
    fuse(knee, joint, at(tube(0.03, 0.03, 0.17), 0, -0.09, 0), at(box(0.146, 0.026, 0.198, 0.013), 0, -0.232, 0.03));
    fuse(knee, shell, at(tube(0.043, 0.056, 0.085), 0, -0.095, 0), at(box(0.136, 0.075, 0.186, 0.036), 0, -0.19, 0.03));
    fuse(knee, steel, at(ring(0.046, 0.008).rotateX(Q), 0, -0.143, 0));
    // what it flies on
    const jet = add(knee, new THREE.ConeGeometry(0.066, 0.44, 14, 4, true).rotateX(Math.PI), flame);
    add(jet, new THREE.ConeGeometry(0.034, 0.26, 10, 2, true).rotateX(Math.PI), flame, 0, 0.09, 0);
    jet.position.z = 0.02;
    jet.visible = false;
    return { hip, knee, jet };
  });

  root.traverse(o => {
    o.frustumCulled = false;
  });

  return {
    root,
    solid: uSolid,
    lamp: uLamp,
    parts: { whole, body, chest, head, eyes, mouth, antenna, arms, elbows, legs },
    heard: null, // told what it starts doing, for the sound of it
    now: { ...FRESH, pose: { ...POSES.sit } },
    dispose() {
      root.traverse(o => o.geometry?.dispose());
      for (const m of [shell, dark, joint, steel, glow, amber, red, white, flame, halo]) m.dispose();
    },
  };
}

const ACTS = {
  wave: 2.4, stretch: 2.6, hop: 1, dance: 3.6, peek: 2.8, nod: 1.3, point: 2, puzzle: 2.6, shrug: 1.7, dizzy: 2.8, dust: 1.5,
};
/* what it gets up to by itself, in the poses it can do that in */
const HABITS = {
  sit: ['wave', 'stretch', 'dance', 'peek', 'hop'],
  stand: ['wave', 'dance', 'hop', 'stretch', 'dance'],
  lie: ['wave'],
  float: ['wave', 'dance', 'hop'],
};

export function play(bot, act) {
  bot.now.act = act;
  bot.now.at = 0;
  bot.heard?.(act);
}

/* a landing: it gives, and springs back */
export const land = bot => (bot.now.sink = 2.6);

/* take a pose at once, at rest: how the swarm leaves it, and what it sampled */
export function strike(bot, pose, t = 0) {
  Object.assign(bot.now, FRESH, { next: t + 2.5, pose: { ...POSES[pose] } });
  animate(bot, t, 0, { pose });
}

const bell = x => Math.sin(clamp(x, 0, 1) * Math.PI); // 0..1..0
const hold = (x, edge = 0.18) =>
  THREE.MathUtils.smoothstep(x, 0, edge) * (1 - THREE.MathUtils.smoothstep(x, 1 - edge, 1));
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const to = new THREE.Vector3();

/*
  `look` points from its head to whatever it should look at, in the frame of the
  whole robot. `mood` comes from the ask box; `sleepy` asks it to doze off. Set
  bot.now.walk (0..1) and .stride (radians, half a turn a step) to walk it, and
  .tap to have it type on what it holds. .kick (0..1) has it wriggle in mid-air, and
  .wide opens its eyes.
*/
export function animate(bot, t, dt, { pose = 'sit', look = null, mood = 'idle', sleepy = false }) {
  const { whole, body, chest, head, eyes, mouth, antenna, arms, elbows, legs } = bot.parts;
  const n = bot.now;
  const p = n.pose;
  for (const key in p) p[key] = damp(p[key], POSES[pose][key], 6, dt);

  // pick something to do now and then
  n.sleepy = damp(n.sleepy, sleepy && !n.act ? 1 : 0, 1.6, dt);
  if (n.act) {
    n.at += dt / ACTS[n.act];
    if (n.at >= 1) {
      n.act = null;
      n.next = t + 4 + Math.random() * 5;
    }
  } else if (mood === 'idle' && !sleepy && t > n.next && HABITS[pose]?.length) {
    const list = HABITS[pose];
    play(bot, list[(Math.random() * list.length) | 0]);
  }
  const x = n.act ? n.at : 0;
  const is = name => (n.act === name ? 1 : 0);
  const think = mood === 'think' ? 1 : 0;
  const awake = 1 - n.sleepy;

  // ── head
  let yaw = 0;
  let pitch = 0;
  if (look) {
    to.copy(look).applyAxisAngle(Y, -p.turn).applyAxisAngle(X, p.neck - p.lean - p.fold);
    yaw = Math.atan2(to.x, to.z);
    pitch = Math.atan2(to.y, Math.hypot(to.x, to.z));
    // past its shoulder it gives up and looks ahead
    const near = 1 - THREE.MathUtils.smoothstep(Math.abs(yaw), 1.9, 2.6);
    yaw = clamp(yaw, -1.25, 1.25) * near;
    pitch = clamp(pitch, -p.down, 0.45) * near;
  }
  if (is('peek')) {
    yaw = -0.9; // at the phone on the desk
    pitch = -0.3;
  }
  if (think) {
    yaw = Math.sin(t * 1.3) * 0.35;
    pitch = 0.3;
  }
  const flat = p.neck / Q; // its chin is down already
  n.yaw = damp(n.yaw, yaw * awake + p.curl * n.sleepy, 5, dt);
  n.pitch = damp(n.pitch, pitch * awake - 0.42 * n.sleepy * (1 - flat), 5, dt);
  const breath = Math.sin(t * (1.9 - n.sleepy));
  const beat = is('dance') * hold(x);
  const shrug = is('shrug') * hold(x, 0.25);
  const puzzle = is('puzzle') * hold(x);
  const dizzy = is('dizzy') * hold(x, 0.12) * (1 - 0.5 * x);
  const dust = is('dust') * hold(x);
  // feet: one step is half a turn of the stride
  const gait = n.walk * Math.sin(n.stride);
  const over = n.walk * Math.cos(n.stride);
  head.rotation.set(
    -n.pitch - p.neck + breath * 0.012 + is('nod') * hold(x) * Math.sin(x * 16) * 0.2 +
      dizzy * Math.cos(t * 5.2) * 0.26 + n.kick * Math.sin(t * 7) * 0.06,
    n.yaw * 0.8,
    Math.sin(t * 0.7) * 0.03 * awake + beat * Math.sin(t * 9) * 0.16 + (mood === 'listen' ? 0.14 : 0) +
      over * 0.05 + shrug * 0.2 - puzzle * 0.28 - p.curl * n.sleepy * 0.16 +
      dizzy * Math.sin(t * 5.2) * 0.3 + n.kick * Math.sin(t * 5.3) * 0.08
  );
  antenna.rotation.set(-p.lean * 0.7, 0, Math.sin(t * 3.1) * 0.07 + beat * Math.sin(t * 9 - 1) * 0.5 + (n.kick * 0.4 + dizzy * 0.5) * Math.sin(t * 13));

  // ── all of it: hops, and gives when it lands
  const jump = is('hop') * bell(x);
  const springDt = Math.min(dt, 1 / 20); // with reduced motion dt is a whole second
  n.sink += (-n.squash * 170 - n.sink * 15) * springDt;
  n.squash = clamp(n.squash + n.sink * springDt, -0.2, 0.3);
  bot.root.rotation.y = THREE.MathUtils.smoothstep(is('hop') * x, 0.1, 0.9) * Math.PI * 2;
  bot.root.position.y = jump * 0.42;
  whole.position.y = p.lift * (1 - n.squash) - Math.abs(gait) * 0.028;
  // the weight goes over the foot it stands on
  whole.rotation.set(
    p.lean + dizzy * Math.cos(t * 5.2 - 0.8) * 0.08,
    p.turn + gait * 0.09,
    -over * 0.075 + dizzy * Math.sin(t * 5.2 - 0.8) * 0.1,
    'YXZ'
  );
  whole.scale.set(1 + n.squash * 0.45, 1 - n.squash, 1 + n.squash * 0.45);

  // ── body
  const stretch = is('stretch') * hold(x, 0.3);
  body.position.y = p.up + breath * 0.006 + stretch * 0.03 + shrug * 0.02;
  body.scale.set(1 - stretch * 0.04, 1 + breath * 0.008 + stretch * 0.09, 1);
  body.rotation.set(
    p.fold + 0.12 * n.sleepy * (1 + p.fold) * (1 - flat) - stretch * 0.12,
    n.yaw * 0.2 * (1 - flat),
    beat * Math.sin(t * 9 + 1) * 0.12 - p.curl * n.sleepy * 0.42
  );
  // asleep on its belly you see it breathe
  if (flat > 0.5) body.scale.z = 1 + n.sleepy * (0.05 + breath * 0.05);
  chest.scale.setScalar(1 + 0.25 * Math.sin(t * (think ? 11 : 2.6)));

  // ── arms: z lifts them sideways, x swings them forward
  const wave = is('wave') * hold(x);
  const point = is('point') * hold(x);
  const busy = 1 - jump;
  const reach = -stretch * 0.2 - p.fwd * busy - shrug * 0.7;
  const wide = p.out + stretch * 2.6 + jump * 1.6 + shrug * 0.75;
  const along = gait * 0.5 * (1 - p.grip);
  // held by the head it paddles
  const paddle = n.kick * Math.sin(t * 9) * 0.45;
  arms[0].rotation.set(
    reach + along - puzzle * 1.75 - dust * 0.85 + paddle,
    0,
    -(wide + beat * (1.1 + Math.sin(t * 9))) + puzzle * 0.55 + dust * 0.45
  );
  // it types in bursts, like anyone
  const burst = n.tap * THREE.MathUtils.smoothstep(Math.sin(t * 1.7) + Math.sin(t * 0.63), -0.9, -0.3);
  const peck = Math.max(0, Math.sin(t * 15)) ** 2;
  arms[1].rotation.set(
    // lying down it waves at the ceiling, more or less
    reach - along - think * 1.1 + wave * p.fold * 0.8 - point * (1.6 + Math.sin(t * 8) * 0.07) -
      burst * (0.2 + peck * 0.24) - dust * 0.85 - paddle,
    0,
    THREE.MathUtils.lerp(wide, 2.15 + Math.sin(t * 5.5) * 0.08, wave) +
      beat * (1.1 - Math.sin(t * 9)) - think * 0.35 - point * 0.1 - dust * 0.45 -
      burst * (0.12 + Math.sin(t * 4.1) * 0.12)
  );
  // elbows: a little more bend with every step, and they do the waving
  const bend = p.elbow * busy * (1 - stretch) + shrug * 0.9 + beat * (0.5 + 0.4 * Math.sin(t * 9));
  const rub = dust * Math.sin(t * 17) * 0.32;
  elbows[0].rotation.set(
    -(bend + Math.max(0, -along) * 0.8 + puzzle * 1.1 + dust * 0.55 + rub),
    0,
    n.kick * Math.sin(t * 9 + 1) * 0.3
  );
  elbows[1].rotation.set(
    -(bend * (1 - wave) * (1 - point) + Math.max(0, along) * 0.8 + think * 1.1 + dust * 0.55 - rub),
    0,
    wave * (0.25 + Math.sin(t * 11) * 0.5) - n.kick * Math.sin(t * 9) * 0.3
  );

  // ── legs: sitting they swing from the knee, lying one foot keeps the beat
  const step = beat * (1 - p.swing) * Math.sin(t * 9);
  legs.forEach(({ hip, knee, jet }, i) => {
    const side = i ? 1 : -1;
    const swing = Math.sin(t * 2.2 + i * 2.2) * awake * p.swing;
    const tap = i ? Math.max(0, -p.fold) * Math.sin(t * 2.6) * 0.09 * awake : 0;
    const up = Math.max(0, step * side) * 0.5;
    const ahead = gait * side * 0.56;
    const heel = Math.max(0, -over * side) * 0.95;
    const pedal = n.kick * Math.sin(t * 8.4 + i * Math.PI);
    hip.position.z = p.hipZ;
    hip.rotation.x = (i ? p.hipR : p.hipL) + swing * 0.05 + jump * 0.4 * p.swing - up + ahead - pedal * 0.4;
    knee.rotation.x = (i ? p.kneeR : p.kneeL) - swing * 0.3 * (1 + beat) + tap + up + heel + pedal * 0.45;
    jet.visible = n.jet > 0.02;
    jet.scale.set(1, n.jet * (0.92 + 0.12 * Math.sin(t * 47 + i * 2) + 0.08 * Math.sin(t * 29 + i)), 1);
    jet.position.y = -0.24 - 0.22 * jet.scale.y;
  });

  // ── face
  n.blink -= dt;
  if (n.blink < -0.13) n.blink = 1.5 + Math.random() * 4;
  const blink = n.blink < 0 ? 0.08 : 1;
  const happy = Math.max(wave, beat, jump, shrug * 0.5);
  n.open = damp(n.open, 1 - 0.93 * n.sleepy - 0.45 * happy + 0.22 * n.wide, 14, dt);
  eyes.forEach((e, i) => {
    e.scale.set(1 + 0.25 * happy + 0.2 * n.sleepy, Math.max(0.07, n.open * blink), 1);
    e.rotation.z = dizzy > 0.02 ? (i ? -1 : 1) * t * 7 * Math.sign(dizzy) : 0;
    if (dizzy > 0.02) e.scale.set(1.15 - 0.55 * dizzy, 1, 1);
    e.position.x = (i ? 0.115 : -0.115) + n.yaw * 0.035;
    e.position.y = 0.25 + n.pitch * 0.05 + think * 0.02;
  });
  const talking = mood === 'talk' ? 1 : 0;
  n.talk = damp(n.talk, talking * (0.5 + 0.5 * Math.sin(t * 17) * Math.sin(t * 7.3)), 20, dt);
  mouth.scale.set(1 + 0.7 * happy - 0.3 * talking - 0.3 * n.wide, 1 + Math.max(n.talk * 3.6, n.wide * 2.6), 1);
  mouth.position.x = n.yaw * 0.035;
}
