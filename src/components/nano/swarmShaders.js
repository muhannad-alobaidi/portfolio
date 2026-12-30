/*
  The swarm's GLSL. Positions live in front of the camera ("page space", see
  world/page.js); every shape brings a matrix that takes it there, so a target
  can be a spot on the page or a point in the room.

  State per bot: position and how far along it is (uPos), velocity and size
  (uVel). They all set off the moment the destination changes and each keeps its
  own pace, so the light ones stay with the scene and the heavy ones trail.
*/
import { NOISE_GLSL } from './noise';
import { LIT, PLANE } from '../world/page';

const EYE = PLANE.toFixed(4); // the camera's own z

export const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);
}
`;

const TARGET = /* glsl */ `
uniform sampler2D uFrom, uTo;
uniform mat4 uFromM, uToM;
uniform float uTime;
uniform float uDt;         // in 60ths of a second, times the swarm's speed
uniform float uSize;
uniform float uSnap;       // 1: be there already
uniform float uBegin;      // >= 0: everyone starts over from here
uniform float uPace;       // seconds the quickest take
uniform vec3 uDrag;        // the scroll pulling the page out from under them
uniform vec4 uRogue;       // box of the letter that is misbehaving
uniform vec4 uRogueMove;   // x, y, z, turn
uniform float uSpread;     // how far out they go between shapes
uniform float uSwell;
varying vec2 vUv;

