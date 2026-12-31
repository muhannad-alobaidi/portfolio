/* eslint-disable react/no-unknown-property */
/*
  His laptop: a teaser of the game he is making runs on its screen, and clicking
  it flies the camera there. The pages themselves are HTML (laptop/GamePages) laid
  exactly over the panel, whose place in the window is `laptopRect`.

  The screen is a plane of our own just in front of the model's: that one's
  picture is baked into a texture.
*/
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { cameraHome, closeLaptop, getStage, laptopAction, setStage, useStage } from '../../utils/stage';
import { prefersReducedMotion } from '../../utils/device';
import { sounds } from '../../utils/sound';
import { ART, TEASERS } from '../laptop/game';
import { CLOCK } from './revealMaterial';
import { paint } from '../world/page';

const { damp, degToRad, smoothstep } = THREE.MathUtils;

/* measured on mesh_4_25 of the desk: all of it, or its own picture looks out */
const W = 1.022;
const H = 0.676;
const OUT = new THREE.Vector3(0.679, 0, -0.734);
const AT = new THREE.Vector3(-2.4835, 3.041, 2.1645).addScaledVector(OUT, 0.004);
const YAW = Math.atan2(OUT.x, OUT.z);

const FLY_IN = 2.4;
const FLY_BACK = 2;
const EACH = 6; // seconds a picture stays
const FADE = 0.7;

const picture = src =>
  new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = fail;
    img.src = src;
  });

