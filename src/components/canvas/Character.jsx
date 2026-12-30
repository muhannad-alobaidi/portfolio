/* eslint-disable react/no-unknown-property */
/*
  Him, reacting: he looks up at you when you reach for his monitor, and clicking
  him turns him back into a hologram with his skills circling around him. While the robot helps him out he sits back, thinks,
  and keeps an eye on it.

  Must be mounted AFTER <Muha/>: the head turn is added on top of the typing
  animation, so it has to run once the mixer has posed the bones this frame.
*/
import { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MUHA_MODEL } from '../modelPaths';
import { extendGLTFLoader } from '../../utils/gltfLoader';
import { getStage, setStage, useStage } from '../../utils/stage';
import { sounds } from '../../utils/sound';
import { prefersReducedMotion } from '../../utils/device';
import { CLOCK, REVEAL_MAN } from './revealMaterial';
import { nano } from '../nano/nano';
import { paint } from '../world/page';
import { createThinking } from './think';

const { clamp, damp, smoothstep } = THREE.MathUtils;

const SKILLS = [
  ['React', 'Next.js', 'Vue', 'Nuxt', 'TypeScript', 'three.js'],
  ['Flutter', 'React Native', 'Expo', 'Dart'],
  ['Node.js', 'C# / .NET', 'Python', 'SQL', 'AWS', 'LLMs'],
];
const RINGS = [
  { y: 0.62, r: 1.75, speed: 0.28 },
  { y: -0.2, r: 2.15, speed: -0.2 },
  { y: -1.05, r: 1.95, speed: 0.24 },
];

function labelSprite(text) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = '600 44px ui-monospace, Menlo, Consolas, monospace';
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width) + 76;
  c.height = 84;
  g.font = font;
  g.fillStyle = 'rgba(2, 20, 28, 0.62)';
  g.strokeStyle = 'rgba(110, 240, 225, 0.75)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.roundRect(4, 4, c.width - 8, c.height - 8, 12);
  g.fill();
  g.stroke();
  g.fillStyle = '#d9fff8';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.shadowColor = '#3fe6cf';
  g.shadowBlur = 14;
  g.fillText(text, c.width / 2, c.height / 2 + 2);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const height = 0.27;
  sprite.scale.set((height * c.width) / c.height, height, 1);
  return sprite;
}

/* The skills, on three rings turning against each other. */
function buildOrbit() {
  const group = new THREE.Group();
  const line = new THREE.LineBasicMaterial({
    color: '#3fd9c4',
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const circle = new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: 97 }, (_, i) => {
      const a = (i / 96) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    })
  );
  RINGS.forEach((ring, n) => {
    const g = new THREE.Group();
    g.position.y = ring.y;
    const track = new THREE.Line(circle, line);
    track.scale.setScalar(ring.r);
    g.add(track);
    SKILLS[n].forEach((skill, i) => {
      const a = (i / SKILLS[n].length) * Math.PI * 2 + n;
      const s = labelSprite(skill);
      s.position.set(Math.cos(a) * ring.r, 0, Math.sin(a) * ring.r);
      g.add(s);
    });
    group.add(g);
  });
  return group;
}

const findBone = (skeleton, name) =>
  skeleton.bones.find(b => new RegExp(`${name}(_\\d+)?$`).test(b.name));

/* the middle of his monitor, where he looks when it isn't at the robot */
const SCREEN = new THREE.Vector3(-0.19, 3.81, 3.03);
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);

