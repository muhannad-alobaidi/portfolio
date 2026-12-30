/* eslint-disable react/no-unknown-property */
/*
  His phone. It lies on the desk until you open Temrinak (from the monitor, or
  by picking the phone up), then rises, turns to the camera and runs the app.

  The app is the real one: tools/temrinak-demo exports it for the web with an
  in-memory backend, and it lives in an iframe pinned to the glass. It is a
  couple of MB, so it only starts loading once the phone has arrived; until it
  has drawn something the glass shows a still of its home screen.
*/
import { useEffect, useMemo, useRef, useState } from 'react';
import { Html, useTexture } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import still from '../../assets/projects/temrinak/phone-home.webp';
import { baghdadNow } from '../../utils/baghdad';
import {
  cameraHome,
  closePhone,
  getStage,
  openPhone,
  phoneProp,
  setStage,
  useStage,
} from '../../utils/stage';
import { sounds } from '../../utils/sound';
import { prefersReducedMotion } from '../../utils/device';
import { CLOCK, patchReveal } from './revealMaterial';

/* the phone is modelled 1 unit tall, face toward +Z */
const BODY_W = 0.485;
const DEPTH = 0.05;
const SCREEN_H = 0.966;
const SCREEN_W = (SCREEN_H * 393) / 852;
const PX = SCREEN_W / 393; // one CSS pixel of the app, in phone units

/* upright, with the screen facing along `n` */
const facing = (x, y, z) => {
  const n = new THREE.Vector3(x, y, z).normalize();
  const side = new THREE.Vector3(0, 1, 0).cross(n).normalize();
  const up = n.clone().cross(side);
  return new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(side, up, n)
  );
};

/* in the wooden holder on the desk, exactly where the model's own phone was */
const REST = {
  pos: new THREE.Vector3(1.688, 2.862, 1.98),
  quat: facing(-0.4, 0.5, -0.8),
  scale: 0.49,
};
/* in the air, to one side, so he is looking past it at you */
const HELD = {
  pos: new THREE.Vector3(3.3, 5.1, 4.3),
  quat: facing(0, 0.25, 1),
  scale: 1.6,
};
const OUT = new THREE.Vector3(0, 0, 1).applyQuaternion(HELD.quat);
const UP = new THREE.Vector3(0, 1, 0).applyQuaternion(HELD.quat);
const RISE = 2.3; // seconds
const FALL = 1.7;

const ease = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const shortest = a => Math.atan2(Math.sin(a), Math.cos(a));

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = w / 2;
  const y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y);
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r);
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

function buildPhone(map) {
  const phone = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({
    color: '#3b4048',
    metalness: 0.95,
    roughness: 0.32,
  });
  const black = new THREE.MeshStandardMaterial({
    color: '#050608',
    metalness: 0.3,
    roughness: 0.12,
  });
  const back = new THREE.MeshStandardMaterial({
    color: '#22262d',
    metalness: 0.4,
    roughness: 0.55,
  });
  const lens = new THREE.MeshStandardMaterial({
    color: '#0a1220',
    metalness: 0.9,
    roughness: 0.08,
  });
  const screen = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    phone.add(m);
    return m;
  };

  const bevel = 0.007;
  const body = new THREE.ExtrudeGeometry(
    roundedRect(BODY_W - bevel * 2, 1 - bevel * 2, 0.07),
    {
      depth: DEPTH - bevel * 2,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
      curveSegments: 14,
    }
  );
  body.translate(0, 0, -DEPTH / 2 + bevel);
  add(body, metal);

  const glass = new THREE.ShapeGeometry(roundedRect(BODY_W - 0.012, 0.988, 0.07), 14);
  add(glass, black, 0, 0, DEPTH / 2 + 0.0006);
  add(glass, back, 0, 0, -DEPTH / 2 - 0.0006).rotation.y = Math.PI;

  const face = new THREE.ShapeGeometry(roundedRect(SCREEN_W, SCREEN_H, 0.056), 14);
  const uv = face.attributes.uv; // shape UVs are positions; make them 0..1
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) / SCREEN_W + 0.5, uv.getY(i) / SCREEN_H + 0.5);
  add(face, screen, 0, 0, DEPTH / 2 + 0.0014);

  // camera island, on the back
  const island = new THREE.ExtrudeGeometry(roundedRect(0.2, 0.2, 0.05), {
    depth: 0.01,
    bevelSize: 0.003,
    bevelThickness: 0.003,
    curveSegments: 10,
  });
  add(island, back, 0.115, 0.365, -DEPTH / 2 - 0.013);
  const ring = new THREE.CylinderGeometry(0.036, 0.036, 0.014, 28);
  ring.rotateX(Math.PI / 2);
  for (const [x, y] of [[0.157, 0.407], [0.157, 0.323], [0.073, 0.365]])
    add(ring, lens, x, y, -DEPTH / 2 - 0.018);
  // side buttons
  const button = new THREE.BoxGeometry(0.005, 0.07, 0.016);
  add(button, metal, BODY_W / 2 + 0.001, 0.17);
  add(button, metal, -BODY_W / 2 - 0.001, 0.2);
  add(button, metal, -BODY_W / 2 - 0.001, 0.11);

  // it is on the desk during the reveal, so it has to be revealed too
  [metal, black, back, lens, screen].forEach(patchReveal);
  return phone;
}

