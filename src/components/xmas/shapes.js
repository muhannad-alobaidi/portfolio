/*
  Small helpers for things made of a few simple bodies in different colours: one
  geometry with the colours in its corners, so each is a single draw.
*/
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const Q = Math.PI / 2;

/* `parts`: [geometry, colour]. They are used up. */
export function fuse(...parts) {
  const flat = parts.map(([g, colour]) => {
    const out = g.index ? g.toNonIndexed() : g;
    if (out !== g) g.dispose();
    const c = new THREE.Color(colour);
    const n = out.attributes.position.count;
    const colours = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colours, i * 3);
    out.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    return out;
  });
  const all = mergeGeometries(flat);
  flat.forEach(g => g.dispose());
  return all;
}

export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const ball = (r, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(r, 20, 14).translate(x, y, z);
export const rod = (r, h, sides = 18) => new THREE.CylinderGeometry(r, r, h, sides);

export function star(r, depth) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Q;
    const k = i % 2 ? r * 0.46 : r;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k);
  }
  s.closePath();
  return new THREE.ExtrudeGeometry(s, {
    depth, bevelEnabled: true, bevelSize: r * 0.09, bevelThickness: depth * 0.9, bevelSegments: 2,
  }).translate(0, 0, -depth / 2);
}

/* the same numbers every time, so the tree is the same tree */
export function dice(seed) {
  let n = seed;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
}

/* 0..1 with a little too much on the way, for things that pop up */
export const spring = t => (t >= 1 ? 1 : t <= 0 ? 0 : 1 - Math.exp(-6 * t) * Math.cos(9 * t));

/* Something that can lose its weight: it turns about its own middle. Between those
   times the wrapping does nothing, and whatever moves it may go on as before. */
export function weightless(o, at, seed) {
  const pivot = new THREE.Group();
  const inner = new THREE.Group();
  const middle = at.clone();
  middle.y += 0.25;
  pivot.position.copy(middle);
  inner.position.copy(middle).negate();
  inner.add(o);
  pivot.add(inner);
  return {
    pivot,
    step(k, t) {
      pivot.position.copy(middle).y += k * (0.75 + 0.55 * Math.sin(seed * 5) ** 2 + 0.1 * Math.sin(t * 0.9 + seed));
      pivot.rotation.set(k * Math.sin(t * 0.45 + seed) * 0.9, k * Math.sin(t * 0.3 + seed * 2) * 1.2, k * Math.sin(t * 0.38 + seed * 3) * 0.8);
    },
  };
}
