/*
  The shape of the scroll experience, in one place.

  Scroll progress runs 0..3 across three sections and back round to the first.
  Everything visual is a pure function of that number, so the scroll driver stays
  a thin loop and the choreography can be tuned here without touching it. The
  camera's part is in world/Director.
*/

export const SECTIONS = 3;

export const clamp01 = t => (t < 0 ? 0 : t > 1 ? 1 : t);

/* Hermite ease, zero derivative at both ends. */
export const smoothstep = t => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/* Eased 0..1 ramp as `p` crosses from `a` to `b`. */
export const band = (p, a, b) => smoothstep((p - a) / (b - a));

/*
  Layer opacities. Deliberately reaching 0/1 with room to spare either side of
  each snap point, so a settled section is always exactly one opaque layer.
*/
export function opacities(p) {
  return {
    // out through the start of the loop, in again at the end of it
    hero: Math.max(1 - band(p, 0.05, 0.55), band(p, 2.4, 2.9)),
    // gone before the camera sets off for the monitor
    pc: band(p, 0.6, 0.95) * (1 - band(p, 1.05, 1.35)),
    // you fly on through the brain, and the hero gathers behind it
    brain: band(p, 1.44, 1.74) * (1 - band(p, 2.3, 2.65)),
  };
}

/* A layer that can't be seen is hidden altogether. */
const EPS = 0.001;
export const visibility = p => {
  const o = opacities(p);
  return {
    hero: o.hero > EPS,
    pc: o.pc > EPS,
    brain: o.brain > EPS,
  };
};

/*
  Which layer owns pointer events: only the one settled under the snap point.
  Mid-transition nothing is interactive, so a drifting cursor can't grab the
  orbit controls of a scene that is on its way out.
*/
export const activeSection = p =>
  Math.abs(p - Math.round(p)) < 0.3 ? Math.round(p) % SECTIONS : -1;
