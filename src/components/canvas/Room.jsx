/* eslint-disable react/prop-types */
/* eslint-disable react/no-unknown-property */
/*
  The workstation: him, his desk, his phone, and the light they stand in. One
  part of the World's scene; it only works while some of it can be seen.
*/
import { lazy, memo, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import Muha from '../Muha2';
import Desk from './Desk';
import Phone from './Phone';
import Laptop from './Laptop';
import Character from './Character';
import Mouse from './Mouse';
import { CalloutTracker } from './Callouts';
import RoomLight from './RoomLight';
import Floor from './Floor';
import Materialize from './Materialize';
import { framing, paint } from '../world/page';
import { festive } from '../../utils/season';
import { forgetFiles, sceneReady } from '../../utils/preloadScenes';

// OrbitControls sets touch-action:none on the canvas when it connects;
// restore vertical panning so the page can still be scrolled by touch
const TouchScrollFix = () => {
  const gl = useThree(state => state.gl);
  const controls = useThree(state => state.controls);
  useEffect(() => {
    gl.domElement.style.touchAction = 'pan-y';
  }, [gl, controls]);
  return null;
};

// without it the room is as it always is
const Christmas = festive && lazy(() => import('../xmas/Christmas').catch(() => ({ default: () => null })));

const WARM_FRAMES = 3;

/*
  gl.compile() only starts a shader. three.js finishes it the first time it is
  drawn, and that waits for the GPU: up to 25 ms, whenever something turns up
  that wasn't in the warm frames (the robot's shadow, say). So finish them here,
  a few milliseconds a frame, as soon as the driver has them.
*/
const FINISH = 4; // ms a frame
const finished = new WeakSet();
function finishShaders(gl) {
  const until = performance.now() + FINISH;
  for (const program of gl.info.programs) {
    if (finished.has(program) || !program.isReady()) continue;
    program.getUniforms();
    program.getAttributes();
    finished.add(program);
    if (performance.now() > until) return;
  }
}

const Room = ({ progress, monitor }) => {
  const room = useRef(null);
  const gl = useThree(s => s.gl);
  const scene = useThree(s => s.scene);
  const camera = useThree(s => s.camera);
  const { back, look } = framing(useThree(s => s.size));

  /*
    Compile everything and draw a few frames now, while the splash is up and
    the veil is down, so that no shader, texture or buffer is left to upload in
    the middle of a scroll.
  */
  useEffect(() => {
    gl.compile(scene, camera);
    paint.warm = WARM_FRAMES;
  }, [gl, scene, camera]);

  useFrame(() => {
    room.current.visible = paint.room > 0 || paint.warm > 0;
    if (paint.warm > 0 && --paint.warm === 0) {
      sceneReady.current = true;
      forgetFiles();
    }
    finishShaders(gl);
  });

  return (
    <>
      <TouchScrollFix />
      {/* the lights stay on: turning one off recompiles every material */}
      <spotLight position={[-20, 50, 10]} angle={0.12} penumbra={1} />
      <RoomLight />
      <OrbitControls
        makeDefault
        // the point the camera orbits and keeps centered: raising Y aims
        // the camera higher, which pushes the model lower in the frame
        target={look}
        enableZoom={false}
        maxDistance={10 * back}
        minDistance={7 * back}
        maxPolarAngle={Math.PI / 3}
        minPolarAngle={Math.PI / 3}
        autoRotate
        autoRotateSpeed={1}
        enablePan={false}
      />
      <group ref={room}>
        <Floor />
        {/* the models build in rather than popping: hologram -> scan ->
            textured. Materialize patches their materials in a layout effect,
            before the compile above */}
        <Materialize progress={progress}>
          <Muha {...monitor} />
          <Desk />
          <Phone />
          <Laptop />
        </Materialize>
        <Character />
        <Mouse />
        <CalloutTracker progress={progress} />
      </group>
      {Christmas && <Christmas progress={progress} />}
    </>
  );
};

export default memo(Room);
