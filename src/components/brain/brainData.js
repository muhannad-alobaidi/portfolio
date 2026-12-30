/*
  The knowledge graph behind the neural index. Top-level nodes orbit the
  core; clicking one dives into its sub-brain. Leaf nodes show a hover card
  (info/stat/tags) and may open a link on click (href). The words live in
  brainText.js; this adds the images:
    orbiters      logos that circle the core while a node's view is open
    particleIcon  glyph a contact node is drawn as
*/
import {
  reactjs,
  nextjs,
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
  linkedin,
  email,
  phone,
} from '../../assets';
import { BRAIN_GRAPH as TEXT } from './brainText.js';

const ORBITERS = {
  SKILLS: [
    reactjs,
    nextjs,
    vue,
    nuxt,
    javascript,
    typescript,
    redux,
    tailwind,
    html,
    css,
    flutter,
    dart,
    reactnative,
    nodejs,
    php,
    cs,
    dotnet,
    python,
    django,
    sql,
    mongodb,
    aws,
    docker,
    git,
    wordpress,
    figma,
    storybook,
    gsap,
  ],
};
const GLYPHS = { LINKEDIN: linkedin, EMAIL: email, PHONE: phone };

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
    ...(ORBITERS[node.label] && { orbiters: ORBITERS[node.label] }),
    ...(node.children && {
      children: node.children.map(leaf =>
        GLYPHS[leaf.label]
          ? { ...leaf, particleIcon: GLYPHS[leaf.label] }
          : leaf
      ),
    }),
  })),
};