/* Where the camera has to be for the phone to fill the window, leaving `top`
   px for the bar above it. */
function framing(size, fov) {
  const narrow = size.width < 640;
  const top = narrow ? 58 : 18;
  const bottom = narrow ? 10 : 18;
  const tall = (size.height - top - bottom) / size.height;
  const wide = (size.width - 20) / size.width;
  const half = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const aspect = size.width / size.height;
  const d = Math.max(
    HELD.scale / tall / 2 / half,
    (HELD.scale * BODY_W) / wide / 2 / half / aspect
  );
  // slide the camera so the phone sits centred in what's left under the bar
  const lift = ((top - bottom) / 2 / size.height) * 2 * half * d;
  return { d: d + (DEPTH / 2) * HELD.scale, lift };
}

const StatusBar = () => (
  <div className="flex items-center justify-between h-[44px] px-8 text-[15px] font-semibold text-[#23262e] bg-[linear-gradient(90deg,#dfe3fb,#d7e8fc)]">
    <span>{baghdadNow().clock}</span>
    <span className="absolute left-1/2 top-[9px] -translate-x-1/2 w-[108px] h-[29px] rounded-full bg-black" />
    <span className="flex items-center gap-1.5">
      <svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor">
        <rect x="0" y="7" width="3" height="4" rx="0.8" />
        <rect x="4.6" y="4.8" width="3" height="6.2" rx="0.8" />
        <rect x="9.2" y="2.4" width="3" height="8.6" rx="0.8" />
        <rect x="13.8" y="0" width="3" height="11" rx="0.8" />
      </svg>
      <svg width="25" height="12" viewBox="0 0 25 12">
        <rect x="0.5" y="0.5" width="21" height="11" rx="3.4" fill="none" stroke="currentColor" opacity="0.45" />
        <rect x="2" y="2" width="15" height="8" rx="2" fill="currentColor" />
        <rect x="23" y="4" width="1.6" height="4" rx="0.8" fill="currentColor" opacity="0.5" />
      </svg>
    </span>
  </div>
);

