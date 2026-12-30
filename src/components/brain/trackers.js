/*
  The brain engine draws its labels and nodes on a flat canvas; what is made of
  light sits behind that in the World's scene. The engine writes here, every
  frame, where that light belongs. CSS pixels.
*/
export const coreTracker = {
  current: {
    x: 0,
    y: 0,
    scale: 1, // how close it is...
    fit: 1, // ...times what a small window leaves of it
    alpha: 0,
    activity: 0,
    hover: -1, // the node under the cursor
    side: 0, // the half under it: -1 left, 1 right
    mx: -1e4, // the cursor itself
    my: -1e4,
    kick: false, // it was clicked
    lit: new Set(),
  },
};
/* the ring of projects (ring.js), once there has been one */
export const ringTracker = { current: null };
/* the constellations of the skills (stars.js), and the tree they hang in */
export const starsTracker = { current: null };
/* the line that draws who he is (self.js) */
export const selfTracker = { current: null };
/* the things to reach him by (contact.js) */
export const contactTracker = { current: null };
/* the steps of what he studied (study.js) */
export const studyTracker = { current: null };
/* and the road of the jobs (path.js) */
export const pathTracker = { current: null };
