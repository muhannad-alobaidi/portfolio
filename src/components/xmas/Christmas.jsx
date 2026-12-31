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
import { getStage, setStage } from '../../utils/stage';
import { prefersReducedMotion } from '../../utils/device';
import { season } from '../../utils/season';
import { sounds } from '../../utils/sound';
import { CLOCK, patchReveal } from '../canvas/revealMaterial';
import { HALF, PLANE, paint } from '../world/page';
import { block } from '../nano/hold';
import { teach } from '../nano/speech';
import { createAdrift } from './adrift';
import { GIFT, createGifts } from './gifts';
import { PUP, REMOTE, createExtras } from './extras';
import { OWN, createOwn } from './globe';
import { felt, fur } from './hat';
import { order } from './order';
import { LINES, SIDES, createSeason } from './scripts';
import { spring } from './shapes';
import { TREE, createTree } from './tree';
import { createWeather } from './weather';

/* on his head, in the frame of its bone: with his hair that is 0.17 wide and 0.21
   deep where the brim goes, its middle at z 0.052 */
const HAT = { at: [0.001, 0.136, 0.053], tilt: [-0.1, 0, -0.05], size: [0.168, 0.165, 0.206] };

function buildHat() {
  // these names make them part of him: he can turn into a hologram
  const red = new THREE.MeshStandardMaterial({ name: 'Wolf3D_Hat', color: '#c1152a', roughness: 0.78, side: THREE.DoubleSide });
  const white = new THREE.MeshStandardMaterial({ name: 'Wolf3D_Hat_Fur', color: '#f7f4ee', roughness: 0.95 });
  [red, white].forEach(patchReveal);
  const hat = new THREE.Group();
  hat.add(new THREE.Mesh(felt(0.17), red), new THREE.Mesh(fur(), white));
  hat.rotation.set(...HAT.tilt);
  return hat;
}

const BACK = 0.2; // how much further off the camera goes to see it all float