float number() { return floor(vUv.x * uSize) + floor(vUv.y * uSize) * uSize; }
vec3 land(mat4 m, vec3 p) { return (m * vec4(p, 1.0)).xyz; }
vec3 rogue(vec3 p) {
  if (p.x < uRogue.x || p.x > uRogue.y || p.y < uRogue.z || p.y > uRogue.w) return p;
  vec2 c = vec2(uRogue.x + uRogue.y, uRogue.z + uRogue.w) * 0.5;
  float s = sin(uRogueMove.w), k = cos(uRogueMove.w);
  vec2 d = p.xy - c;
  return vec3(c + vec2(d.x * k - d.y * s, d.x * s + d.y * k) + uRogueMove.xy, p.z + uRogueMove.z);
}
// PACE: NanoSwarm keeps the same books for a few of them
float advance(float x, float order) {
  if (uBegin >= 0.0) x = uBegin;
  float rate = clamp((1.03 - x) * 4.0, 0.0, 1.0) / (uPace * (1.0 + 1.1 * order));
  return min(1.0, x + rate * uDt / 60.0);
}
// moving from the first moment, and soft at the end
float ease(float x) { return mix(x, x * x * (3.0 - 2.0 * x), 0.6); }
// Where the current runs at q. No component depends on its own axis, so it
// neither gathers nor thins the swarm, and it has no seams to tear it along.
vec3 current(vec3 q) {
  return vec3(
    sin(q.y * 1.7 + q.z) + 0.5 * sin(q.z * 2.3 - q.y * 0.9),
    sin(q.z * 1.6 + q.x) + 0.5 * sin(q.x * 2.1 - q.z * 1.1),
    sin(q.x * 1.5 + q.y) + 0.5 * sin(q.y * 2.6 - q.x * 0.8)
  );
}
// The way from one shape to the next leads through the distance: the swarm
// sinks away from the camera and surfaces again where it is going. Neighbours
// share a current, so it travels as folding ribbons instead of a cloud.
vec3 trip(vec4 a, vec4 b, float x) {
  float order = fract(a.w);
  float own = fract(number() * 0.61803);
  float k = ease(x);
  vec3 goal = mix(land(uFromM, rogue(a.xyz)), land(uToM, b.xyz), k);
  float deep = sin(k * 3.14159) * uSpread;
  if (deep > 0.001) {
    float lane = mix(0.5 + 0.5 * sin(order * 11.0 + uTime * 0.25), own, 0.3);
    goal += current(vec3(goal.xy * 0.24, order * 2.2 + uTime * 0.12)) * deep * vec3(1.5, 1.2, 0.8);
    // a few pass close by, the rest go far
    goal.z += deep * (own < 0.05 ? 0.6 + own * 15.0 : -1.5 - 6.7 * lane);
    // far off there is more room to spread out
    goal.xy *= 1.0 + deep * 0.7 * lane;
  }
  // what the camera has flown past waits just before the lens
  float over = goal.z - 0.9;
  if (over > 0.0) goal.z = 0.9 + 1.3 * (1.0 - exp(-over / 1.3));
  // at rest the shape breathes, a slow swell running through it
  goal.z += uSwell * sin(goal.x * 0.7 + goal.y * 0.4 + uTime * 0.5) * 0.09;
  return goal + uDrag * (0.3 + 0.7 * mix(order, own, 0.4));
}
`;

export const VEL_FRAG = /* glsl */ `
uniform sampler2D uPos, uVel;
uniform float uBots;       // texels before this are bots
uniform float uFromSize, uToSize;
uniform vec3 uMouse;       // z: 1 while there is one
uniform vec4 uBlast;       // x, y, strength
${NOISE_GLSL}
${TARGET}
void main() {
  vec4 at = texture2D(uPos, vUv);
  vec4 was = texture2D(uVel, vUv);
  vec4 a = texture2D(uFrom, vUv);
  vec4 b = texture2D(uTo, vUv);
  vec3 pos = at.xyz;
  vec3 vel = was.xyz;
  float own = fract(number() * 0.61803);
  float x = advance(at.w, fract(a.w));
  float size = mix(uFromSize, uToSize, ease(x));
  if (uSnap > 0.5) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, size);
    return;
  }

  // springs with weight: critically damped, so nothing overshoots or shivers,
  // and each a little quicker or slower than the next
  vec3 force = (trip(a, b, x) - pos) * 0.0046 * (0.8 + 0.4 * own);
  if (number() >= uBots) force += curlNoise(pos * 0.5 + uTime * 0.06) * 0.00016;

  if (uMouse.z > 0.5) {
    vec2 d = pos.xy - uMouse.xy;
    float t = max(0.0, 1.0 - length(d) / 0.85);
    force += vec3(normalize(d + 0.0001), (own - 0.7) * 2.0) * t * t * 0.012;
  }
  if (uBlast.z > 0.0) {
    vec2 d = pos.xy - uBlast.xy;
    float t = uBlast.z / (0.35 + dot(d, d));
    vel += vec3(normalize(d + 0.0001) * (0.4 + own), 0.5 - own * 2.6) * min(t, 0.16);
  }

  vel = (vel + force * uDt) * pow(0.873, uDt);
  gl_FragColor = vec4(vel, mix(size, was.w, pow(0.93, uDt)));
}
`;

export const POS_FRAG = /* glsl */ `
uniform sampler2D uPos, uVel;
uniform float uLock;       // closes the last gap on a target that keeps moving
${TARGET}
void main() {
  vec4 at = texture2D(uPos, vUv);
  vec4 a = texture2D(uFrom, vUv);
  vec3 pos = at.xyz + texture2D(uVel, vUv).xyz * uDt;
  float x = advance(at.w, fract(a.w));
  float hold = max(uSnap, (1.0 - pow(1.0 - uLock, uDt)) * smoothstep(0.96, 1.0, x));
  if (hold > 0.0) pos = mix(pos, trip(a, texture2D(uTo, vUv), x), hold);
  gl_FragColor = vec4(pos, x);
}
`;

/* Where everyone is right now, written down as a shape to leave from. */
export const HERE_FRAG = /* glsl */ `
uniform sampler2D uPos;
uniform float uHalfW;
${TARGET}
void main() {
  vec4 at = texture2D(uPos, vUv);
  float w = at.w < 0.5 ? texture2D(uFrom, vUv).w : texture2D(uTo, vUv).w;
  float along = clamp(at.x / uHalfW * 0.5 + 0.5, 0.0, 1.0);
  float order = 0.7 * along + 0.3 * fract(number() * 0.75487);
  gl_FragColor = vec4(at.xyz, floor(w) + 0.01 + 0.98 * order);
}
`;

/* What both the bots and the dust need to know about themselves. */
const STATE = /* glsl */ `
uniform sampler2D uPos, uVel, uFrom, uTo;
uniform float uTime, uShow, uKeep, uBots, uCrowd;
uniform vec2 uRest;        // how far off the two shapes are
attribute vec2 aRef;
attribute float aId;
varying vec3 vTint;
varying float vSpeed;
vec3 tint(float w) {
  float t = floor(w);
  if (t < 0.5) return vec3(0.29, 0.91, 1.0);
  if (t < 1.5) return vec3(0.80, 0.91, 0.96);
  if (t < 2.5) return vec3(0.05, 0.13, 0.19);
  if (t < 3.5) return vec3(0.62, 1.0, 1.0);
  if (t < 4.5) return vec3(1.0, 0.70, 0.28);
  return vec3(0.33, 0.46, 0.56);
}
// they lose their light the further they stray behind the shape
float far(float z, float x) { return exp(min(z - mix(uRest.x, uRest.y, x), 0.0) * 0.13); }
// and shrink away before they would hit the lens
float clear(float z) { return smoothstep(0.35, 1.5, ${EYE} - z); }
// how much of this one there is: they pop in and out one by one
float presence(float order, float own) {
  float called = aId < uBots ? clamp((uCrowd - aId / uBots) * 40.0 + step(1.0, uCrowd), 0.0, 1.0) : 1.0;
  return clamp(uShow * 1.6 - order * 0.6, 0.0, 1.0) * step(own, uKeep) * called;
}
`;

export const BOT_VERT = /* glsl */ `
${STATE}
uniform vec3 uMouse;
attribute float aPart;     // 0 body, 1 visor, 2 light
varying vec3 vNormal;
varying float vPart;
varying float vBlink;
varying float vFar;
void main() {
  vec4 state = texture2D(uPos, aRef);
  vec4 move = texture2D(uVel, aRef);
  vec4 a = texture2D(uFrom, aRef);
  vec4 b = texture2D(uTo, aRef);
  vec3 at = state.xyz;
  vec3 vel = move.xyz;
  float seed = fract(aId * 0.61803);
  vSpeed = length(vel);
  float fly = smoothstep(0.006, 0.04, vSpeed);

  // at rest they face you, glance about, and turn to a cursor that comes near
  vec3 gaze = vec3(sin(uTime * 0.9 + seed * 60.0), sin(uTime * 0.7 + seed * 90.0), 0.0) * 0.16;
  if (uMouse.z > 0.5) {
    vec2 d = uMouse.xy - at.xy;
    gaze.xy += d * 1.1 / (0.6 + dot(d, d));
  }
  vec3 fwd = normalize(mix(vec3(gaze.xy, 1.0), vel / max(vSpeed, 1e-4) + vec3(0.0, 0.0, 0.35), fly));
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), fwd) + vec3(1e-4, 0.0, 0.0));
  vec3 up = cross(fwd, side);

  float size = move.w * presence(fract(a.w), seed) * clear(at.z);
  vec3 p = position * size;
  vNormal = side * normal.x + up * normal.y + fwd * normal.z;
  vPart = aPart;
  vBlink = step(0.04, fract(uTime * 0.23 + seed * 5.0));
  vTint = mix(tint(a.w), tint(b.w), smoothstep(0.35, 0.65, state.w));
  vFar = far(at.z, state.w);
  vec3 page = at + side * p.x + up * p.y + fwd * p.z;
  gl_Position = projectionMatrix * vec4(page.xy, page.z - ${EYE}, 1.0);
}
`;

export const BOT_FRAG = /* glsl */ `
varying vec3 vNormal, vTint;
varying float vPart, vBlink, vSpeed, vFar;
void main() {
  vec3 n = normalize(vNormal);
  float light = 0.66 + 0.7 * max(0.0, dot(n, normalize(vec3(-0.35, 0.75, 0.6))));
  float rim = pow(1.0 - abs(n.z), 2.0);
  vec3 col = vTint * light + vTint * rim * 0.35;
  if (vPart > 0.5) col = vTint * 0.22;
  if (vPart > 1.5) col = mix(vTint, vec3(1.0), 0.75) * vBlink;
  col += vec3(0.2, 0.36, 0.4) * smoothstep(0.02, 0.12, vSpeed);
  gl_FragColor = vec4(col * vFar, 1.0);
}
`;

export const DUST_VERT = /* glsl */ `
${STATE}
uniform float uScale;      // px per unit at distance 1
varying float vPower;
void main() {
  vec4 state = texture2D(uPos, aRef);
  vec4 move = texture2D(uVel, aRef);
  vec4 a = texture2D(uFrom, aRef);
  vec4 b = texture2D(uTo, aRef);
  vec3 at = state.xyz;
  vSpeed = length(move.xyz);
  float seed = fract(aId * 0.61803);
  float here = presence(fract(a.w), seed) * clear(at.z);
  vTint = mix(tint(a.w), tint(b.w), smoothstep(0.35, 0.65, state.w));
  float size = move.w;

  vec4 mv = vec4(at.xy, at.z - ${EYE}, 1.0);
  gl_Position = projectionMatrix * mv;
  // bots cast a halo, dust is a fleck
  float bot = step(aId, uBots - 0.5);
  float d = mix(size * 0.55 + min(vSpeed * 0.10, 0.03), size * 4.2, bot);
  vPower = here * mix(0.30 + 0.5 * fract(seed * 91.0), 0.15, bot) * far(at.z, state.w);
  gl_PointSize = d * here * uScale / -mv.z;
  if (gl_PointSize < 0.35 || mv.z > -0.1) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export const DUST_FRAG = /* glsl */ `
${LIT}
varying vec3 vTint;
varying float vPower, vSpeed;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = (1.0 - d) * (1.0 - d) * vPower;
  vec3 col = mix(vTint, vec3(1.0), clamp(vSpeed * 6.0 - 0.2, 0.0, 0.5));
  gl_FragColor = lit(col * a);
}
`;
