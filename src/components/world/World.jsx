/* eslint-disable react/prop-types */
/* eslint-disable react/no-unknown-property */
/*
  The whole site in one canvas: one world, one camera, one depth buffer. The
  bots can fly round the desk and behind the brain because they are really
  there. What has to be crisp or typed into (labels, the monitor's editor, the
  phone's app) is HTML laid over it.

  The room comes first, then a veil that fades it and nothing else, then the
  sky, the brain, the swarm and the robot (LAYER in page.js).
*/
import { Suspense, lazy, memo, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei/core/PerformanceMonitor';
import * as THREE from 'three';
import ErrorBoundary from '../ErrorBoundary';
import NanoSwarm from '../nano/NanoSwarm';
import Robot from '../nano/Robot';
import { nano } from '../nano/nano';
import Director from './Director';
import Sky from './Sky';
import Tunnel from './Tunnel';
import { FOV, LAYER, START, everywhere, paint } from './page';
import { maxDpr } from '../../utils/device';
import { modelsHere } from '../../utils/preloadScenes';
import { useWebGLRecovery } from '../../utils/useContextRecovery';

// not before its models, or it would fetch them a second time
const Room = lazy(() => Promise.all([import('../canvas/Room'), modelsHere]).then(([m]) => m));
const BrainCore = lazy(() => import('../brain/BrainCore'));

/* Fades what has been drawn so far into the page behind the canvas. */
const Veil = () => {
  const veil = useMemo(() => {
    const o = everywhere(
      new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
          fragmentShader: 'uniform float uFade; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, uFade); }',
          uniforms: { uFade: { value: 0 } },
          transparent: true,
          depthTest: false,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendSrc: THREE.ZeroFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
        })
      )
    );
    o.renderOrder = LAYER.veil;
    return o;
  }, []);
  useEffect(
    () => () => {
      veil.geometry.dispose();
      veil.material.dispose();
    },
    [veil]
  );
  useFrame(() => {
    veil.material.uniforms.uFade.value = 1 - paint.room;
    veil.visible = paint.room < 1 && (paint.room > 0 || paint.warm > 0);
  });
  return <primitive object={veil} />;
};

/* The one place that draws. Everything else has moved by the time it runs. */
const Painter = () => {
  useFrame(({ gl, scene, camera }) => {
    gl.render(scene, camera);
    paint.after?.(gl);
  }, 10);
  return null;
};

const World = memo(function World({ progress, monitor, brain }) {
  const { canvasKey, onCreated } = useWebGLRecovery();
  const best = useMemo(() => maxDpr(2), []);
  const [dpr, setDpr] = useState(best);
  const sky = useRef(null);
  // don't judge the machine by how it copes with loading
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSettled(true), 8000);
    return () => clearTimeout(id);
  }, []);

  return (
    <Canvas
      key={canvasKey}
      onCreated={onCreated}
      dpr={dpr}
      camera={{ position: START.pos.toArray(), fov: FOV, near: 0.05, far: 300 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
    >
      {settled && (
        <PerformanceMonitor
          bounds={() => [44, 57]}
          onDecline={() => {
            setDpr(d => Math.max(1, d * 0.75));
            nano.crowd = Math.max(0.25, nano.crowd * 0.6);
          }}
          onIncline={() => {
            setDpr(d => Math.min(best, d / 0.75));
            nano.crowd = Math.min(1, nano.crowd / 0.6);
          }}
          flipflops={3}
        />
      )}
      <Director progress={progress} sky={sky} />
      <Sky group={sky} />
      <Tunnel progress={progress} />
      <ErrorBoundary fallback={<group />}>
        <Suspense fallback={null}>
          <Room progress={progress} monitor={monitor} />
        </Suspense>
      </ErrorBoundary>
      <Veil />
      <ErrorBoundary fallback={<group />}>
        <Suspense fallback={null}>
          {brain && <BrainCore progress={progress} />}
        </Suspense>
      </ErrorBoundary>
      <Robot progress={progress} />
      <NanoSwarm progress={progress} />
      <Painter />
    </Canvas>
  );
});

export default World;
