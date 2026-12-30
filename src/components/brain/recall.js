/*
  Finds what the brain knows about a question without any AI: it lights the
  nodes up while the answer is still on its way, and it is the whole answer
  when the AI can't be reached.
*/
import { BRAIN_GRAPH } from './brainText.js';

/* words people use -> words the graph uses */
const ALIASES = {
  now: ['present'],
  currently: ['present'],
  current: ['present'],
  today: ['present'],
  ai: ['llms', 'llm', 'ml', 'tensorflow'],
  agents: ['llms', 'mcp'],
  phone: ['mobile'],
  ios: ['mobile', 'flutter'],
  android: ['mobile', 'flutter'],
  app: ['mobile'],
  apps: ['mobile'],
  gym: ['temrinak'],
  workout: ['gym'],
  gaming: ['games'],
  movies: ['films'],
  movie: ['films'],
  film: ['films'],
  draw: ['drawing'],
  tattoo: ['tattoos'],
  fitness: ['temrinak'],
  health: ['kashfia', 'telemedicine'],
  medical: ['kashfia', 'telemedicine'],
  doctor: ['kashfia'],
  doctors: ['kashfia'],
  government: ['gov', 'rowad'],
  airline: ['finnair'],
  'real-estate': ['baity'],
  degree: ['bachelor'],
  study: ['education'],
  studied: ['education'],
  university: ['education', 'bachelor'],
  school: ['education'],
  job: ['experience'],
  jobs: ['experience'],
  work: ['experience'],
  worked: ['experience'],
  career: ['experience'],
  company: ['experience'],
  hire: ['contact'],
  hiring: ['contact'],
  reach: ['contact'],
  available: ['contact'],
  mail: ['email'],
  built: ['projects'],
  portfolio: ['projects', 'site'],
  stack: ['skills'],
  tech: ['skills'],
  technologies: ['skills'],
  hobby: ['about'],
  hobbies: ['about'],
  who: ['about'],
  yourself: ['about'],
  live: ['about'],
  language: ['about'],
  languages: ['about'],
  security: ['pentesting'],
  hacking: ['pentesting'],
  games: ['unity'],
  '3d': ['blender', 'unity', 'fiber'],
  server: ['backend'],
  cloud: ['aws'],
  team: ['leadership', 'led'],
  lead: ['leadership', 'led'],
  test: ['testing'],
  tests: ['testing'],
  accessible: ['accessibility'],
  a11y: ['accessibility'],
  scale: ['scaling'],
  payments: ['transactions'],
  bookings: ['booking'],
  database: ['decisions'],
};
const SKIP = new Set(
  'a an and any are as at be been can could did do does for from had has have he his how i in is it its me my of on or some tell that the them they this to use used using was what when where which will with with working would you your about know muhannad ever much many there most best'.split(
    ' '
  )
);

const words = text =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}+#.-]+/u)
    .map(w => w.replace(/^[.-]+|[.-]+$/g, ''))
    .filter(Boolean);

const ENTRIES = BRAIN_GRAPH.children.flatMap(category =>
  [{ path: [category.label], node: category }].concat(
    (category.children || []).map(leaf => ({
      path: [category.label, leaf.label],
      node: leaf,
    }))
  )
).map(e => ({
  ...e,
  name: new Set(words(`${e.node.label} ${e.node.sub}`)),
  tags: new Set(words([...(e.node.tags || []), ...(e.node.skills || []).map(s => s.name)].join(' '))),
  info: new Set(words(`${e.node.info} ${e.node.stat || ''}`)),
}));

export function recall(question, limit = 4) {
  const asked = words(question).filter(w => !SKIP.has(w));
  // "about" is a stop word, but not when it is all there is
  if (!asked.length && /\b(who|you|him|he)\b/i.test(question)) asked.push('who');
  const terms = [
    ...new Set(asked.flatMap(w => [w, ...(ALIASES[w] || [])])),
  ];
  return ENTRIES.map(e => {
    let score = 0;
    for (const w of terms) {
      if (e.name.has(w)) score += 5;
      if (e.tags.has(w)) score += 3;
      if (e.info.has(w)) score += 1.5;
    }
    return { ...e, score };
  })
    .filter(e => e.score >= 1.5)
    .sort((a, b) => b.score - a.score)
    .filter((e, _, all) => e.score >= all[0].score * 0.5)
    .slice(0, limit);
}

/* Only paths that exist, so a made-up name can't light anything. */
export const knownPaths = names =>
  ENTRIES.filter(e => names.includes(e.path.join(' / '))).map(e => e.path);

export function answerFromMemory(found) {
  if (!found.length)
    return 'I have nothing on that in here. Try asking about my work, my projects, a technology, or how to reach me.';
  return found
    .slice(0, 3)
    .map(({ node }) => `${node.label} (${node.sub}): ${node.info}`)
    .join('\n\n');
}
