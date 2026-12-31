/*
  The robot's own present: a snow globe with this room in it, as it is right now,
  with the robot in it, that holds a globe with this room in it. The picture in
  the glass is the last frame the page has drawn, so it goes on inwards by itself.

  And if somebody small lives in there, who is holding this one? `giant` is the
  robot once more, as large as the sky behind the desk, looking in.
*/
import * as THREE from 'three';
import { PLANE, HALF, paint } from '../world/page';
import { confetti, createParcel } from './gifts';
import { Q, fuse, rod, spring, weightless } from './shapes';

const { damp, smoothstep } = THREE.MathUtils;

export const OWN = new THREE.Vector3(-3.98, 0.06, -1.95);
const W = 0.62;
const TALL = 0.52;
const R = 0.28;
const UP = 0.37; // the middle of the glass
const FAR = 18; // from you to the giant

function createGlobe() {
  const o = new THREE.Group();
  const stand = new THREE.Mesh(
    fuse(
      [new THREE.CylinderGeometry(0.19, 0.245, 0.12, 32).translate(0, 0.06, 0), '#3b2214'],
      [new THREE.TorusGeometry(0.236, 0.016, 8, 40).rotateX(Q).translate(0, 0.018, 0), '#e6b144'],
      [rod(0.195, 0.022, 32).translate(0, 0.127, 0), '#e6b144']
    ),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.25 })
  );
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(R, 48, 32).translate(0, UP, 0),
    new THREE.ShaderMaterial({
      uniforms: { uRoom: { value: null }, uTime: { value: 0 }, uStorm: { value: 0 }, uTilt: { value: 0 } },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vEye;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalMatrix * normal;
          vEye = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uRoom;
        uniform float uTime, uStorm, uTilt;
        varying vec3 vN;
        varying vec3 vEye;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.55); }
        float flakes(vec2 p, float size) {
          vec2 i = floor(p * size);
          vec2 at = vec2(hash(i), hash(i + 7.0)) * 0.6 + 0.2;
          return smoothstep(0.16, 0.04, length(fract(p * size) - at)) * step(0.86 - 0.45 * uStorm, hash(i + 3.0));
        }
        void main() {
          vec3 eye = normalize(vEye);
          vec3 n = normalize(vN);
          // as seen from straight ahead, wherever it is on the screen
          vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), eye));
          vec2 p = vec2(dot(n, right), dot(n, cross(eye, right)));
          float r = length(p);
          vec2 q = mat2(cos(uTilt), sin(uTilt), -sin(uTilt), cos(uTilt)) * p;
          vec4 room = texture2D(uRoom, 0.5 + q * (0.4 + 0.09 * r * r));
          vec3 c = room.rgb + vec3(0.012, 0.05, 0.075) * (1.0 - room.a);
          c *= 1.12 - 0.45 * r * r;
          vec2 fall = vec2(sin(uTime * 0.6) * 0.1 + uTime * uStorm * 0.3, uTime * (0.09 + 0.2 * uStorm));
          c += (flakes(q + fall, 9.0) + 0.7 * flakes(q * 1.3 + fall * 0.7 + 4.0, 13.0)) * 0.7 * smoothstep(1.0, 0.8, r);
          // the glass itself: its edge, and a window it reflects
          c += vec3(0.4, 0.78, 0.95) * pow(r, 7.0) * 0.75;
          vec2 w = (p - vec2(-0.42, 0.48)) * mat2(0.8, 0.6, -0.6, 0.8);
          c += vec3(0.9, 0.97, 1.0) * 0.5 * smoothstep(0.2, 0.05, length(w * vec2(1.0, 2.1)));
          c += vec3(0.6, 0.85, 1.0) * 0.16 * smoothstep(0.06, 0.0, abs(length(p - vec2(-0.06, 0.05)) - 0.84)) * smoothstep(0.1, -0.7, p.y);
          gl_FragColor = vec4(c, 1.0);
        }`,
    })
  );
  o.add(stand, glass);
  o.visible = false;
  return { o, stand, glass, u: glass.material.uniforms };
}

/* the robot as it stands there, but not the robot */
function createGiant(bot) {
  const o = new THREE.Group();
  const twin = bot.root.clone(true);
  o.add(twin);
  const [real, copy] = [bot.root, twin].map(root => {
    const all = [];
    root.traverse(n => all.push(n));
    return all;
  });
  const head = copy[real.indexOf(bot.parts.head)];
  o.visible = false;
  return {
    o,
    head,
    /* whatever it does, the big one does */
    mirror() {
      real.forEach((n, i) => {
        copy[i].position.copy(n.position);
        copy[i].quaternion.copy(n.quaternion);
        copy[i].scale.copy(n.scale);
        copy[i].visible = n.visible;
      });
    },
  };
}

export function createOwn(calm) {
  const group = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12, side: THREE.DoubleSide });
  const parcel = createParcel(paper, { w: W, tall: TALL, red: '#0f7f92', gold: '#eef8fb', name: 'Robot' });
  parcel.group.position.copy(OWN);
  parcel.group.rotation.y = -0.12;
  const globe = createGlobe();
  const bits = confetti();
  bits.position.copy(OWN).y += TALL;
  const light = [weightless(parcel.group, OWN, 6), weightless(globe.o, OWN, 7)];
  group.add(...light.map(l => l.pivot), bits);

  let picture = null;
  let giant = null;
  let looming = false;
  let risen = 0;
  let wonder = 0;
  let wondering = false;
  let storm = 0;
  let age = 0;
  let opened = false;
  let held = false;
  let since = 0;
  let shake = 0;
  let frame = 0;
  const ahead = new THREE.Vector3();
  const face = new THREE.Vector3();
  const corner = new THREE.Vector2();
  const rest = () => {
    globe.o.position.copy(OWN);
    globe.o.quaternion.identity();
    globe.o.scale.setScalar(1);
  };
  return {
    group,
    light,
    globe: globe.o,
    face, // of the giant, in the room
    get opened() {
      return opened;
    },
    get ready() {
      return age > 3.2;
    },
    shake: k => (shake = k),
    storm: k => (storm = k),
    open() {
      opened = true;
      since = 0;
      shake = 0;
      bits.material.uniforms.uAge.value = 0;
      globe.o.visible = true;
    },
    take: () => (held = true),
    /* back where its box was, whatever it was in the middle of */
    putDown() {
      held = looming = wondering = false;
      storm = shake = 0;
      if (opened) rest();
    },
    loom(bot) {
      if (!giant) group.add((giant = createGiant(bot)).o);
      looming = true;
    },
    /* it looks up as well: who is holding that one? */
    wonder: () => (wondering = true),
    hush: () => (looming = wondering = false),
    step(dt, t, camera, up) {
      if (up) age += dt;
      since += dt;
      const k = calm ? +up : spring((age - 2.7) / 0.9);
      const gone = opened ? smoothstep(since, 5, 5.7) : 0;
      parcel.group.visible = k > 0 && gone < 1;
      parcel.group.scale.setScalar(Math.max(1e-3, k * (1 - gone)));
      parcel.group.rotation.z = Math.sin(since * 31) * 0.06 * shake * +!opened;
      parcel.lift(opened ? since : 0);
      const { uAge } = bits.material.uniforms;
      uAge.value = Math.min(9, uAge.value + dt);
      bits.visible = uAge.value < 4.8;
      if (opened && !held && since < 5.7) {
        // up out of the box
        const r = smoothstep(since, 0.15, 1.5);
        globe.o.position.copy(OWN).y += 0.05 + 0.85 * r;
        globe.o.scale.setScalar(0.5 + 0.5 * r);
      }
      globe.u.uTime.value = calm ? 0 : t;
      globe.u.uStorm.value = damp(globe.u.uStorm.value, storm, 2, dt);
      globe.u.uTilt.value = held ? Math.sin(t * 11) * 0.35 * shake : 0;

      risen = damp(risen, looming ? 1 : 0, looming ? 1.5 : 2.6, dt);
      if (!giant) return;
      giant.o.visible = risen > 0.02 && paint.room > 0.5;
      if (!giant.o.visible) return;
      giant.mirror();
      wonder = damp(wonder, +wondering, 2.4, dt);
      // it has eyes only for what is in its hands
      giant.head.rotation.set(0.12 - 0.62 * wonder, Math.sin(t * 0.5) * 0.1, 0.05 + Math.sin(t * 0.8) * 0.04);
      const high = (FAR * HALF) / PLANE; // half of what you see, that far away
      const size = high * 1.9 * Math.min(1, camera.aspect * 1.15);
      camera.getWorldDirection(ahead);
      giant.o.quaternion.copy(camera.quaternion);
      giant.o.scale.setScalar(size);
      face.set(0, high * (0.36 - 1.9 * (1 - risen)), 0).applyQuaternion(camera.quaternion).addScaledVector(ahead, FAR).add(camera.position);
      giant.o.position.set(0, -0.985 * size, 0).applyQuaternion(camera.quaternion).add(face);
    },
    /* after the page has been drawn: that is what is in the glass next time */
    copy(gl) {
      if (!globe.o.visible || paint.room <= 0) return;
      // on the floor nobody will tell the difference
      if (!held && since > 6 && frame++ % 8) return;
      gl.getDrawingBufferSize(corner);
      const side = Math.floor(Math.min(corner.x, corner.y));
      if (picture?.image.width !== side) {
        picture?.dispose();
        picture = new THREE.FramebufferTexture(side, side);
        picture.generateMipmaps = true;
        picture.minFilter = THREE.LinearMipmapLinearFilter;
        picture.magFilter = THREE.LinearFilter;
        globe.u.uRoom.value = picture;
      }
      gl.copyFramebufferToTexture(picture, corner.set(Math.floor((corner.x - side) / 2), Math.floor((corner.y - side) / 2)));
      // three leaves the smaller sizes of a copy empty, and it is seen small
      const c = gl.getContext();
      gl.state.bindTexture(c.TEXTURE_2D, gl.properties.get(picture).__webglTexture);
      c.generateMipmap(c.TEXTURE_2D);
      gl.state.unbindTexture();
    },
    dispose() {
      parcel.dispose();
      picture?.dispose();
      for (const o of [globe.stand, globe.glass, bits]) {
        o.geometry.dispose();
        o.material.dispose();
      }
      paper.dispose();
    },
  };
}
