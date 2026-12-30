/* eslint-disable react/prop-types */
/* eslint-disable react/no-unknown-property */
/*
  Hologram reveal for the workstation, after Tripo Studio's "Hologram Style".

    1. beams      hairline light fans strike the floor and the first sparks land
    2. build      a white-hot line climbs the model, sparks swarming above it and
                  teal glass cooling below it, glyph rain falling at both sides
    3. cool       the heat drains out, beams thin away; a complete hologram stands
    4. scan       a bright bar sweeps up once more and leaves the real,
                  textured scene behind it

  1-3 follow the reference. Tripo stays a hologram at that point; 4 is ours,
  because this scene has to end up as the real thing.

  This file is the timeline only. The surface look is in revealMaterial.js, and
  sparks, beams, rain and bloom are in revealFx.js.
*/
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CLOCK, REVEAL, patchReveal, setReveal } from './revealMaterial';
import {
  sampleSurface,
  createSparks,
  createBeams,
  createRain,
  createBloom,
} from './revealFx';
import { nano } from '../nano/nano';
import { paint } from '../world/page';
import { sounds } from '../../utils/sound';
import { isLowPower, prefersReducedMotion } from '../../utils/device';

/* ── timeline, seconds ──────────────────────────────────────────────────── */
const BUILD_AT = 0.35;
const BUILD = 3.3;
const COOL_AT = BUILD_AT + BUILD - 0.1;
const COOL = 1.2;
const SCAN_AT = COOL_AT + COOL + 0.25;
const SCAN = 1.7;
const TOTAL = SCAN_AT + SCAN + 0.35;

const ramp = (t, from, length) => {
  const x = Math.min(1, Math.max(0, (t - from) / length));
  return x * x * (3 - 2 * x);
};
const linear = (t, from, length) =>
  Math.min(1, Math.max(0, (t - from) / length));

/* Mounted only while the reveal plays. */
const RevealFx = ({ fx, bloom }) => {
  const gl = useThree(s => s.gl);

  useEffect(() => {
    if (!bloom) return;
    bloom.compile(gl);
    // light spills over the finished picture
    paint.after = () => {
      if (paint.room <= 0) return;
      const left = 1 - ramp(CLOCK.t, SCAN_AT + SCAN * 0.35, SCAN * 0.65);
      bloom.render(gl, 0.42 * left * paint.room);
    };
    return () => {
      paint.after = null;
    };
  }, [bloom, gl]);

  useFrame(({ size }) => {
    const t = CLOCK.t;
    fx.rain.material.uniforms.uAspect.value = size.width / size.height;
    fx.rain.material.uniforms.uRain.value =
      ramp(t, 0.2, 2.2) * (1 - linear(t, COOL_AT + 0.6, TOTAL - COOL_AT - 0.6));
    fx.beams.material.uniforms.uBeams.value =
      ramp(t, 0, 0.5) * (1 - ramp(t, COOL_AT + 0.2, 0.9));
  });

  return (
    <>
      <primitive object={fx.rain} />
      <primitive object={fx.beams} />
      <primitive object={fx.sparks} />
    </>
  );
};

/*
  Measures the scene and builds the effects for it. Has to run after the first
  animation update: before that the character is still in its bind pose, metres
  below the floor, which throws off both the sweep's range and the sparks.
*/
function buildFx(root, lowPower, dpr) {
  // not updateWorldMatrix(): that one skips SkinnedMesh's own override
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (o.isSkinnedMesh) o.computeBoundingBox(); // re-measure in this pose
  });
  const box = new THREE.Box3().setFromObject(root);
  const span = Math.max(0.001, box.max.y - box.min.y);
  const reach = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
  const center = box.getCenter(new THREE.Vector3());

  const beams = createBeams(
    sampleSurface(root, lowPower ? 400 : 1300),
    center,
    span,
    reach
  );
  nano.rig = { emitters: beams.userData.emitters, center };

  return {
    min: box.min.y,
    span,
    sparks: createSparks(sampleSurface(root, lowPower ? 4000 : 18000), dpr),
    beams,
    rain: createRain(),
  };
}

function disposeFx({ sparks, beams, rain }) {
  rain.material.uniforms.uAtlas.value.dispose();
  for (const o of [sparks, beams, rain]) {
    o.geometry.dispose();
    o.material.dispose();
  }
}

/*
  Wraps the loaded models. Materials are patched in a layout effect, so no frame
  ever shows the un-patched model, and before the Room's passive effect, so
  gl.compile() warms the programs that will actually be used.

  The timeline stays at zero until the page has all but come to rest here.
*/
const Materialize = ({ children, progress }) => {
  const group = useRef();
  const phase = useRef('measure'); // measure -> ready -> playing -> done
  const waited = useRef(0);
  const [fx, setFx] = useState(null);
  const lowPower = useMemo(isLowPower, []);
  const bloom = useMemo(() => (lowPower ? null : createBloom()), [lowPower]);

  useLayoutEffect(() => {
    group.current.traverse(o => {
      if (o.isMesh) [].concat(o.material).forEach(patchReveal);
    });

    // rewind: on a remount (the canvas is rebuilt on WebGL context loss) the
    // materials are still patched, so replaying is just a uniform reset
    const skip = prefersReducedMotion();
    phase.current = skip ? 'done' : 'measure';
    CLOCK.t = 0;
    nano.released = skip;
    waited.current = 0;
    CLOCK.done = skip;
    setReveal({
      uActive: skip ? 0 : 1,
      uFront: -1e3,
      uReal: -1e3,
      uHeat: 1,
      uBar: 0,
    });
  }, []);

  useEffect(() => () => fx && disposeFx(fx), [fx]);
  useEffect(() => () => bloom?.dispose(), [bloom]);

  useFrame((state, dt) => {
    if (phase.current === 'done') return;
    if (phase.current === 'measure') {
      phase.current = 'ready';
      const made = buildFx(group.current, lowPower, state.viewport.dpr);
      REVEAL.uSpan.value = made.span;
      setFx(made);
      return;
    }
    if (!fx) return;
    if (phase.current === 'ready' && Math.abs(progress.current - 1) < 0.06) {
      // the nano bots are the projectors; give them time to get here
      waited.current += dt;
      if (!nano.assembled && waited.current < 6) return;
      phase.current = 'playing';
      sounds.build(BUILD);
    }
    if (phase.current !== 'playing') return;

    // clamped: a tab backgrounded mid-reveal must not skip the animation on its
    // first frame back
    const before = CLOCK.t;
    CLOCK.t += Math.min(dt, 1 / 20) * CLOCK.speed;
    const t = CLOCK.t;
    if (before < SCAN_AT && t >= SCAN_AT) sounds.scan(SCAN);
    // the beams are out: the projectors have done their job
    if (t >= COOL_AT + 1.1) nano.released = true;
    const { min, span } = fx;

    REVEAL.uTime.value = t;
    setReveal({
      // overshoots the top so the ragged edge and the last sparks clear it
      uFront: min - 0.03 * span + 1.08 * span * linear(t, BUILD_AT, BUILD),
      uHeat: 1 - ramp(t, COOL_AT, COOL),
      uReal: min - 0.08 * span + 1.2 * span * ramp(t, SCAN_AT, SCAN),
      uBar: ramp(t, SCAN_AT, 0.25),
    });

    if (t >= TOTAL) {
      phase.current = 'done';
      setReveal({ uActive: 0 });
      CLOCK.done = true;
      setFx(null);
    }
  });

  return (
    <>
      <group ref={group}>{children}</group>
      {fx && <RevealFx fx={fx} bloom={bloom} />}
    </>
  );
};

export default Materialize;
