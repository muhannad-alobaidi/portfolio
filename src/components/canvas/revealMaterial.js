/*
  The hologram look of the workstation reveal, as a patch on the scene's own
  materials (see Materialize.jsx for the choreography).

  Every surface is in one of three states, split by two world-space heights that
  sweep floor -> ceiling one after the other:

    above uFront              not built yet: discarded
    between uReal and uFront  hologram: teal glass over a dimmed version of the
                              real shading, white-hot just under uFront and
                              cooling to teal further down
    below uReal               the real material, with a scan bar on the seam

  ── Why patch instead of swapping in a hologram material ────────────────────
  The scene is ~600 meshes. Twin meshes would double the draw calls, and
  swapping materials at the end would compile every real shader in one visible
  frame. onBeforeCompile costs no draw calls and no buffers, and the program is
  already the final one. Once uActive is 0 it is a skipped branch; un-patching
  would mean recompiling ~50 shaders in a live scene, so it stays.

  ── Why it can be see-through without sorting ───────────────────────────────
  Opaque materials draw with blending off, so the alpha written here lands in
  the canvas and the PAGE shows through, while depth still hides every interior
  surface. True blending would show all 600 nested meshes at once.

  Colours are display-space (this runs after tone mapping), matched to the
  reference recording.
*/
import * as THREE from 'three';

/*
  Module-level, not per-mount: drei caches the glTF, so a remount gets the same
  material instances back, already carrying the patched program. One shared
  uniform block means a replay is just a rewind.
*/
export const REVEAL = {
  uActive: { value: 1 },
  uFront: { value: -1e3 }, // build line
  uReal: { value: -1e3 }, // hologram -> real line
  uHeat: { value: 1 }, // white-hot trail under the build line
  uBar: { value: 0 }, // scan bar brightness
  uSpan: { value: 6 }, // model height; every distance below scales by it
  uTime: { value: 0 },
};

/*
  He has his own copy of everything that moves, because he can be turned back
  into a hologram on his own (Character.jsx). Clock and scale stay shared.
*/
export const REVEAL_MAN = {
  uActive: { value: 1 },
  uFront: { value: -1e3 },
  uReal: { value: -1e3 },
  uHeat: { value: 1 },
  uBar: { value: 0 },
  uSpan: REVEAL.uSpan,
  uTime: REVEAL.uTime,
};
export const setReveal = values => {
  for (const key in values) {
    REVEAL[key].value = values[key];
    REVEAL_MAN[key].value = values[key];
  }
};

/*
  Playback state, outside React so it can be scrubbed: set `speed` to 0 and `t`
  to any second to hold a frame while tuning the look.
*/
export const CLOCK = { t: 0, speed: 1, done: false };

const PARS = /* glsl */ `
uniform float uActive;
uniform float uFront;
uniform float uReal;
uniform float uHeat;
uniform float uBar;
uniform float uSpan;
uniform float uTime;
varying vec3  vRevealWorld;

float revealHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
`;

const VERTEX = /* glsl */ `
#include <project_vertex>
vRevealWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;

const fragment = facing => /* glsl */ `
if (uActive > 0.5) {
  float y = vRevealWorld.y;
  // ragged build line, so it crumbles into the sparks instead of slicing
  float ragged = revealHash(floor(vRevealWorld * 28.0)) * 0.022 * uSpan;
  float below = uFront - ragged - y;
  if (below < 0.0) discard;

  float seam = y - uReal; // > 0: still hologram
  float bar = exp(-abs(seam) / (0.006 * uSpan)) * 1.1
            + exp(-max(-seam, 0.0) / (0.045 * uSpan)) * step(seam, 0.0) * 0.5;

  if (seam > 0.0) {
    float rim = pow(clamp(1.0 - ${facing}, 0.0, 1.0), 1.8);
    float lit = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));

    // fine horizontal scanlines; fwidth fades them out before they can moire
    float ly = y * 190.0 / uSpan;
    float lines = mix(0.5 + 0.5 * sin(ly * 6.2832), 0.5,
                      smoothstep(0.25, 0.6, fwidth(ly)));
    // broad bands drifting upward
    float drift = 0.5 + 0.5 * sin((y / uSpan * 5.0 - uTime * 0.35) * 6.2832);

    float t = below / uSpan;
    // weighted by the rim so form still reads inside the glow
    float hot = exp(-t / 0.040) * uHeat * (0.42 + 0.58 * rim);
    float warm = exp(-t / 0.17) * uHeat * (0.6 + 0.4 * rim);

    vec3 col = vec3(0.030, 0.230, 0.200) * (0.55 + 0.9 * lit + 0.25 * drift)
             + gl_FragColor.rgb * 0.16
             + vec3(0.100, 0.640, 0.560) * rim * (0.75 + 0.5 * lines)
             + vec3(0.330, 0.350, 0.340) * pow(rim, 3.0)
             + vec3(0.020, 0.430, 0.360) * warm * (0.75 + 0.35 * lines)
             + vec3(0.620, 0.780, 0.750) * hot;
    col *= 0.90 + 0.10 * lines;
    col += vec3(0.660, 0.860, 0.850) * bar * uBar;

    float a = clamp(max(0.62 + 0.35 * rim + warm + bar * uBar, max(col.r, max(col.g, col.b))), 0.0, 1.0);
    gl_FragColor = vec4(col, a * gl_FragColor.a);
  } else {
    gl_FragColor.rgb += vec3(0.660, 0.860, 0.850) * bar * uBar;
  }
}
`;

/*
  Any material that enters the scene while the reveal can be running has to go
  through this, or it renders solid in mid-air (the monitor's video material is
  created late, for example).
*/
export function patchReveal(material) {
  if (!material || material.userData.__reveal) return;
  material.userData.__reveal = true;
  // his materials all come from the Wolf3D avatar
  const uniforms = material.name.startsWith('Wolf3D') ? REVEAL_MAN : REVEAL;

  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <project_vertex>', VERTEX);

    // unlit materials have no normal: give them a flat, slightly rimmed look
    const hasNormal = shader.fragmentShader.includes('normal_fragment_begin');
    const body = fragment(
      hasNormal
        ? 'abs(dot(normalize(normal), normalize(vViewPosition)))'
        : '0.55'
    );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>\n${body}`
      );
  };
  material.needsUpdate = true;
}

/* The additive layers. Alpha adds up along with the colour, so the canvas stays
   a valid premultiplied image over the page. */
export const ADDITIVE = {
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
};
