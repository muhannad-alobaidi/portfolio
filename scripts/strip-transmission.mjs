/*
  Turns transmissive materials into plain opaque ones.

  A single visible material with transmission makes three.js render the whole
  scene an extra time per frame, into an offscreen target, so the "glass" has
  something to refract. In desk.glb that was the back of a phone lying on the
  desk: a few pixels of glass doubling the cost of every frame.

  Usage: node scripts/strip-transmission.mjs <in.glb> <out.glb>
*/
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

const [, , input, output] = process.argv;
const EXT = ['KHR_materials_transmission', 'KHR_materials_volume'];

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(input);

for (const material of doc.getRoot().listMaterials()) {
  for (const name of EXT) {
    if (!material.getExtension(name)) continue;
    material.setExtension(name, null);
    console.log(`  ${name} removed from "${material.getName()}"`);
  }
}
await io.write(output, doc);
