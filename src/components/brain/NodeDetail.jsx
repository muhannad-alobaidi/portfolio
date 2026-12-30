/* eslint-disable react/prop-types */
/*
  The words beside an open leaf: what it is, what it was made with, and what else
  in the brain has to do with it. A technology that is used elsewhere can be
  picked, which shows where; threads (drawn by the engine) run from the leaf to
  whatever is listed here.
*/
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { others, related } from './links';
import { sounds } from '../../utils/sound';

const AS_IS = { AI: 'AI', CMS: 'CMS', SEK: 'SEK', '3D': '3D', DEVOPS: 'DevOps', LINKEDIN: 'LinkedIn', DEV: 'development', ENG: 'engineering' };
const nice = label =>
  label
    .split(' ')
    .map((w, i) => AS_IS[w] || (i ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase()))
    .join(' ')
    .replace(/· (\p{Ll})/gu, (_, c) => `· ${c.toUpperCase()}`);
const nameOf = node => node.project?.title || node.name || nice(node.label);
const metaOf = node =>
  node.project ? `${node.project.role} · ${node.project.year}` : node.sub;

const spoken = stat => stat.replace(/\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC|PRESENT)\b/g, w => w[0] + w.slice(1).toLowerCase());

const Copy = ({ text }) => {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => setDone(false), 2000);
    return () => clearTimeout(id);
  }, [done]);
  return (
    <button
      type="button"
      className="node-act"
      onClick={() =>
        navigator.clipboard?.writeText(text).then(
          () => {
            setDone(true);
            sounds.tap();
          },
          () => {}
        )
      }
    >
      <span aria-live="polite">{done ? 'Copied' : 'Copy'}</span>
    </button>
  );
};

const rise = {
  hidden: { opacity: 0, y: 14 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 0.7, 0.2, 1] } },
};

const NodeDetail = ({ at, node, category, brain, part }) => {
  // one of the skills is always open, a technology only when it was asked for
  const [tag, setTag] = useState(part?.name ?? node.skills?.[0].name ?? null);
  const list = useRef(null);
  const pick = name => {
    sounds.tap();
    setTag(now => (now === name && !node.skills ? null : name));
  };
  const [seen, setSeen] = useState(part);
  if (part !== seen) {
    setSeen(part);
    if (part && others(at, part.name)) setTag(tag === part.name && !node.skills ? null : part.name);
  }
  useEffect(() => {
    const { current } = brain;
    current?.mark(tag);
    return () => current?.mark(null);
  }, [brain, tag]);
  const links = useMemo(() => related(at, tag), [at, tag]);
  const { project } = node;
  const href = project?.links.preview || node.href;
  const site = /^https?:/.test(href || '');
  const contact = category.label === 'CONTACT';

  useEffect(() => {
    const { current } = brain;
    current?.setThreads([...(list.current?.querySelectorAll('button') || [])]);
    return () => current?.setThreads([]);
  }, [brain, links]);

  return (
    <motion.div
      className="node-detail hide-scrollbar"
      initial="hidden"
      animate="shown"
      exit={{ opacity: 0, transition: { duration: 0.22 } }}
      variants={{ shown: { transition: { delayChildren: 0.45, staggerChildren: 0.07 } } }}
      role="region"
      aria-label={nameOf(node)}
    >
      <motion.button type="button" variants={rise} className="node-up" onClick={() => brain.current?.open(-1)}>
        <svg width="7" height="12" viewBox="0 0 7 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 1 1 6l5 5" />
        </svg>
        All {category.label.toLowerCase()}
      </motion.button>

      <motion.h2 variants={rise}>{nameOf(node)}</motion.h2>
      <motion.p variants={rise} className="node-meta">
        {category.label !== 'SKILLS' && metaOf(node)}
        {!project && node.stat && <span>{spoken(node.stat)}</span>}
      </motion.p>
      <motion.p variants={rise} className={contact ? 'node-address' : 'node-text'}>
        {node.info}
      </motion.p>

      {project && (
        <motion.ul variants={rise} className="node-points">
          {project.highlights.slice(0, 3).map(point => (
            <li key={point}>{point}</li>
          ))}
        </motion.ul>
      )}

      {href && href !== '/' && (
        <motion.div variants={rise} className="node-acts">
          <a
            className="node-act is-main"
            href={href}
            {...(site && { target: '_blank', rel: 'noreferrer' })}
          >
            {contact
              ? { LINKEDIN: 'Open the profile', EMAIL: 'Write to me', PHONE: 'Call me' }[node.label]
              : href.includes('apps.apple.com')
                ? 'See it on the App Store'
                : 'Visit the site'}
          </a>
          {contact && <Copy text={site ? href : href.replace(/^\w+:/, '')} />}
        </motion.div>
      )}

      {node.skills && (
        <motion.ul variants={rise} className="node-skills">
          {node.skills.map(({ name, mark, proof }) => (
            <li key={name}>
              <button type="button" aria-pressed={tag === name} onClick={() => pick(name)}>
                <b>{name}</b>
                {mark && <em>{mark}</em>}
                {tag === name && <span>{proof}</span>}
              </button>
            </li>
          ))}
        </motion.ul>
      )}

      {node.tags && (
        <motion.div variants={rise} className="node-tags">
          {node.tags.map(name =>
            others(at, name) ? (
              <button
                key={name}
                type="button"
                aria-pressed={tag === name}
                onClick={() => pick(name)}
              >
                {name}
              </button>
            ) : (
              <span key={name}>{name}</span>
            )
          )}
        </motion.div>
      )}

      {links.length > 0 && (
        <motion.div variants={rise} className="node-links" ref={list}>
          <h3>{!tag ? 'Connected to' : node.skills ? 'Where I did it' : `Also uses ${tag}`}</h3>
          {links.map(l => (
            <button key={l.at.join()} type="button" onClick={() => brain.current?.go(l.at)}>
              {l.node.project && <img src={l.node.project.image} alt="" />}
              <span>
                {nameOf(l.node)}
                <small>{l.kind === 'PROJECTS' ? 'Project' : l.kind === 'EXPERIENCE' ? l.node.sub : nice(l.kind)}</small>
              </span>
            </button>
          ))}
        </motion.div>
      )}
    </motion.div>
  );
};

export default NodeDetail;
