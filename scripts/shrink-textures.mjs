/*
  Caps the size of each texture by what it is for, before gltfpack compresses
  them. gltfpack can only cap by class, and the monitor's picture has to stay
  sharp while the relief of a pencil needn't: on a slow connection the pictures
  are most of the wait.

  limits: { normal, attrib, color, keep: { 'part of a name': size } }

  Usage: node scripts/shrink-textures.mjs <in.glb> <out.glb> '<limits as JSON>'
*/
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { listTextureSlots } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const [, , input, output, json] = process.argv;
const limits = JSON.parse(json);

const kind = slots => {
  if (slots.some(s => /baseColor|emissive/i.test(s))) return 'color';
  if (slots.some(s => /normal/i.test(s))) return 'normal';
  return 'attrib';
};

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(input);

let count = 0;
for (const texture of doc.getRoot().listTextures()) {
  const name = texture.getName() || texture.getURI();
  const own = Object.keys(limits.keep ?? {}).find(part => name.includes(part));
  const cap = own ? limits.keep[own] : limits[kind(listTextureSlots(texture))];
  const image = sharp(texture.getImage());
  const { width, height } = await image.metadata();
  if (!cap || Math.max(width, height) <= cap) continue;
  const small = image.resize({ width: cap, height: cap, fit: 'inside' });
  texture.setImage(await small.png().toBuffer()).setMimeType('image/png');
  count++;
}
await io.write(output, doc);
console.log(`  ${count} texture(s) made smaller`);
