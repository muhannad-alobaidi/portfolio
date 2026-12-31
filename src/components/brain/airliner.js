/* The airliner that crosses from Helsinki to Baghdad, in lines: x, y, z of both ends
   of each, its nose toward -z. About 1.3 long and as wide. */
const SIDES = 6;
/* along the fuselage: where, how thick, how high its middle is */
const HULL = [
  [-0.66, 0.008, -0.018], [-0.61, 0.042, -0.008], [-0.52, 0.066, 0], [-0.2, 0.07, 0],
  [0.12, 0.07, 0], [0.4, 0.05, 0.016], [0.66, 0.01, 0.045],
];
const ringAt = (x, y, z, r, n = SIDES) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    return [x + Math.sin(a) * r, y + Math.cos(a) * r, z];
  });

export function airliner() {
  const out = [];
  const line = (...points) => points.slice(1).forEach((p, i) => out.push(...points[i], ...p));
  const tube = rings => {
    rings.forEach(ring => line(...ring, ring[0]));
    rings[0].forEach((_, i) => line(...rings.map(ring => ring[i])));
  };
  tube(HULL.map(([z, r, y]) => ringAt(0, y, z, r)));
  // the fin
  line([0, 0.07, 0.38], [0, 0.29, 0.6], [0, 0.29, 0.68], [0, 0.055, 0.62]);
  line([0, 0.17, 0.48], [0, 0.165, 0.65]);
  for (const s of [-1, 1]) {
    // a wing, swept back, with its tip turned up
    line([s * 0.06, -0.025, -0.17], [s * 0.62, 0.045, 0.15], [s * 0.655, 0.125, 0.22], [s * 0.65, 0.125, 0.26], [s * 0.62, 0.045, 0.22]);
    line([s * 0.62, 0.045, 0.15], [s * 0.62, 0.045, 0.22], [s * 0.25, 0, 0.13], [s * 0.06, -0.025, 0.14]);
    line([s * 0.25, 0, -0.06], [s * 0.25, 0, 0.13]);
    line([s * 0.44, 0.022, 0.047], [s * 0.44, 0.022, 0.175]);
    line([s * 0.06, -0.025, 0.04], [s * 0.62, 0.045, 0.2]);
    // the engine under it
    tube([[-0.17, 0.032], [-0.1, 0.038], [0, 0.026]].map(([z, r]) => ringAt(s * 0.23, -0.055, z, r)));
    line([s * 0.23, -0.018, -0.08], [s * 0.23, -0.002, -0.05]);
    // the tailplane
    line([s * 0.035, 0.03, 0.46], [s * 0.25, 0.055, 0.61], [s * 0.25, 0.055, 0.66], [s * 0.015, 0.04, 0.61]);
    // windows
    for (let z = -0.46; z < 0.34; z += 0.05) line([s * 0.066, 0.022, z], [s * 0.066, 0.022, z + 0.018]);
  }
  return out;
}
