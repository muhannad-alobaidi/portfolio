/* eslint-disable react/prop-types */
/* Under what was picked in Education: what and where it was, and a way to the words. */
import { useRef } from 'react';
import { motion, useAnimationFrame } from 'framer-motion';
import { nameOf, yearsOf } from './study';
import { studyTracker } from './trackers';

const StudyWords = ({ leaf, onTell }) => {
  const place = useRef(null);
  useAnimationFrame(() => {
    const stage = studyTracker.current;
    if (stage && place.current) place.current.style.transform = `translate(${stage.more[0]}px, ${stage.more[1]}px)`;
  });
  return (
    <div ref={place} className="contact-words" role="region" aria-label={nameOf(leaf)}>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0, transition: { delay: 0.75, duration: 0.6, ease: [0.22, 0.7, 0.2, 1] } }}
        exit={{ opacity: 0, transition: { duration: 0.18 } }}
      >
        <p>
          {nameOf(leaf)}
          <small>
            <span>{leaf.sub} · </span>
            {yearsOf(leaf)}
          </small>
        </p>
        <button type="button" className="is-main" onClick={onTell}>
          More
        </button>
      </motion.div>
    </div>
  );
};

export default StudyWords;
