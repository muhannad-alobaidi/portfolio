/*
  What belongs to the robot but has to be crisp: its speech bubble, and the
  button that sends it to pick up the globe it pushed off the cabinet. Robot.jsx
  puts both where they belong, every frame, by their transform.
*/
import { AnimatePresence, motion } from 'framer-motion';
import { nano } from './nano/nano';
import { talk } from './nano/speech';
import SpeechBubble from './SpeechBubble';
import { useStage } from '../utils/stage';

const soft = { duration: 0.32, ease: [0.22, 0.7, 0.2, 1] };

const RobotTalk = () => {
  const globe = useStage('globe');
  const phone = useStage('phone');
  const monitor = useStage('monitor');
  const laptop = useStage('laptopOpen');
  const free = !phone && !monitor && !laptop;
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <div ref={el => (talk.order = el)} className="robot-order-at absolute left-0 top-0 will-change-transform">
        <AnimatePresence>
          {globe === 'down' && free && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={soft}
              onClick={() => nano.order?.()}
              aria-label="Tell the robot to pick up the globe"
              className="robot-order"
            >
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                <path d="M8 10V2.5M4.8 5.4 8 2.2l3.2 3.2M2.5 9.5v2.2a1.8 1.8 0 0 0 1.8 1.8h7.4a1.8 1.8 0 0 0 1.8-1.8V9.5" />
              </svg>
              Pick it up
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      <SpeechBubble name="bubble" free={free} />
    </div>
  );
};

export default RobotTalk;
