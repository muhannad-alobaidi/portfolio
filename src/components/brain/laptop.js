/* The laptop on his hand, in his own measures (see RoadMan.jsx): it opens toward -z,
   where he is, and you see the back of the lid. */
import * as THREE from 'three';
import { LAYER, everywhere } from '../world/page';

const [W, D] = [1.2, 0.82];

function picture(w, h, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
const keys = cx => {
  cx.fillStyle = '#8d99a6';
  cx.fillRect(0, 0, 256, 176);
  cx.fillStyle = '#10161d';
  for (let y = 0; y < 5; y++) for (let x = 0; x < 13; x++) cx.fillRect(14 + x * 17.7, 12 + y * 18, 15, 15);
  cx.fillStyle = '#7d8996';
  cx.fillRect(84, 112, 88, 54);
};
const code = cx => {
  cx.fillStyle = '#06141d';
  cx.fillRect(0, 0, 256, 164);
  const colors = ['#4be8ff', '#eaf6fb', '#ffc36b', '#8f7bff'];
  for (let y = 0; y < 11; y++) {
    let x = 14 + (y % 4) * 12;
    for (let k = 0; k < 3; k++) {
      const wide = 16 + ((y * 37 + k * 53) % 46);
      cx.fillStyle = colors[(y + k * 2) % 4];
      cx.fillRect(x, 12 + y * 13, wide, 5);
      x += wide + 8;
    }
  }
};
const back = cx => {
  const g = cx.createLinearGradient(0, 0, 256, 164);
  g.addColorStop(0, '#aeb9c5');
  g.addColorStop(1, '#6f7c8a');
  cx.fillStyle = g;
  cx.fillRect(0, 0, 256, 164);
  cx.font = '600 34px Poppins, sans-serif';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillStyle = '#e9fdff';
  cx.shadowColor = '#4be8ff';
  cx.shadowBlur = 16;
  cx.fillText('<MA/>', 128, 84);
};

export function laptop() {
  const group = new THREE.Group();
  const materials = [];
  const gone = [];
  const add = (parent, geometry, look) => {
    const material = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, ...look });
    const mesh = everywhere(new THREE.Mesh(geometry, material));
    mesh.renderOrder = LAYER.brain + 5;
    materials.push(material);
    gone.push(geometry, look.map);
    parent.add(mesh);
    return mesh;
  };
  add(group, new THREE.BoxGeometry(W, 0.05, D), { color: '#76838f' });
  const top = add(group, new THREE.PlaneGeometry(W, D), { map: picture(256, 176, keys) });
  // the space bar is on his side
  top.rotation.set(-Math.PI / 2, 0, Math.PI);
  top.position.y = 0.028;
  const lid = new THREE.Group();
  lid.position.set(0, 0.03, D / 2);
  lid.rotation.x = 0.42;
  group.add(lid);
  add(lid, new THREE.BoxGeometry(W, 0.78, 0.035), { color: '#8a96a3' }).position.y = 0.39;
  const logo = add(lid, new THREE.PlaneGeometry(W, 0.78), { map: picture(256, 164, back) });
  logo.position.set(0, 0.39, 0.02);
  const screen = add(lid, new THREE.PlaneGeometry(W * 0.94, 0.7), { map: picture(256, 164, code) });
  screen.position.set(0, 0.4, -0.02);
  screen.rotation.y = Math.PI;
  return { group, materials, dispose: () => gone.forEach(o => o?.dispose()) };
}
