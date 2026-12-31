/* eslint-disable react/prop-types */
/* eslint-disable react/no-unknown-property */
/*
  A week of Christmas at the workstation (see utils/season.js): the tree behind
  him, presents, snow, a hat for him, and more for the robot to do.
*/
import { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { MUHA_MODEL } from '../modelPaths';
import { extendGLTFLoader } from '../../utils/gltfLoader';
import { getStage } from '../../utils/stage';
import { prefersReducedMotion } from '../../utils/device';
import { season } from '../../utils/season';
import { sounds } from '../../utils/sound';
import { CLOCK, patchReveal } from '../canvas/revealMaterial';
import { HALF, PLANE, paint } from '../world/page';
import { block } from '../nano/hold';
import { teach } from '../nano/speech';
import { GIFT, createGifts } from './gifts';
import { OWN, createOwn } from './globe';
import { felt, fur } from './hat';
import { order } from './order';
import { LINES, SIDES, createSeason } from './scripts';
import { spring } from './shapes';
import { TREE, createTree } from './tree';
import { createWeather } from './weather';

/* on his head, in the frame of its bone */
const HAT = { at: [0, 0.166, 0.026], tilt: [-0.13, 0, -0.07], size: 0.24, tall: 0.78 };

function buildHat() {
  // these names make them part of him: he can turn into a hologram
  const red = new THREE.MeshStandardMaterial({ name: 'Wolf3D_Hat', color: '#c1152a', roughness: 0.78, side: THREE.DoubleSide });
  const white = new THREE.MeshStandardMaterial({ name: 'Wolf3D_Hat_Fur', color: '#f7f4ee', roughness: 0.95 });
  [red, white].forEach(patchReveal);
  const hat = new THREE.Group();
  hat.add(new THREE.Mesh(felt(), red), new THREE.Mesh(fur(), white));
  hat.rotation.set(...HAT.tilt);
  return hat;
}

const Christmas = ({ progress }) => {
  const { nodes } = useGLTF(MUHA_MODEL, true, true, extendGLTFLoader);
  const calm = useMemo(prefersReducedMotion, []);
  const gl = useThree(s => s.gl);
  const controls = useThree(s => s.controls);
  const root = useRef();
  const lamp = useRef();
  const it = useMemo(() => {
    const tree = createTree(calm);
    const gifts = createGifts(calm);
    const own = createOwn(calm);
    const weather = createWeather(calm, () => sounds.burst());
    // the one it is about to hang
    const spare = tree.geometries.map(g => {
      const o = new THREE.Mesh(g, tree.ornament);
      o.visible = false;
      return o;
    });
    const ornament = kind => {
      spare.forEach(o => (o.visible = false));
      return spare[kind];
    };
    return { tree, gifts, own, weather, spare, hat: buildHat(), life: createSeason({ tree, gifts, own, weather, ornament }) };
  }, [calm]);

  useEffect(() => {
    const { tree, gifts, own, weather, hat, life } = it;
    const head = nodes.Wolf3D_Head.skeleton.bones.find(b => /Head(_\d+)?$/.test(b.name));
    head.add(hat);
    teach(LINES);
    const free = [
      block([TREE.x - 1.35, TREE.x + 1.35, TREE.z - 1.35, TREE.z + 1.35]),
      block([OWN.x - 0.4, OWN.x + 0.4, OWN.z - 0.4, OWN.z + 0.4]),
      block([GIFT.x - 0.5, GIFT.x + 0.5, GIFT.z - 0.5, GIFT.z + 0.5]),
    ];
    Object.assign(season, {
      scripts: life.scripts,
      drop: life.drop,
      after: life.after,
      sides: SIDES,
      wrapped: () => gifts.shut,
      showing: () => life.show || getStage().command === 'fireworks',
      acts: {
        tree: { at: 'mouse', side: SIDES.tree, not: () => tree.full },
        gift: { at: 'mouse', side: SIDES.gift, not: () => !gifts.shut },
        own: { at: 'mouse', side: SIDES.own, not: () => own.opened },
      },
    });
    return () => {
      for (const key in season) delete season[key];
      free.forEach(f => f());
      head.remove(hat);
      hat.children.forEach(o => {
        o.geometry.dispose();
        o.material.dispose();
      });
      [tree, gifts, own, weather].forEach(o => o.dispose());
    };
  }, [it, nodes]);

  const up = useRef(0); // seconds since it may be there
  useFrame(({ camera, clock, size }, delta) => {
    root.current.visible = paint.room > 0 || paint.warm > 0;
    const { tree, gifts, own, weather, hat, life } = it;
    const dt = Math.min(delta, 1 / 20);
    // once the room has been built, and you have arrived
    const start = CLOCK.done && (up.current > 0 || Math.abs(progress.current - 1) < 0.1);
    if (paint.room <= 0 && up.current > 0) {
      lamp.current.intensity = 0;
      return;
    }
    if (start) up.current += dt;
    const scale = (size.height * gl.getPixelRatio()) / 2 / (HALF / PLANE);
    const fade = paint.room;
    tree.step(dt, clock.elapsedTime, start, scale, fade);
    gifts.step(dt, start, fade);
    own.step(dt, clock.elapsedTime, camera, start);
    // the controls put it straight again before every frame
    if (life.sway && !calm && controls?.enabled) {
      camera.rotateZ(Math.sin(clock.elapsedTime * 4.2) * 0.05 * life.sway);
      camera.updateMatrixWorld();
    }
    weather.step(dt, scale, fade, size.width / size.height, start);
    life.step(dt, camera);
    lamp.current.intensity = 5 * tree.glow * fade;

    // it falls onto his head
    const t = calm ? 9 : up.current - 1.6;
    hat.visible = start && t > 0;
    const fall = Math.min(1, Math.max(0, t) / 0.7);
    hat.position.set(HAT.at[0], HAT.at[1] + 0.5 * (1 - fall * fall), HAT.at[2]);
    const give = fall < 1 ? 1 : 0.55 + 0.45 * spring((t - 0.7) / 0.8 + 0.12);
    hat.scale.set(HAT.size * (2 - give) ** 0.5, HAT.size * HAT.tall * give, HAT.size * (2 - give) ** 0.5).multiplyScalar(Math.min(1, Math.max(0.01, t * 4)));
  });

  useFrame(() => it.own.copy(gl), 11); // the Painter is at 10

  const touch = what => ({
    onClick: e => {
      const s = getStage();
      if (e.delta > 6 || up.current < 3 || s.phone || s.laptop || s.monitor) return;
      e.stopPropagation();
      sounds.tap();
      order(what);
    },
    onPointerOver: () => up.current > 3 && !getStage().phone && (document.body.style.cursor = 'pointer'),
    onPointerOut: () => (document.body.style.cursor = 'auto'),
  });

  return (
    <>
      {/* never switched off, only down: see RoomLight */}
      <pointLight ref={lamp} position={[TREE.x - 0.6, 2.3, TREE.z + 1.5]} color="#ffb066" intensity={0} distance={6} />
      <group ref={root}>
        <primitive object={it.tree.group} />
        <primitive object={it.gifts.group} />
        <primitive object={it.own.group} />
        <primitive object={it.weather.group} />
        {it.spare.map(o => (
          <primitive key={o.uuid} object={o} />
        ))}
        {/* simple stand-ins to click on */}
        <mesh visible={false} position={[TREE.x, 2.3, TREE.z]} {...touch('tree')}>
          <coneGeometry args={[1.35, 4, 8]} />
        </mesh>
        <mesh visible={false} position={[GIFT.x, 0.45, GIFT.z]} {...touch('gift')}>
          <boxGeometry args={[0.85, 0.85, 0.85]} />
        </mesh>
        <mesh visible={false} position={[OWN.x, 0.4, OWN.z]} {...touch('own')}>
          <boxGeometry args={[0.72, 0.75, 0.72]} />
        </mesh>
      </group>
    </>
  );
};

export default Christmas;
