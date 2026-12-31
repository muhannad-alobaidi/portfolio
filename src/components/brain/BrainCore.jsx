/* eslint-disable react/prop-types */
/*
  The part of the brain section that lives in the World's scene: the brain
  itself, the ring of projects, the road of the jobs, the line that draws
  him, the things to reach him by, and the steps of what he studied.
*/
import { Suspense, lazy, useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { modelsHere } from '../../utils/preloadScenes';
import { BRAIN_GRAPH } from './brainData';
import TwinBrain from './TwinBrain';
import ContactThings from './ContactThings';
import ProjectRing from './ProjectRing';
import OneLine from './OneLine';
import SkillTree from './SkillTree';
import StudyThings from './StudyThings';
import TimeRoad from './TimeRoad';

// not before his model, or it would be fetched a second time
const RoadMan = lazy(() =>
  Promise.all([import('./RoadMan'), modelsHere]).then(([m]) => m)
);

const PROJECTS = BRAIN_GRAPH.children.find(c => c.ring).children;

const BrainCore = ({ progress }) => {
  const group = useRef(null);
  const gl = useThree(s => s.gl);
  const scene = useThree(s => s.scene);
  const camera = useThree(s => s.camera);
  useEffect(() => {
    gl.compile(group.current, camera, scene); // now, not on the way here
  }, [gl, scene, camera]);
  return (
    <group ref={group}>
      <TwinBrain progress={progress} nodes={BRAIN_GRAPH.children} />
      <ProjectRing leaves={PROJECTS} progress={progress} />
      <SkillTree />
      <TimeRoad />
      <Suspense fallback={null}>
        <RoadMan />
      </Suspense>
      <OneLine />
      <ContactThings />
      <StudyThings />
    </group>
  );
};

export default BrainCore;