const Character = () => {
  const { nodes } = useGLTF(MUHA_MODEL, true, true, extendGLTFLoader);
  const bones = useMemo(() => {
    const { skeleton } = nodes.Wolf3D_Head;
    return {
      hips: findBone(skeleton, 'Hips'),
      think: createThinking(name => findBone(skeleton, name)),
      turn: [
        { bone: findBone(skeleton, 'Neck'), share: 0.4 },
        { bone: findBone(skeleton, 'Head'), share: 0.6 },
      ].map(b => ({
        ...b,
        base: new THREE.Quaternion(),
        written: new THREE.Quaternion(9),
      })),
    };
  }, [nodes]);

  const orbit = useMemo(buildOrbit, []);
  useEffect(
    () => () =>
      orbit.traverse(o => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      }),
    [orbit]
  );

  const holo = useStage('holo');
  const still = useMemo(prefersReducedMotion, []);
  const body = useRef();
  const amount = useRef(0); // 0 real .. 1 hologram
  const resting = useRef(0); // 0 typing .. 1 sitting back
  const gaze = useRef({ yaw: 0, pitch: 0 });
  const tmp = useMemo(
    () => ({
      head: new THREE.Vector3(),
      hips: new THREE.Vector3(),
      to: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      p: new THREE.Quaternion(),
      e: new THREE.Quaternion(),
    }),
    []
  );

  const look = (camera, dt) => {
    const g = gaze.current;
    const stage = getStage();
    const [neck, head] = bones.turn;
    head.bone.getWorldPosition(tmp.head);

    // you, if you are reaching for his monitor or holding his phone; the robot,
    // while it is showing off; otherwise his work
    const you = stage.screenHover || stage.phone;
    const caught = !nano.helping && nano.notice && performance.now() < nano.notice.until;
    if (you) tmp.to.copy(camera.position);
    else if (nano.helping) {
      // now it, now what it does up there
      if ((performance.now() / 1000) % 5.4 < 3.1) tmp.to.setFromMatrixPosition(nano.body).y += 0.5;
      else tmp.to.copy(SCREEN);
    } else if (nano.touring) tmp.to.setFromMatrixPosition(nano.body);
    else if (caught) tmp.to.copy(nano.notice.at);
    tmp.to.sub(tmp.head);

    // he faces +Z. Past his shoulder a neck gives up and returns to work,
    // except for someone touching his monitor
    let yaw = Math.atan2(tmp.to.x, tmp.to.z);
    let pitch = Math.atan2(tmp.to.y, Math.hypot(tmp.to.x, tmp.to.z));
    const behind = smoothstep(Math.abs(yaw), 1.7, 2.6);
    const some = nano.touring || nano.helping || caught;
    const much = you ? 1 : some ? 1 - behind : 0;
    yaw = clamp(yaw, -1.15, 1.15) * much;
    pitch = clamp(pitch, nano.helping ? -0.6 : -0.35, 0.5) * much;
    // thanks: two slow nods
    const nod = (performance.now() - nano.thanked) / 1500;
    if (nod < 1) pitch -= Math.sin(nod * Math.PI) * (0.12 + 0.2 * Math.sin(nod * 13));
    g.yaw = damp(g.yaw, yaw, 4.5, dt);
    g.pitch = damp(g.pitch, pitch, 4.5, dt);

    for (const part of [neck, head]) {
      const { bone, share, base, written } = part;
      // the mixer skips bones whose track didn't change, and adding to last
      // frame's result would wind his head round
      if (!bone.quaternion.equals(written)) base.copy(bone.quaternion);
      tmp.q
        .setFromAxisAngle(Y, g.yaw * share)
        .multiply(tmp.e.setFromAxisAngle(X, -g.pitch * share));
      bone.parent.getWorldQuaternion(tmp.p);
      bone.quaternion
        .copy(tmp.p)
        .invert()
        .multiply(tmp.q)
        .multiply(tmp.p)
        .multiply(base);
      written.copy(bone.quaternion);
      bone.updateMatrixWorld(true);
    }
  };

  useFrame(({ camera }, delta) => {
    if (paint.room <= 0) return;
    const dt = Math.min(delta, 1 / 20);
    if (!still) {
      const step = dt / (nano.helping ? 1.5 : 1.2);
      resting.current = clamp(resting.current + (nano.helping ? step : -step), 0, 1);
      bones.think(smoothstep(resting.current, 0, 1), performance.now() / 1000);
      look(camera, dt);
    }

    bones.hips.getWorldPosition(tmp.hips);
    const { head, hips } = tmp;
    if (still) bones.turn[1].bone.getWorldPosition(head);
    body.current.position.set(hips.x, (head.y + 0.4) / 2, hips.z);

    if (!CLOCK.done) return;
    const want = holo ? 1 : 0;
    const before = amount.current;
    if (before === want && !want) return;
    const step = still ? 1 : dt / 1.5;
    amount.current = clamp(before + (want ? step : -step), 0, 1);
    const h = amount.current;

    // same seam as the reveal, run backwards: down over him and he is light
    // again, up and he is flesh
    const top = head.y + 1.1;
    const s = h * h * (3 - 2 * h);
    REVEAL_MAN.uActive.value = h > 0 ? 1 : 0;
    REVEAL_MAN.uFront.value = 1e3;
    REVEAL_MAN.uHeat.value = 0;
    REVEAL_MAN.uReal.value = top - (top + 0.3) * s;
    REVEAL_MAN.uBar.value = h < 1 ? 1 : 0;
    if (!still) REVEAL_MAN.uTime.value += dt;

    orbit.visible = h > 0;
    orbit.position.set(hips.x, head.y, hips.z);
    const show = smoothstep(h, 0.45, 1);
    orbit.scale.setScalar(0.6 + 0.4 * show);
    orbit.children.forEach((ring, n) => {
      if (!still) ring.rotation.y += RINGS[n].speed * dt;
      ring.children.forEach(o => {
        o.material.opacity = o.isSprite ? show : show * 0.35;
      });
    });
  });

  const onScreen = e =>
    e.intersections.some(i => i.object.name.startsWith('MY_SCREEN'));

  return (
    <>
      {/* a simple stand-in to click on: hit-testing the skinned mesh itself
          would re-pose it on the CPU on every mouse move */}
      <mesh
        ref={body}
        visible={false}
        onClick={e => {
          // seen from behind, his monitor is on the far side of him
          if (e.delta > 6 || !CLOCK.done || getStage().phone || getStage().laptop || onScreen(e))
            return;
          e.stopPropagation();
          (holo ? sounds.scan : sounds.unscan)(1.5);
          setStage({ holo: !holo });
        }}
        onPointerMove={e => {
          document.body.style.cursor =
            CLOCK.done && !getStage().phone ? 'pointer' : 'auto';
          if (onScreen(e)) return;
          e.stopPropagation();
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <cylinderGeometry args={[0.75, 0.75, 4.6, 8]} />
      </mesh>
      <primitive object={orbit} visible={false} />
    </>
  );
};

export default Character;
