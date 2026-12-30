/*
  The GLSL of the twin brain. Colours leave here multiplied by their alpha, and
  whatever glows has some alpha too: a browser on a wide-gamut screen drops colour
  that comes without any (see LIT in world/page.js).
*/

const COMMON = /* glsl */ `
uniform float uTime, uBuild, uOpen;
uniform vec2 uWake;
// a half in its place: apart by a hair, wide open once you fly through
vec3 half_(vec3 p, float side) {
  p.x = side * (p.x + 0.028 + uOpen * 0.55);
  float a = side * uOpen * 0.7;
  float c = cos(a), s = sin(a);
  p.xz = vec2(c * p.x + s * p.z, -s * p.x + c * p.z);
  return p;
}
float wake(float side) { return side < 0.0 ? uWake.x : uWake.y; }
float breath(vec2 p) { return 0.012 * sin(uTime * 0.8 + p.y * 2.2 - p.x * 1.4); }
`;

/* the six paints, and round again */
const PAINT = /* glsl */ `
const vec3 PAINTS[6] = vec3[6](
  vec3(1.00, 0.34, 0.60), vec3(1.00, 0.52, 0.36), vec3(1.00, 0.78, 0.36),
  vec3(0.30, 0.86, 0.72), vec3(0.32, 0.62, 1.00), vec3(0.62, 0.42, 0.98)
);
vec3 paint(float t) {
  t = fract(t) * 6.0;
  int i = int(t);
  return mix(PAINTS[i], PAINTS[(i + 1) % 6], smoothstep(0.1, 0.9, fract(t)));
}
`;

export const SKIN_VERT = /* glsl */ `
${COMMON}
uniform float uSide;
attribute vec3 aPaint; // crest, along, across
varying vec3 vPaint, vNormal, vAt;
void main() {
  vec3 p = position;
  p.z += breath(p.xy);
  vPaint = aPaint;
  vAt = position;
  vec3 n = half_(normal, uSide) - half_(vec3(0.0), uSide);
  vNormal = normalize(mat3(modelViewMatrix) * n);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(half_(p, uSide), 1.0);
}
`;
export const SKIN_FRAG = /* glsl */ `
${COMMON}
${PAINT}
uniform float uSide, uAlpha;
varying vec3 vPaint, vNormal, vAt;
void main() {
  // it is laid down along the fold, behind the pieces
  float laid = smoothstep(0.0, 0.1, uBuild * 1.35 - 0.25 - vPaint.y);
  float shown = laid * uAlpha;
  if (shown < 0.004) discard;
  vec3 n = normalize(vNormal);
  float crest = vPaint.x;
  float light = max(0.0, dot(n, normalize(vec3(-0.45, 0.75, 0.6))));
  float edge = pow(1.0 - max(0.0, n.z), 2.4);
  if (uSide < 0.0) {
    float swirl = vPaint.z * 0.16 + 0.05 * sin(vPaint.y * 90.0 + vPaint.z * 3.0);
    vec3 c = paint(vPaint.y * 4.0 + 0.3 * vAt.y + swirl + uTime * 0.012);
    // strands in the paint
    c *= 0.9 + 0.16 * sin(vPaint.z * 13.0 + 2.0 * sin(vPaint.y * 70.0));
    float deep = smoothstep(0.0, 0.8, crest);
    c *= mix(0.12, 1.0, deep) * (0.4 + 0.85 * light);
    float shine = pow(max(0.0, dot(n, normalize(vec3(-0.3, 0.55, 0.9)))), 42.0);
    c += vec3(1.0, 0.95, 0.9) * shine * 0.5 * deep;
    c += paint(vAt.y * 0.4 + 0.75) * edge * 0.35;
    c *= 0.85 + 0.25 * uWake.x;
    gl_FragColor = vec4(c, 1.0) * shown;
  } else {
    vec3 c = vec3(0.008, 0.05, 0.085) * (0.5 + 0.5 * light);
    c += vec3(0.05, 0.42, 0.62) * (1.0 - smoothstep(0.0, 0.62, crest)) * 0.42;
    c += vec3(0.12, 0.72, 1.0) * edge * 0.75;
    c += vec3(0.6, 0.95, 1.0) * pow(max(0.0, dot(n, normalize(vec3(-0.3, 0.55, 0.9)))), 60.0) * 0.12;
    c *= 0.85 + 0.45 * uWake.y;
    gl_FragColor = vec4(c, 0.9) * shown;
  }
}
`;