const Christmas = ({ progress }) => {
  const { nodes } = useGLTF(MUHA_MODEL, true, true, extendGLTFLoader);
  const calm = useMemo(prefersReducedMotion, []);
  const gl = useThree(s => s.gl);
  const controls = useThree(s => s.controls);
  const scene = useThree(s => s.scene);
  const setEvents = useThree(s => s.setEvents);
  const root = useRef();
  const lamp = useRef();
  const it = useMemo(() => {
    const tree = createTree(calm);
    const gifts = createGifts(calm);
    const own = createOwn(calm);
    const extras = createExtras(calm);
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
    return {
      tree, gifts, own, extras, weather, spare,
      light: [...gifts.light, ...own.light, ...extras.light],
      hat: buildHat(),
      life: createSeason({ tree, gifts, own, extras, weather, ornament }),
    };
  }, [calm]);

  useEffect(() => {
    const { tree, gifts, own, extras, weather, hat, life } = it;
    const head = nodes.Wolf3D_Head.skeleton.bones.find(b => /Head(_\d+)?$/.test(b.name));
    head.add(hat);
    teach(LINES);
    const free = [
      block([TREE.x - 1.35, TREE.x + 1.35, TREE.z - 1.35, TREE.z + 1.35]),
      block([OWN.x - 0.4, OWN.x + 0.4, OWN.z - 0.4, OWN.z + 0.4]),
      ...[PUP, REMOTE].map(p => block([p.x - 0.36, p.x + 0.36, p.z - 0.36, p.z + 0.36])),
      block([GIFT.x - 0.5, GIFT.x + 0.5, GIFT.z - 0.5, GIFT.z + 0.5]),
    ];
    Object.assign(season, {
      scripts: life.scripts,
      drop: life.drop,
      after: life.after,
      sides: SIDES,
      wrapped: () => gifts.shut,
      showing: () => life.show || extras.loose > 0 || getStage().command === 'fireworks',
      acts: {
        tree: { at: 'mouse', side: SIDES.tree, not: () => tree.full },
        gift: { at: 'mouse', side: SIDES.gift, not: () => !gifts.shut },
        own: { at: 'mouse', side: SIDES.own, not: () => own.opened },
        pup: { at: 'mouse', side: SIDES.pup, not: () => extras.kennel.opened },
        remote: { at: 'mouse', side: SIDES.remote, not: () => extras.secret.opened },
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
      [tree, gifts, own, extras, weather].forEach(o => o.dispose());
    };
  }, [it, nodes]);

  /* The room without gravity. Meanwhile nothing in it can be clicked: the camera
     flies to where things belong, not to where they are. */
  const adrift = useMemo(() => {
    const { bones } = nodes.Wolf3D_Head.skeleton;
    return createAdrift(scene, name => bones.find(b => new RegExp(`${name}(_\\d+)?$`).test(b.name)));
  }, [scene, nodes]);
  const shut = useRef(false);
  const lens = useRef({ k: 0, far: null });
  useFrame(() => {
    adrift.undo();
    const off = paint.room > 0 && it.extras.loose > 0;
    if (off === shut.current) return;
    shut.current = off;
    setEvents({ enabled: !off });
    if (off) {
      setStage({ screenHover: false });
      document.body.style.cursor = 'auto';
    }
  }, -1); // before the clip poses him
  useEffect(
    () => () => {
      adrift.undo();
      setEvents({ enabled: true });
    },
    [adrift, setEvents]
  );
  const stepBack = (dt, loose) => {
    const l = lens.current;
    if (!controls?.enabled || (!loose && !l.far)) return;
    l.far ??= { min: controls.minDistance, max: controls.maxDistance, at: controls.getDistance() };
    l.k = THREE.MathUtils.damp(l.k, loose > 0 ? 1 : 0, 1.3, dt);
    const { min, max, at } = l.far;
    const done = !loose && l.k < 2e-3;
    controls.minDistance = done ? min : Math.max(min, at * (1 + BACK * l.k));
    controls.maxDistance = done ? max : Math.max(max, controls.minDistance);
    if (done) lens.current = { k: 0, far: null };
  };

  const up = useRef(0); // seconds since it may be there
  useFrame(({ camera, clock, size }, delta) => {
    root.current.visible = paint.room > 0 || paint.warm > 0;
    const { tree, gifts, own, extras, weather, hat, life, light } = it;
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
    extras.step(dt, clock.elapsedTime, start);
    const { loose } = extras;
    if (!calm) {
      light.forEach(l => l.step(loose, clock.elapsedTime));
      adrift.apply(loose, clock.elapsedTime, dt);
      stepBack(dt, loose);
    }
    tree.step(dt, clock.elapsedTime, start, scale, fade, loose);
    gifts.step(dt, start, fade);
    own.step(dt, clock.elapsedTime, camera, start);
    // the controls put it straight again before every frame
    if (life.sway && !calm && controls?.enabled) {
      camera.rotateZ(Math.sin(clock.elapsedTime * 4.2) * 0.05 * life.sway);
      camera.updateMatrixWorld();
    }
    weather.step(dt, scale, fade, size.width / size.height, start, calm ? 0 : loose);
    life.step(dt, camera);
    lamp.current.intensity = 5 * tree.glow * fade;

    // it falls onto his head
    const t = calm ? 9 : up.current - 1.6;
    hat.visible = start && t > 0;
    const fall = Math.min(1, Math.max(0, t) / 0.7);
    hat.position.set(HAT.at[0], HAT.at[1] + 0.5 * (1 - fall * fall) + 0.17 * loose, HAT.at[2]);
    hat.rotation.set(HAT.tilt[0], calm ? 0 : loose * Math.sin(clock.elapsedTime * 0.7) * 0.7, HAT.tilt[2] + loose * Math.sin(clock.elapsedTime * 0.9) * 0.25);
    const give = fall < 1 ? 1 : 0.55 + 0.45 * spring((t - 0.7) / 0.8 + 0.12);
    const wide = (2 - give) ** 0.5;
    const [x, y, z] = HAT.size;
    hat.scale.set(x * wide, y * give, z * wide).multiplyScalar(Math.min(1, Math.max(0.01, t * 4)));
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
        <primitive object={it.extras.group} />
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
        {[['pup', PUP], ['remote', REMOTE]].map(([what, p]) => (
          <mesh key={what} visible={false} position={[p.x, 0.35, p.z]} {...touch(what)}>
            <boxGeometry args={[0.66, 0.66, 0.66]} />
          </mesh>
        ))}
        <mesh visible={false} position={[OWN.x, 0.4, OWN.z]} {...touch('own')}>
          <boxGeometry args={[0.72, 0.75, 0.72]} />
        </mesh>
      </group>
    </>
  );
};

export default Christmas;
