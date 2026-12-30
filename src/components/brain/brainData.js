/*
  The knowledge graph behind the neural index. Top-level nodes orbit the
  core; clicking one dives into its sub-brain. Leaf nodes show a hover card
  (info/stat/tags) and may open a link on click (href). The words live in
  brainText.js; this adds the images:
    logos         what circles a leaf while it is open, from its tags
    logoOf        the same by name, for the stars the skills are made of
    project       its entry in constants/projects: title, highlights, picture
    name          of the company, for a job
    group, short  the product it belongs to, and which part of that it is
*/
import {
  reactjs,
  next,
  javascript,
  typescript,
  redux,
  tailwind,
  html,
  css,
  nodejs,
  php,
  cs,
  dotnet,
  sql,
  aws,
  docker,
  git,
  wordpress,
  figma,
  storybook,
  vue,
  nuxt,
  flutter,
  dart,
  python,
  django,
  mongodb,
  reactnative,
  gsap,
  postgresql,
  redis,
  firebase,
  vite,
  sass,
  threejs,
  expo,
  hono,
  kubernetes,
  cloudflare,
  nginx,
  tensorflow,
  pytorch,
  unity,
  photoshop,
  jira,
  clickup,
  github,
} from '../../assets';
import { PROJECTS } from '../../constants/projects';
import { BRAIN_GRAPH as TEXT } from './brainText.js';

const LOGOS = {
  React: reactjs,
  'Next.js': next,
  Vue: vue,
  Nuxt: nuxt,
  JavaScript: javascript,
  TypeScript: typescript,
  Redux: redux,
  Tailwind: tailwind,
  HTML: html,
  CSS: css,
  Flutter: flutter,
  Dart: dart,
  'React Native': reactnative,
  'Node.js': nodejs,
  PHP: php,
  'C#': cs,
  '.NET': dotnet,
  'ASP.NET': dotnet,
  Python: python,
  Django: django,
  SQL: sql,
  MongoDB: mongodb,
  AWS: aws,
  Docker: docker,
  Git: git,
  WordPress: wordpress,
  'Headless CMS': wordpress,
  Figma: figma,
  Storybook: storybook,
  GSAP: gsap,
  Vite: vite,
  Sass: sass,
  SCSS: sass,
  'three.js': threejs,
  Expo: expo,
  Firebase: firebase,
  PostgreSQL: postgresql,
  Redis: redis,
  Hono: hono,
  Kubernetes: kubernetes,
  Cloudflare: cloudflare,
  nginx,
  TensorFlow: tensorflow,
  PyTorch: pytorch,
  Unity: unity,
  Photoshop: photoshop,
  Jira: jira,
  ClickUp: clickup,
  'GitHub Actions': github,
};
/* a project's node -> its id in constants/projects, its product, its part */
const PRODUCTS = {
  'TEMRINAK APP': ['temrinak-app', 'Temrinak', 'App'],
  'TEMRINAK WEB': ['temrinak-website', 'Temrinak', 'Website'],
  'TEMRINAK ADMIN': ['temrinak-admin', 'Temrinak', 'Admin'],
  'GOV E-SERVICES': ['rowad-al-helool', 'Government e-services'],
  'KASHFIA APP': ['kashfia-app', 'Kashfia', 'App'],
  'KASHFIA WEB': ['kashfia-website', 'Kashfia', 'Website'],
  'KASHFIA ADMIN': ['kashfia-dashboard', 'Kashfia', 'Dashboard'],
  'BAITY APP': ['baity-app', 'Baity', 'App'],
  'BAITY WEB': ['baity-website', 'Baity', 'Website'],
  'BAITY ADMIN': ['baity-dashboard', 'Baity', 'Dashboard'],
  'FINNAIR CARGO': ['finnair-cargo', 'Finnair', 'Cargo'],
  'FINNAIR.COM': ['finnair', 'Finnair', 'Website'],
  SALOMAA: ['salomaa', 'Salomaa'],
  LAGERBLAD: ['lagerblad', 'LagerBlad'],
  SOLARFOODS: ['solarfoods', 'Solar Foods'],
  'SEK RENEWAL': ['sek', 'SEK'],
  'THIS SITE': ['portfolio', 'This site'],
};
/* the companies, as they write themselves */
const COMPANIES = {
  'ROWAD AL HELOOL': 'Rowad Al Helool',
  KASHFIA: 'Kashfia',
  BAITY: 'Baity',
  'SEK · FRONTEND': 'SEK',
  'SEK · WEB': 'SEK',
  'SEK · TRAINEE': 'SEK',
};
const pictures = leaf => {
  const logos = [...new Set((leaf.tags || []).map(t => LOGOS[t]).filter(Boolean))];
  const [id, group, short] = PRODUCTS[leaf.label] || [];
  return {
    ...leaf,
    ...(logos.length && { logos }),
    ...(COMPANIES[leaf.label] && { name: COMPANIES[leaf.label] }),
    ...(id && { project: PROJECTS.find(p => p.id === id), group, short }),
  };
};

export const BRAIN_GRAPH = {
  ...TEXT,
  // the two sides of the brain itself, left and right
  halves: [
    {
      label: 'THE CREATIVE HALF',
      info: 'Draws, tattoos, watches films, plays games, and builds things in 3D. It decides how something should feel.',
      tags: ['Drawing', 'Tattoos', 'Figma', 'Blender', 'Unity'],
      beside: true,
    },
    {
      label: 'THE LOGICAL HALF',
      info: 'Wires it all up, from the app in your hand to the server behind it. It makes sure the thing works.',
      tags: ['React', 'Flutter', 'Vue', 'Node.js', '.NET', 'AWS'],
      beside: true,
    },
  ],
  children: TEXT.children.map(node => ({
    ...node,
    ...(node.children && { children: node.children.map(pictures) }),
    // its leaves are things to pick up
    ...(node.label === 'CONTACT' && { contact: true }),
    // its leaves lie on a flight of steps
    ...(node.label === 'EDUCATION' && { study: true }),
    // its leaves are drawn by one line, after his name
    ...(node.label === 'ABOUT' && { self: true }),
    // its leaves are constellations
    ...(node.label === 'SKILLS' && {
      stars: true,
      children: node.children.map(leaf => ({ ...leaf, logoOf: LOGOS })),
    }),
    // its leaves are pictures on a ring, not dots around a core
    ...(node.label === 'PROJECTS' && { ring: true }),
    // and these stand along a road through time
    ...(node.label === 'EXPERIENCE' && { path: true }),
  })),
};
