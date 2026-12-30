/* eslint-disable react/prop-types */
/* The words beside his name: who that is, in a few lines, and the CV. */
import { motion } from 'framer-motion';

const rise = {
  hidden: { opacity: 0, y: 14 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.22, 0.7, 0.2, 1] } },
};
const listed = new Intl.ListFormat('en-GB', { type: 'conjunction' });

const AboutWords = ({ data: { role, bio, languages, cv }, onHide }) => (
  <motion.div
    className="node-detail about-words hide-scrollbar"
    initial="hidden"
    animate="shown"
    exit={{ opacity: 0, transition: { duration: 0.22 } }}
    variants={{ shown: { transition: { delayChildren: 0.5, staggerChildren: 0.12 } } }}
    role="region"
    aria-label="About Muhannad Alobaidi"
  >
    <motion.button type="button" variants={rise} className="node-up" onClick={onHide}>
      <svg width="7" height="12" viewBox="0 0 7 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 1 1 6l5 5" />
      </svg>
      Back to the drawing
    </motion.button>
    <motion.h2 variants={rise}>Muhannad Alobaidi</motion.h2>
    <motion.p variants={rise} className="node-meta">
      {role}
    </motion.p>
    {bio.map(text => (
      <motion.p key={text} variants={rise} className="node-text">
        {text}
      </motion.p>
    ))}
    <motion.p variants={rise} className="node-text about-speaks">
      I speak {listed.format(languages)}.
    </motion.p>
    <motion.div variants={rise} className="node-acts">
      <a className="node-act is-main" href={cv} download>
        Download my CV
      </a>
    </motion.div>
  </motion.div>
);

export default AboutWords;