export const WIRE_VERT = /* glsl */ `
${COMMON}
uniform float uSide;
attribute vec2 aWay; // across a strip, or 10 + x and y of a pad
attribute vec2 aRun; // how far along its trace, and the trace's own number
varying vec2 vWay, vRun;
void main() {
  vWay = aWay;
  vRun = aRun;
  vec3 p = position;
  p.z += breath(p.xy);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(half_(p, uSide), 1.0);
}
`;
export const WIRE_FRAG = /* glsl */ `
${COMMON}
uniform float uAlpha;
varying vec2 vWay, vRun;
void main() {
  float a = 1.0;
  if (vWay.x > 5.0) {
    float d = length(vec2(vWay.x - 10.0, vWay.y));
    a = smoothstep(1.0, 0.7, d) * (0.35 + 0.65 * smoothstep(0.35, 0.55, d));
  }
  // a signal now and then
  float at = fract(uTime * (0.07 + 0.05 * vRun.y) + vRun.y * 17.0) * 3.0 - 1.0;
  float lit = exp(-pow((vRun.x - at) * 5.0, 2.0));
  float shown = a * uAlpha * smoothstep(0.55, 1.0, uBuild);
  vec3 c = vec3(0.10, 0.62, 0.86) * (0.6 + 0.3 * uWake.y) + vec3(0.5, 1.0, 1.0) * lit * 0.8;
  gl_FragColor = vec4(c, 0.8) * shown;
}
`;

