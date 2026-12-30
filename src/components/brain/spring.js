/* A critically damped spring, solved exactly so that a long frame can't blow it
   up: starts from rest, never overshoots. `glide` is roughly how long it takes. */
export const rest = (v = 0) => ({ v, s: 0 });
export function spring(o, to, dt, glide = 0.7) {
  const w = 2 / glide;
  const gap = o.v - to;
  const pull = (o.s + w * gap) * dt;
  const decay = Math.exp(-w * dt);
  o.v = to + (gap + pull) * decay;
  o.s = (o.s - w * pull) * decay;
  return o.v;
}
