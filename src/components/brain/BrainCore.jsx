/* eslint-disable react/prop-types */
/*
  The part of the brain section that lives in the World's scene: the brain
  itself, the ring of projects, the road of the jobs, and the contact icons made of particles.
*/
import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { BRAIN_GRAPH } from './brainData';
import TwinBrain from './TwinBrain';
import GlyphField from './GlyphField';
import ProjectRing from './ProjectRing';
import SkillTree from './SkillTree';
import TimeRoad from './TimeRoad';

// icons of the glyph nodes (contact channels), in node order
const ICONS = (
  BRAIN_GRAPH.children.find(c => c.children?.some(n => n.particleIcon))?.children ?? []
)
  .filter(n => n.particleIcon)
  .map(n => n.particleIcon);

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
      {ICONS.length > 0 && <GlyphField icons={ICONS} />}
    </group>
  );
};

export default BrainCore;
