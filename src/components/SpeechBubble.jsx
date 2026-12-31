/* eslint-disable react/prop-types */
/* The robot's speech bubble. The room and the brain have one each, as only the scene
   you are at shows; Robot.jsx moves the one that goes by this `name` in `talk`. */
import { AnimatePresence, motion } from 'framer-motion';
import { talk, useSpeech } from './nano/speech';

const soft = { duration: 0.32, ease: [0.22, 0.7, 0.2, 1] };

const SpeechBubble = ({ name, free = true }) => {
  const line = useSpeech();
  return (
    <div
      ref={el => (talk[name] = el)}
      aria-hidden="true"
      className="absolute left-0 top-0 z-20 pointer-events-none will-change-transform"
    >
      <AnimatePresence>
        {line && free && (
          <motion.div
            key={line.id}
            initial={{ opacity: 0, scale: 0.7, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.18 } }}
            transition={soft}
            data-who={line.who}
            className="robot-bubble"
          >
            {line.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SpeechBubble;