/* The app itself. `drawn` flips once it has put something on screen. */
const App = () => {
  const lang = useStage('lang');
  const frame = useRef(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    setDrawn(false);
    const id = setInterval(() => {
      const doc = frame.current?.contentDocument;
      if ((doc?.body?.innerText.trim().length ?? 0) < 40) return;
      clearInterval(id);
      setTimeout(() => setDrawn(true), 350);
      // keys pressed inside the app never reach this window
      frame.current.contentWindow.addEventListener('keydown', e => {
        if (e.key === 'Escape') closePhone();
      });
    }, 150);
    return () => clearInterval(id);
  }, [lang]);

  return (
    <div className="relative w-[393px] h-[852px] rounded-[49px] overflow-hidden">
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${drawn ? 'opacity-100' : 'opacity-0'}`}
      >
        <StatusBar />
        <iframe
          key={lang}
          ref={frame}
          src={`/temrinak/index.html?lang=${lang}`}
          title="Temrinak, the app"
          className="block w-full h-[808px] border-0 bg-[#eef1ff]"
          allow="autoplay; fullscreen"
        />
      </div>
      {!drawn && (
        <div className="absolute left-1/2 bottom-24 -translate-x-1/2 flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#1c2230]/85 text-white text-[13px]">
          <span className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
          starting the app
        </div>
      )}
    </div>
  );
};

const Phone = () => {
  const open = useStage('phone');
  const ready = useStage('phoneReady');
  const map = useTexture(still);
  const phone = useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return buildPhone(map);
  }, [map]);
  useEffect(
    () => () =>
      phone.traverse(o => {
        o.geometry?.dispose();
        o.material?.dispose();
      }),
    [phone]
  );

  const controls = useThree(s => s.controls);
  const group = useRef();
  const flight = useRef(null); // { t, pos, look, from }, while the camera is ours
  const tilt = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const calm = useMemo(prefersReducedMotion, []);
  const tmp = useMemo(
    () => ({
      cam: new THREE.Vector3(),
      look: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      spin: new THREE.Quaternion(),
      up: new THREE.Vector3(0, 1, 0),
    }),
    []
  );

  useEffect(() => {
    phoneProp.group = group.current;
    phoneProp.rest = REST;
    return () => {
      phoneProp.group = null;
    };
  }, []);

  useEffect(() => {
    if (!open || calm) return;
    const onMove = e => {
      if (e.pointerType === 'touch') return;
      tilt.current.tx = (e.clientX / window.innerWidth - 0.5) * 0.34;
      tilt.current.ty = (e.clientY / window.innerHeight - 0.5) * 0.2;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [open, calm]);

  useFrame(({ camera, size }, delta) => {
    const g = group.current;
    let f = flight.current;

    // back into its holder, from wherever the robot let go of it
    const home = (at, quat) => {
      if (at.equals(REST.pos)) return;
      const k = at.distanceTo(REST.pos) < 1e-3 ? 1 : 1 - Math.exp(-7 * Math.min(delta, 1 / 20));
      at.lerp(REST.pos, k);
      quat.slerp(REST.quat, k);
    };

    if (!f) {
      if (!open) {
        if (!phoneProp.taken) home(g.position, g.quaternion);
        return;
      }
      if (!controls) return;
      // coming from the monitor the camera has already left its orbit, and
      // that orbit is still what we have to return to
      if (controls.enabled || !cameraHome.current)
        cameraHome.current = {
          pos: camera.position.clone(),
          look: controls.target.clone(),
        };
      controls.enabled = false;
      const look = camera
        .getWorldDirection(new THREE.Vector3())
        .multiplyScalar(3)
        .add(camera.position);
      f = flight.current = { t: 0, pos: camera.position.clone(), look, up: true };
      f.from = { pos: g.position.clone(), quat: g.quaternion.clone() };
      sounds.lift();
    }
    if (f.up !== open) {
      // turned around: whichever way it goes, the far end stays the phone
      f.up = open;
      if (!open) {
        f.pos.copy(cameraHome.current.pos);
        f.look.copy(cameraHome.current.look);
        sounds.drop();
      } else sounds.lift();
    }

    if (!open) home(f.from.pos, f.from.quat);
    const step = calm ? 1 : Math.min(delta, 1 / 20) / (open ? RISE : FALL);
    f.t = THREE.MathUtils.clamp(f.t + (open ? step : -step), 0, 1);
    const k = ease(f.t);

    /* the phone: lifts first, turns over once on the way */
    g.position.lerpVectors(f.from.pos, HELD.pos, k);
    g.position.y += Math.sin(k * Math.PI) * 0.55;
    g.scale.setScalar(THREE.MathUtils.lerp(REST.scale, HELD.scale, k));
    tmp.quat.slerpQuaternions(f.from.quat, HELD.quat, k);
    tmp.spin.setFromAxisAngle(tmp.up, k * Math.PI * 2);
    g.quaternion.copy(tmp.spin).multiply(tmp.quat);

    const a = tilt.current;
    a.x = THREE.MathUtils.damp(a.x, open ? a.tx : 0, 5, delta);
    a.y = THREE.MathUtils.damp(a.y, open ? a.ty : 0, 5, delta);
    g.rotateY(a.x * k);
    g.rotateX(a.y * k);

    /* the camera: round the desk to the far side, never through it */
    const { d, lift } = framing(size, camera.fov);
    tmp.cam
      .copy(HELD.pos)
      .addScaledVector(OUT, d)
      .addScaledVector(UP, lift);
    const cx = 0;
    const cz = 0.6;
    const a0 = Math.atan2(f.pos.x - cx, f.pos.z - cz);
    const a1 = Math.atan2(tmp.cam.x - cx, tmp.cam.z - cz);
    const turn = shortest(a1 - a0);
    const r0 = Math.hypot(f.pos.x - cx, f.pos.z - cz);
    const r1 = Math.hypot(tmp.cam.x - cx, tmp.cam.z - cz);
    const swing = Math.sin(k * Math.PI) * Math.min(1, Math.abs(turn) / 1.5);
    const r = THREE.MathUtils.lerp(r0, r1, k) + swing * Math.max(0, 7 - Math.max(r0, r1));
    const angle = a0 + turn * k;
    camera.position.set(
      cx + Math.sin(angle) * r,
      THREE.MathUtils.lerp(f.pos.y, tmp.cam.y, k) + swing * 0.9,
      cz + Math.cos(angle) * r
    );
    // aim at the phone on the way, dead ahead once there
    tmp.look.lerpVectors(f.look, g.position, ease(Math.min(1, f.t * 1.8)));
    tmp.look.addScaledVector(UP, lift * k);
    camera.lookAt(tmp.look);

    if (open && f.t >= 1 && !getStage().phoneReady) setStage({ phoneReady: true });
    if (!open && f.t <= 0) {
      flight.current = null;
      camera.position.copy(cameraHome.current.pos);
      controls.target.copy(cameraHome.current.look);
      controls.enabled = true;
      controls.update();
    }
  });

  return (
    <group
      ref={group}
      position={REST.pos}
      quaternion={REST.quat}
      scale={REST.scale}
      onClick={e => {
        if (e.delta > 6 || open || !CLOCK.done || !controls?.enabled) return;
        e.stopPropagation();
        openPhone();
      }}
      onPointerOver={() => {
        if (!open && CLOCK.done) document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      <primitive object={phone} />
      {open && ready && (
        <Html
          transform
          position={[0, 0, DEPTH / 2 + 0.002]}
          distanceFactor={PX * 400}
          zIndexRange={[5, 5]}
        >
          <App />
        </Html>
      )}
    </group>
  );
};

export default Phone;
