/* eslint-disable react/prop-types */
/*
  The camera, as one shot that only ever flies forward:

    0 -> 1  a long run-up through the dark to the workstation
    1       the visitor's own: OrbitControls has it
    1 -> 2  round to his ear, in, and down a tunnel (Tunnel.jsx) to where the
            brain floats
    2 -> 3  through the brain and on; 3 is 0 again

  The name hangs in front of the camera wherever that is, so 3 and 0 look the
  same from two different places. Crossing over moves the camera from one to the
  other and takes the sky along, and nobody can tell.

  A pure function of scroll, so it scrubs both ways.
*/
import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { SECTIONS, TUNNEL, band } from '../../utils/sceneTransition';
import { cameraHome, getStage } from '../../utils/stage';
import { prefersReducedMotion } from '../../utils/device';
import { START, paint } from './page';

const RUN_UP = 24;
const BEYOND = 6; // from his ear to where the brain is looked at
const EAR = [0.092, 0.085, 0.048]; // the left one, as his head measures
const EAR_AT = 1.52; // of scroll
const CLOSE = 0.24; // how near you get before the tunnel has you
const ONWARD = 18;
const IN_ROOM = 0.03; // of scroll, either side of the stop

/* sets off and arrives without a jolt */
const gently = t => band(t, 0, 1);
const shortest = a => Math.atan2(Math.sin(a), Math.cos(a));

const Director = ({ progress, sky }) => {
  const controls = useThree(s => s.controls);
  const scene = useThree(s => s.scene);
  const calm = useMemo(prefersReducedMotion, []);
  const mine = useRef(true); // we have the camera, not the visitor
  const last = useRef(0);
  const ear = useRef({ at: new THREE.Vector3(0.35, 4.35, 0.44), out: new THREE.Vector3(1, 0, 0) });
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
      const head = scene.getObjectByName('mixamorigHead_1');
      const side = pos.x < 0 ? -1 : 1;
      const { at, out } = ear.current;
      if (head && paint.room > 0) {
        head.localToWorld(at.set(EAR[0] * side, EAR[1], EAR[2]));
        out.set(side, 0.08, 0.2).transformDirection(head.matrixWorld);
        paint.ear.copy(at);
      }
      v.dir.subVectors(pos, at);
      const far = v.dir.length();
      const along = calm ? 1 : gently((p - 1 - IN_ROOM) / (EAR_AT - 1 - IN_ROOM));
      // by the same share of the way left at every moment, not the same distance:
      // that is what the eye sees as an even approach, so it can ease in and out
      const left = far * (CLOSE / far) ** along;

      // round him, until his ear is straight ahead
      const k = band(along, 0, 0.9);
      const a0 = Math.atan2(v.dir.x, v.dir.z);
      const e0 = Math.asin(v.dir.y / far);
      const a = a0 + shortest(Math.atan2(out.x, out.z) - a0) * k;
      const e = e0 + (Math.asin(out.y) - e0) * k;
      v.dir.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));

      // on through the tunnel, and later through the brain
      const on = calm
        ? BEYOND
        : band(p, EAR_AT, 2) * BEYOND + band(p, 2.05, 3) * ONWARD;
      camera.position.copy(at).addScaledVector(v.dir, left - on);
      v.look.copy(camera.position).sub(v.dir);
      v.look.lerpVectors(look, v.look, band(along, 0, 0.6));
      // behind the walls of the tunnel there is nothing to see
      paint.room = calm ? 1 - band(p, 1.42, 1.64) : p < TUNNEL.wide ? 1 : 0;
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
