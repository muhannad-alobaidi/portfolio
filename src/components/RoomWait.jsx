/*
  How far the workstation is, for whoever is there before it. The bots draw a
  desk meanwhile ('wait' in nano/NanoSwarm).
*/
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { sceneReady } from '../utils/preloadScenes';

const far = () =>
  sceneReady.current
    ? null
    : Math.min(99, Math.round((window.__boot?.share() ?? 0) * 100));

const RoomWait = () => {
  const [share, setShare] = useState(far);
  const waiting = share !== null;
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => setShare(far()), 250);
    return () => clearInterval(id);
  }, [waiting]);

  return (
    <AnimatePresence>
      {waiting && (
        <motion.p
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          className="absolute inset-x-4 top-[66%] text-center text-[13px] text-[#a9c6d6]"
        >
          Setting up the desk{share > 0 && ` ${share}%`}
        </motion.p>
      )}
    </AnimatePresence>
  );
};

export default RoomWait;
