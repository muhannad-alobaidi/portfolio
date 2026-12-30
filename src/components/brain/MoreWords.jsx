/* eslint-disable react/prop-types */
/* Under the drawing in About: asks for the words that go with it. */
import { useRef } from 'react';
import { motion, useAnimationFrame } from 'framer-motion';
import { selfTracker } from './trackers';

const MoreWords = ({ leaf, onTell }) => {
  const place = useRef(null);
  useAnimationFrame(() => {
    const self = selfTracker.current;
    if (self && place.current) place.current.style.transform = `translate(${self.more[0]}px, ${self.more[1]}px)`;
  });
  return (
    // the outer one has the place, as motion keeps a transform of its own
    <div ref={place} className="more-words">
      <motion.div
        initial={{ opacity: 0 }}
        // once the line has nearly finished
        animate={{ opacity: 1, transition: { delay: 1.6, duration: 0.9 } }}
      >
        <button type="button" onClick={onTell}>
          {leaf ? 'Tell me more' : 'My story'}
        </button>
      </motion.div>
    </div>
  );
};

export default MoreWords;