/* One frame of the teaser: art to the edges, dark below, and its words. */
async function frame({ art, cards, title, text }) {
  const [back, ...front] = await Promise.all([art, ...(cards ?? [])].map(a => picture(ART + a)));
  await document.fonts?.load('600 60px Poppins').catch(() => {});
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = Math.round((1024 * H) / W);
  const g = c.getContext('2d');
  const fill = Math.max(c.width / back.width, c.height / back.height);
  g.drawImage(back, (c.width - back.width * fill) / 2, (c.height - back.height * fill) / 2, back.width * fill, back.height * fill);
  if (front.length) {
    g.fillStyle = 'rgba(5, 10, 24, 0.45)';
    g.fillRect(0, 0, c.width, c.height);
    const w = 236;
    front.forEach((img, i) => {
      const h = (w * img.height) / img.width;
      const x = c.width / 2 + (i - (front.length - 1) / 2) * (w + 26) - w / 2;
      g.save();
      g.beginPath();
      g.roundRect(x, 66, w, h, 16);
      g.clip();
      g.drawImage(img, x, 66, w, h);
      g.restore();
      g.strokeStyle = 'rgba(232, 196, 120, 0.8)';
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(x, 66, w, h, 16);
      g.stroke();
    });
  }
  const shade = g.createLinearGradient(0, c.height * 0.45, 0, c.height);
  shade.addColorStop(0, 'rgba(5, 10, 24, 0)');
  shade.addColorStop(1, 'rgba(5, 10, 24, 0.95)');
  g.fillStyle = shade;
  g.fillRect(0, 0, c.width, c.height);
  g.textAlign = 'center';
  g.fillStyle = '#f6e3b8';
  g.font = '600 74px Poppins, sans-serif';
  g.fillText(title, c.width / 2, c.height - 86);
  g.fillStyle = '#d7e2ef';
  g.font = '500 32px Poppins, sans-serif';
  g.fillText(text, c.width / 2, c.height - 34);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const Laptop = () => {
  const camera = useThree(s => s.camera);
  const gl = useThree(s => s.gl);
  const get = useThree(s => s.get);
  const open = useStage('laptopOpen');
  const still = useMemo(prefersReducedMotion, []);
  const flight = useRef(null);
  const wasOpen = useRef(false);
  const hover = useRef(false);

  const pane = useMemo(() => {
    const o = new THREE.Mesh(
      new THREE.PlaneGeometry(W, H),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, toneMapped: false })
    );
    o.name = 'laptop_pane';
    o.position.copy(AT);
    o.rotation.y = YAW;
    o.visible = false;
    return o;
  }, []);
  const show = useRef({ maps: [], t: 0, on: 0, bright: 0.9 });

  // nothing of this is worth making the room wait for
  useEffect(() => {
    let gone = false;
    const s = show.current;
    const timer = setInterval(() => {
      if (!CLOCK.done) return;
      clearInterval(timer);
      Promise.all(TEASERS.map(frame)).then(
        maps => {
          if (gone) return maps.forEach(m => m.dispose());
          maps.forEach(m => gl.initTexture(m));
          s.maps = maps;
        },
        () => {} // it keeps the picture it came with
      );
    }, 400);
    return () => {
      gone = true;
      clearInterval(timer);
      s.maps.forEach(m => m.dispose());
      s.maps = [];
      pane.geometry.dispose();
      pane.material.dispose();
    };
  }, [gl, pane]);

  const fly = (toPos, toLook, takes, then) => {
    const { controls } = get();
    const from = flight.current?.look ?? (wasOpen.current ? AT : controls.target);
    flight.current = {
      fromPos: camera.position.clone(), toPos, fromLook: from.clone(), toLook, look: from.clone(), t: 0, takes, then,
    };
  };

  const enter = e => {
    const { controls } = get();
    const stage = getStage();
    if (e?.delta > 6 || !CLOCK.done || stage.phone || stage.monitor || stage.laptop || !controls?.enabled) return;
    e?.stopPropagation();
    cameraHome.current = { pos: camera.position.clone(), look: controls.target.clone() };
    controls.enabled = false;
    document.body.style.cursor = 'auto';
    // all of it, with a little of the laptop around it
    const tan = Math.tan(degToRad(camera.fov / 2));
    const far = Math.max(H / tan, W / (tan * camera.aspect)) * 0.5 * 1.16;
    setStage({ laptop: true, holo: false });
    sounds.lift();
    fly(AT.clone().addScaledVector(OUT, far), AT, still ? 0.01 : FLY_IN, () => setStage({ laptopOpen: true }));
  };
  useEffect(() => {
    laptopAction.current = enter;
  });

  // the pages were closed: home again
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      return;
    }
    if (!wasOpen.current) return;
    const { pos, look } = cameraHome.current;
    sounds.drop();
    fly(pos, look, still ? 0.01 : FLY_BACK, () => {
      const { controls } = get();
      controls.enabled = true;
      controls.update();
      setStage({ laptop: false });
    });
    wasOpen.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => () => closeLaptop(true), []);

  const corner = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ size }, delta) => {
    if (paint.room <= 0) return;
    const dt = Math.min(delta, 1 / 20);
    const s = show.current;
    if (s.maps.length) {
      s.on = Math.min(1, s.on + dt / 1.2);
      if (!still) s.t += dt;
      const { material } = pane;
      const map = s.maps[Math.floor(s.t / EACH) % s.maps.length];
      if (material.map !== map) {
        if (!material.map) material.needsUpdate = true;
        material.map = map;
      }
      // dark for a moment while one picture makes way for the next
      const into = s.t % EACH;
      const lit = still ? 1 : smoothstep(Math.min(into, EACH - into), 0, FADE);
      s.bright = damp(s.bright, hover.current ? 1.15 : 0.9, 6, dt);
      material.color.setScalar(s.bright * (s.on < 1 ? 1 : lit));
      material.opacity = s.on;
      pane.visible = true;
    }

    const f = flight.current;
    if (f) {
      f.t = Math.min(1, f.t + dt / f.takes);
      const k = ease(f.t);
      camera.position.lerpVectors(f.fromPos, f.toPos, k);
      // in an arc, over his arms and whatever else is on the way
      camera.position.y += Math.sin(k * Math.PI) * 0.35;
      camera.lookAt(f.look.lerpVectors(f.fromLook, f.toLook, k));
      camera.updateMatrixWorld();
      if (f.t >= 1) {
        flight.current = null;
        f.then();
      }
    }
    if (getStage().laptopOpen) {
      pane.updateWorldMatrix(true, false);
      const [a, b] = [-0.5, 0.5].map(side => {
        corner.set(side * W, -side * H, 0).applyMatrix4(pane.matrixWorld).project(camera);
        return [((corner.x + 1) / 2) * size.width, ((1 - corner.y) / 2) * size.height].map(Math.round);
      });
      const rect = { left: a[0], top: a[1], width: b[0] - a[0], height: b[1] - a[1] };
      const old = getStage().laptopRect;
      if (!old || Object.keys(rect).some(key => rect[key] !== old[key])) setStage({ laptopRect: rect });
    }
  });

  const near = e => e.ray.direction.dot(OUT) < 0; // from the side it can be seen from
  return (
    <>
      <primitive object={pane} />
      <mesh
        position={AT}
        rotation={[0, YAW, 0]}
        visible={false}
        onClick={e => near(e) && enter(e)}
        onPointerOver={e => {
          const s = getStage();
          if (!near(e) || !CLOCK.done || s.phone || s.monitor || s.laptop) return;
          hover.current = true;
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          hover.current = false;
          document.body.style.cursor = 'auto';
        }}
      >
        <boxGeometry args={[W, H, 0.02]} />
      </mesh>
    </>
  );
};

export default Laptop;