export const PIECE_VERT = /* glsl */ `
${COMMON}
${PAINT}
uniform sampler2D uLanes;
uniform float uFlow, uTick, uKick;
uniform vec3 uMouse;   // on the page; z: how tall half the brain is there
attribute vec4 aLane;  // where its lane starts, how long it is, its place, across
attribute vec4 aLook;  // sign, the sign it turns into, size, seed
attribute vec2 aKind;  // side, and 0 in a lane, 1 fixed, 2 fixed and turning, 3 crossing
varying vec2 vUv;
varying vec4 vCells;   // of both signs
varying float vMorph, vShown, vSide, vFlat;
varying vec3 vColor;

vec4 spot(float i, int row) {
  int n = int(i + 0.5);
  return texelFetch(uLanes, ivec2(n % 1024, (n / 1024) * 2 + row), 0);
}
vec2 cell(float i) { return vec2(mod(i, ACROSS), floor(i / ACROSS)); }

void main() {
  float side = aKind.x, kind = aKind.y;
  float seed = aLook.w;
  float awake = wake(side);
  float size = aLook.z;
  float shown = 1.0;
  float turn = (seed - 0.5) * 0.5 * step(side, 0.0);
  vec3 p, n;
  float order;
  vMorph = 0.0;

  if (kind < 2.5) {
    bool closed = side < 0.0;
    float f = aLane.z + (closed ? uFlow : uTick * (seed < 0.0 ? -1.0 : 1.0));
    float i = mod(f, aLane.y);
    float i0 = floor(i);
    float i1 = closed ? mod(i0 + 1.0, aLane.y) : min(i0 + 1.0, aLane.y - 1.0);
    if (kind > 0.5) i0 = i1 = i = 0.0;
    vec4 a = spot(aLane.x + i0, 0), b = spot(aLane.x + i1, 0);
    vec2 s = mix(spot(aLane.x + i0, 1).xy, spot(aLane.x + i1, 1).xy, fract(i));
    p = mix(a.xyz, b.xyz, fract(i));
    n = normalize(vec3(-s * 0.7, 1.0));
    order = i / aLane.y;
    if (kind < 0.5) {
      if (closed) {
        vec2 way = normalize(b.xy - a.xy + 1e-5);
        vec2 off = vec2(-way.y, way.x) * aLane.w * FOLD;
        p.xy += off;
        p.z += dot(s, off) + 0.058 * sqrt(1.0 - aLane.w * aLane.w);
        n = normalize(n + vec3(off / FOLD * 0.7, 0.0));
      } else {
        // in at one end of the trace and out at the other
        shown = smoothstep(-0.2, 0.8, i) * (1.0 - smoothstep(aLane.y - 1.5, aLane.y - 0.6, i));
        order = 0.3 + 0.7 * fract(seed * 7.31 + aLane.x * 0.37);
      }
      p += n * 0.016;
    } else {
      p.z += 0.075 + 0.012 * sin(uTime * 0.9 + seed * 20.0);
      if (kind > 1.5) turn = uTick * 0.39 * (seed > 0.6 ? 1.0 : -1.0);
      else turn = side < 0.0 ? 0.12 * sin(uTime * 0.5 + seed * 30.0) : 0.0;
      n = normalize(n * vec3(0.6, 0.6, 1.0));
      order = 0.75 + 0.2 * seed;
    }
    p.z += breath(p.xy);
    p = half_(p, side);
    n.x *= side;
  } else {
    // from somewhere in one half over the gap to somewhere in the other
    float t = fract(uTime * 0.085 + aLane.z);
    float k = smoothstep(0.0, 1.0, t);
    float x = side * (1.0 - 2.0 * k);
    p = vec3(x * 0.34, aLane.w + 0.12 * sin(k * 3.1416 + seed * 6.0), 0.4 + 0.24 * (1.0 - x * x));
    p.x += sign(x) * uOpen;
    n = vec3(0.0, 0.0, 1.0);
    shown = smoothstep(0.0, 0.14, t) * smoothstep(1.0, 0.86, t);
    vMorph = smoothstep(-0.12, 0.12, -side * x);
    order = 0.98;
    turn = (1.0 - abs(x)) * 0.4 * side;
  }

  /* ── it gathers: paint swirls in from the left, code marches in from the right ── */
  float t = clamp((uBuild * 1.35 - order) / 0.35, 0.0, 1.0);
  float gone = 1.0 - t * t * (3.0 - 2.0 * t);
  if (gone > 0.0) {
    float r1 = fract(seed * 91.7), r2 = fract(seed * 37.3);
    if (side < 0.0) {
      float a = gone * (1.6 + r1);
      vec3 far = vec3(-2.6 - 2.0 * r1, 1.6 * (r2 - 0.5), -2.5 + 2.0 * r1) * gone;
      far.yz += vec2(sin(a * 2.0 + r2 * 6.0), cos(a * 2.0 + r1 * 6.0)) * 0.7 * gone;
      p += far;
    } else {
      // first along the row, then up or down to its place
      float row = max(0.0, gone * 2.0 - 1.0), col = min(1.0, gone * 2.0);
      p += vec3(3.4 * row, (r2 - 0.5) * 1.2 * col, -1.6 * row);
    }
    shown *= smoothstep(1.0, 0.75, gone);
    n = normalize(mix(n, vec3(0.0, 0.0, 1.0), gone));
  }

  // a click shakes them loose for a moment
  p += (n + 0.5 * vec3(sin(seed * 70.0), cos(seed * 50.0), 0.0)) * uKick * (0.08 + 0.28 * fract(seed * 23.0));

  /* ── and grows toward a cursor that comes near ── */
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float lens = 0.0;
  if (uMouse.z > 0.0) {
    float d = length(mv.xy / -mv.z * PLANE - uMouse.xy) / uMouse.z;
    lens = exp(-d * d * 26.0) * (kind > 0.5 ? 0.35 : 1.0);
  }
  vec3 up = vec3(0.0, 1.0, 0.0);
  n = normalize(mix(n, vec3(0.0, 0.0, 1.0), 0.45 + 0.4 * lens));
  vec3 right = normalize(cross(up, n));
  up = cross(n, right);
  float c = cos(turn), s = sin(turn);
  vec2 q = mat2(c, s, -s, c) * position.xy;
  float grow = 1.0 + 1.25 * lens + 0.12 * awake;
  p += n * lens * 0.14 + (right * q.x + up * q.y) * size * 1.39 * grow * smoothstep(0.0, 0.5, shown);

  vUv = vec2(uv.x, 1.0 - uv.y);
  vCells = vec4(cell(aLook.x), cell(aLook.y));
  vShown = shown;
  vSide = side;
  vFlat = kind;
  float facing = smoothstep(0.1, 0.7, n.z);
  // a lighter shade of paint, never that of the fold it is on
  vec3 ink = mix(vec3(1.0, 0.96, 0.88), paint(seed * 0.5 + order * 4.0 + 0.3), kind > 0.5 ? 0.3 : 0.58) * (kind > 0.5 ? 1.0 : 1.12);
  vec3 code = mix(vec3(0.16, 0.74, 0.95), vec3(0.72, 1.0, 1.0), fract(seed * 13.0));
  if (kind > 0.5) code = vec3(0.55, 0.96, 1.0);
  if (kind > 2.5) {
    vColor = mix(side < 0.0 ? ink : code, side < 0.0 ? code : ink, vMorph) * 1.15;
    vSide = mix(side, -side, vMorph);
  } else vColor = (side < 0.0 ? ink : code * (0.62 + 0.38 * fract(seed * 5.7))) * mix(0.55, 1.0, facing);
  vColor *= side < 0.0 ? 0.86 + 0.06 * awake + 0.1 * lens : 0.88 + 0.2 * awake + 0.35 * lens;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;
export const PIECE_FRAG = /* glsl */ `
uniform sampler2D uSheet;
uniform float uAlpha;
varying vec2 vUv;
varying vec4 vCells;
varying float vMorph, vShown, vSide, vFlat;
varying vec3 vColor;
void main() {
  vec2 size = vec2(ACROSS, DOWN);
  vec2 a = texture2D(uSheet, (vCells.xy + vUv) / size).rg;
  vec2 b = texture2D(uSheet, (vCells.zw + vUv) / size).rg;
  vec2 s = mix(a, b, vMorph);
  float sign_ = smoothstep(0.3, 0.7, s.r);
  // a shadow on paint, a glow on glass
  float painted = smoothstep(0.3, -0.3, vSide);
  vec3 c = vColor * sign_ + vColor * s.g * 0.32 * (1.0 - painted) * (1.0 - sign_);
  float cover = max(sign_, s.g * mix(0.3, 0.62, painted));
  gl_FragColor = vec4(c, cover) * vShown * uAlpha;
}
`;
