/* eslint-disable react/prop-types */
/* Under the thing that was picked in Contact: the address, and what to do with it. */
import { useEffect, useRef, useState } from 'react';
import { motion, useAnimationFrame } from 'framer-motion';
import { sounds } from '../../utils/sound';
import { contactTracker } from './trackers';

const DO = { LINKEDIN: 'Open', EMAIL: 'Write', PHONE: 'Call' };

const ContactWords = ({ leaf: { label, info, href } }) => {
  const place = useRef(null);
  const [done, setDone] = useState(false);
  useAnimationFrame(() => {
    const stage = contactTracker.current;
    if (stage && place.current) place.current.style.transform = `translate(${stage.more[0]}px, ${stage.more[1]}px)`;
  });
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => setDone(false), 2000);
    return () => clearTimeout(id);
  }, [done]);
  const site = /^https?:/.test(href);
  const copy = () =>
    navigator.clipboard?.writeText(site ? href : href.replace(/^\w+:/, '')).then(
      () => {
        setDone(true);
        sounds.tap();
      },
      () => {}
    );
  return (
    <div ref={place} className="contact-words" role="region" aria-label={info}>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0, transition: { delay: 0.75, duration: 0.6, ease: [0.22, 0.7, 0.2, 1] } }}
        exit={{ opacity: 0, transition: { duration: 0.18 } }}
      >
        <p>{info}</p>
        <a href={href} {...(site && { target: '_blank', rel: 'noreferrer' })}>
          {DO[label]}
        </a>
        <button type="button" onClick={copy}>
          <span aria-live="polite">{done ? 'Copied' : 'Copy'}</span>
        </button>
      </motion.div>
    </div>
  );
};

export default ContactWords;
