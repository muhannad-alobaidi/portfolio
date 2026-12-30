/*
  What in the brain has to do with what. A job and the things made there belong
  together (`made`); everything else is joined by the technologies it shares.
  A place in the graph is [category, leaf], both as indexes.
*/
import { BRAIN_GRAPH } from './brainData';

const SAME = {
  'ASP.NET': '.NET', '.NET 8': '.NET', SCSS: 'Sass', 'React Three Fiber': 'three.js', 'TanStack Query': 'TanStack', 'TanStack Start': 'TanStack',
  LLMs: 'AI', MCP: 'AI', ML: 'AI', Pentesting: 'Security',
};
const same = tag => SAME[tag] || tag;

const LEAVES = BRAIN_GRAPH.children.flatMap((category, c) =>
  (category.children || []).map((node, i) => ({
    at: [c, i],
    kind: category.label,
    node,
    tags: new Set((node.tags || []).map(same)),
    // everything it was made with, not only what is listed beside it
    all: new Set([...(node.tags || []), ...(node.also || []), ...(node.project?.tech || [])].map(same)),
  }))
);
// shown in this order, and no more than this many of each
const MOST = { PROJECTS: 3, EXPERIENCE: 2, SKILLS: 2, EDUCATION: 1 };
const KINDS = Object.keys(MOST);
// sharing React with a course or a job doesn't make something its result; only
// `made` says so
const APART = new Set(['EDUCATION PROJECTS', 'EDUCATION EXPERIENCE', 'EXPERIENCE PROJECTS']);

const shared = (a, b) => [...a.tags].filter(t => b.tags.has(t)).length;
// `made` for a job; for a skill from practice, wherever it was proven
const results = ({ node }) => node.made || node.skills?.flatMap(s => s.at) || [];
const made = (a, b) => results(a).includes(b.node.label) || results(b).includes(a.node.label);
const find = ([c, i]) => LEAVES.find(l => l.at[0] === c && l.at[1] === i);
const inOrder = list =>
  list.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || b.score - a.score);

/* With `tag`, everything else that uses it. */
export function related(at, tag) {
  const me = find(at);
  if (!me) return [];
  const skill = tag && me.node.skills?.find(s => s.name === tag);
  if (skill)
    return inOrder(
      LEAVES.filter(l => skill.at.includes(l.node.label)).map(l => ({ ...l, score: 0 }))
    );
  if (tag)
    return inOrder(
      LEAVES.filter(l => l !== me && l.all.has(same(tag))).map(l => ({ ...l, score: 0 }))
    ).slice(0, 6);

  const found = LEAVES.filter(l => l.kind !== me.kind)
    .map(l => {
      const apart = APART.has([l.kind, me.kind].sort().join(' '));
      return { ...l, score: made(me, l) ? 10 + shared(me, l) : apart ? 0 : shared(me, l) };
    })
    .filter(l => l.score > 0)
    .sort((a, b) => b.score - a.score);
  const left = { ...MOST };
  return inOrder(found.filter(l => left[l.kind]-- > 0));
}

/* How many others use it: a tag nothing else has leads nowhere. */
export const others = (at, tag) => related(at, tag).length;

/* Where a technology was used, as counted on this site. */
export const uses = tag => {
  const n = kind => LEAVES.filter(l => l.kind === kind && l.all.has(same(tag))).length;
  return { jobs: n('EXPERIENCE'), projects: n('PROJECTS'), courses: n('EDUCATION') };
};

/* The leaves next to it that share something with it. */
export const kin = ([c, i]) => {
  const me = find([c, i]);
  return me
    ? LEAVES.filter(l => l !== me && l.at[0] === c && shared(me, l)).map(l => l.at[1])
    : [];
};
