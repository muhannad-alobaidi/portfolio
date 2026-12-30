/* eslint-disable react/prop-types */
/*
  The camera, as one shot that only ever flies forward:

    0 -> 1  a long run-up through the dark to the workstation
    1       the visitor's own: OrbitControls has it
    1 -> 2  round to the front of the monitor, through its glass, and on out of
            the other side to where the brain floats
    2 -> 3  through the brain and on; 3 is 0 again

  The name hangs in front of the camera wherever that is, so 3 and 0 look the
  same from two different places. Crossing over moves the camera from one to the
  other and takes the sky along, and nobody can tell.

  A pure function of scroll, so it scrubs both ways.
*/
import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { SECTIONS, band } from '../../utils/sceneTransition';
import { cameraHome, getStage } from '../../utils/stage';
import { prefersReducedMotion } from '../../utils/device';
import { START, paint } from './page';

const RUN_UP = 24;
const BEYOND = 6; // from the glass to where the brain is looked at
const ONWARD = 18;
const IN_ROOM = 0.03; // of scroll, either side of the stop

const shortest = a => Math.atan2(Math.sin(a), Math.cos(a));

const Director = ({ progress, sky }) => {
  const controls = useThree(s => s.controls);
  const scene = useThree(s => s.scene);
  const calm = useMemo(prefersReducedMotion, []);
  const mine = useRef(true); // we have the camera, not the visitor
  const last = useRef(0);
  const glass = useRef({ at: new THREE.Vector3(0, 3.9, 3), out: new THREE.Vector3(0, 0, -1) });
  const v = useMemo(
    () => ({
      look: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      was: new THREE.Matrix4(),
      now: new THREE.Matrix4(),
    }),
    []
  );

  useFrame(({ camera }) => {
    const p = progress.current;
    const inRoom = Math.abs(p - 1) <= (calm ? 0.5 : IN_ROOM);
    paint.room = band(p, 0.15, 0.6) * (1 - band(p, 1.42, 1.64));

    if (inRoom && controls) {
      if (mine.current) {
        mine.current = false;
        const { pos, look } = cameraHome.current ?? START;
        camera.position.copy(pos);
        controls.target.copy(look);
        controls.enabled = true;
        controls.update();
      }
      camera.updateMatrixWorld();
      last.current = p;
      return;
    }
    if (!mine.current) {
      // the monitor's or the phone's own flight still has it
      if (!controls?.enabled || getStage().phone) return;
      mine.current = true;
      cameraHome.current = { pos: camera.position.clone(), look: controls.target.clone() };
    }
    if (controls) controls.enabled = false;

    const { pos, look } = cameraHome.current ?? START;
    v.was.copy(camera.matrixWorld);

    if (p <= 1) {
      // straight at the desk along the line it will be seen from
      v.dir.subVectors(look, pos).normalize();
      const left = calm ? 1 : 1 - band(p, 0, 1 - IN_ROOM);
      camera.position.copy(pos).addScaledVector(v.dir, -RUN_UP * left);
      v.look.copy(camera.position).add(v.dir);
    } else {
      const { at, out } = glass.current;
      const screen = scene.getObjectByName('MY_SCREEN_MY_SCREEN_0');
      if (screen) {
        screen.geometry.boundingBox ?? screen.geometry.computeBoundingBox();
        screen.geometry.boundingBox.getCenter(at).applyMatrix4(screen.matrixWorld);
        out.set(0, 1, 0).transformDirection(screen.matrixWorld);
      }
      const dx = pos.x - at.x;
      const dz = pos.z - at.z;
      const far = Math.hypot(dx, dz);
      const along = calm ? 1 : band(p, 1 + IN_ROOM, 1.92);
      const left = far - along * (far + BEYOND);

      if (left > 0) {
        // polar around the screen, so a camera that is behind the monitor goes
        // round it instead of through its back
        const k = 1 - left / far;
        const a0 = Math.atan2(dx, dz);
        const a = a0 + shortest(Math.atan2(out.x, out.z) - a0) * band(k, 0, 0.75);
        camera.position.set(
          at.x + Math.sin(a) * left,
          at.y + (pos.y - at.y) * (1 - k),
          at.z + Math.cos(a) * left
        );
        v.look.copy(at).addScaledVector(out, -0.5);
        v.look.lerpVectors(look, v.look, band(k, 0, 0.6));
        // out of the way before the lens touches the glass
        paint.room = THREE.MathUtils.smoothstep(left, 0.12, 1.5);
      } else {
        const on = calm ? 0 : band(p, 2.05, 3) * ONWARD;
        camera.position.copy(at).addScaledVector(out, left - on);
        v.look.copy(camera.position).sub(out);
        paint.room = 0;
      }
    }
    camera.lookAt(v.look);
    camera.updateMatrixWorld();

    // over the seam: the sky keeps its place around the camera
    if (Math.abs(p - last.current) > SECTIONS / 2 && sky.current) {
      v.now.copy(camera.matrixWorld).multiply(v.was.invert());
      sky.current.matrix.premultiply(v.now);
      sky.current.matrixWorldNeedsUpdate = true;
    }
    last.current = p;
  }, -0.5); // after OrbitControls, before everything that looks at the camera

  return null;
};

export default Director;
