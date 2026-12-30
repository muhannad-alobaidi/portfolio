/*
  His mouse, which ships as part of his model but never moved: it goes along
  with his right hand for as long as that is on it, stays where he leaves it, and
  can be pushed about by the robot (`mouseProp.held`, see `help` in nano/life.js).

  Must be mounted AFTER <Character/>: it needs the hand where it ends up.
*/
import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mouseProp as mouse } from '../../utils/stage';
import { paint } from '../world/page';
import { CLOCK } from './revealMaterial';

const { clamp, damp } = THREE.MathUtils;

/* the parts of it in muha.glb */
const PARTS = [
  'Color-PewDiePie-Logo',
  ...['063', '064', '065', '066', '067', '068', '069', '072', '073', '076', '081', '088'].map(n => `Cube${n}`),
  ...['009', '010', '012'].map(n => `Cylinder${n}`),
];
/* where his wrist is when it lies where it was modelled */
const WRIST = { x: -0.93, z: 1.49 };
/* his hand comes down on it below this, and has let go above the other */
const DOWN = 2.87;
const UP = 2.895;

const Mouse = () => {
  const scene = useThree(s => s.scene);
  const v = useMemo(
    () => ({
      parts: null,
      hand: null,
      on: false,
      at: new THREE.Vector3(),
      last: '',
      move: new THREE.Matrix4(),
      m: new THREE.Matrix4(),
    }),
    []
  );

  useFrame((_, delta) => {
    if (paint.room <= 0 || !CLOCK.done) return;
    if (!v.parts) {
      v.hand = scene
        .getObjectByProperty('isSkinnedMesh', true)
        ?.skeleton.bones.find(b => /RightHand(_\d+)?$/.test(b.name));
      if (!v.hand) return;
      v.parts = PARTS.map(name => scene.getObjectByName(name)).filter(Boolean).map(o => {
        o.updateMatrix();
        o.matrixAutoUpdate = false;
        return { o, home: o.matrix.clone() };
      });
    }

    const { at } = v;
    v.hand.getWorldPosition(at);
    v.on = !mouse.held && at.x < -0.64 && at.y < (v.on ? UP : DOWN);
    if (v.on) {
      const dt = Math.min(delta, 1 / 20);
      mouse.x = damp(mouse.x, clamp(at.x - WRIST.x, -0.3, 0.26), 15, dt);
      mouse.z = damp(mouse.z, clamp(at.z - WRIST.z, -0.2, 0.2), 15, dt);
      // his arm turns about the elbow
      mouse.yaw = damp(mouse.yaw, mouse.x * -0.5, 8, dt);
    }

    const now = `${mouse.x.toFixed(4)} ${mouse.z.toFixed(4)} ${mouse.yaw.toFixed(3)}`;
    if (now === v.last) return;
    v.last = now;
    // about its own middle, in the room; its parts have frames of their own
    v.move
      .makeTranslation(mouse.home.x + mouse.x, 0, mouse.home.z + mouse.z)
      .multiply(v.m.makeRotationY(mouse.yaw))
      .multiply(v.m.makeTranslation(-mouse.home.x, 0, -mouse.home.z));
    for (const { o, home } of v.parts) {
      const { matrixWorld } = o.parent;
      o.matrix.copy(matrixWorld).invert().multiply(v.move).multiply(matrixWorld).multiply(home);
      o.matrixWorldNeedsUpdate = true;
    }
  });
  return null;
};

export default Mouse;
