/* eslint-disable react/no-unknown-property */
/*
  The room follows the sun over Baghdad: neutral daylight, orange at the edges
  of the day, and at night mostly the glow of the monitor. The number of lights
  never changes (that would recompile every material), only what they do.
*/
import { useMemo } from 'react';
import { Color } from 'three';
import { Environment } from '@react-three/drei';
import { useBaghdad } from '../../utils/baghdad';

const RoomLight = () => {
  const { hour, sun, day, dusk } = useBaghdad();
  const look = useMemo(() => {
    const arc = ((hour - 6) / 12) * Math.PI; // sunrise one side, sunset the other
    return {
      position: [Math.cos(arc) * 12, 3 + Math.max(0, sun) * 12, 5],
      color: new Color('#fff4e2').lerp(new Color('#ff7a2e'), dusk),
      intensity: day * 0.9 + dusk * 2.2,
    };
  }, [hour, sun, day, dusk]);

  return (
    <>
      <ambientLight
        intensity={0.1 + 0.12 * (1 - day)}
        color={day > 0.5 ? '#ffffff' : '#5f86ff'}
      />
      <hemisphereLight intensity={0.15} groundColor="black" />
      <directionalLight {...look} />
      {/* the monitor lighting his face; you only notice it after dark */}
      <pointLight
        position={[-0.4, 3.9, 0.9]}
        color="#58dcff"
        intensity={0.4 + 9 * (1 - day)}
        distance={7}
      />
      <Environment
        files="/images/blue_photo_studio_2k.hdr"
        blur={0.5}
        resolution={128}
        environmentIntensity={0.38 + 0.62 * day}
      />
    </>
  );
};

export default RoomLight;
