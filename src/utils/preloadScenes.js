/*
  Warms the workstation scene ahead of the user reaching it. The loading screen
  has been fetching the models since before this script arrived (boot/boot.js);
  they are handed to three's cache, where its loaders look first.

  KTX2 textures cannot be transcoded until a WebGLRenderer has primed the loader,
  so unpacking waits for the canvas. Idempotent.
*/
import { Cache } from 'three';
import { useGLTF } from '@react-three/drei';
import { MUHA_MODEL, DESK_MODEL } from '../components/modelPaths';
import { extendGLTFLoader, onKTX2Ready } from './gltfLoader';

let started = false;

/* Set once the workstation has drawn its first (hidden) frames, i.e. scrolling
   to it no longer costs anything. The loading screen waits for this. */
export const sceneReady = { current: false };

/* resolves once the models are here, or have to be fetched the ordinary way */
export const modelsHere = Promise.all(
  Object.entries(window.__boot?.files ?? {}).map(async ([url, file]) => {
    const data = await file;
    if (!data) return;
    Cache.enabled = true;
    Cache.add(`file:${url}`, data);
  })
);

/* the parsed models are kept by useGLTF; no need for the files as well */
export function forgetFiles() {
  Cache.enabled = false;
  Cache.clear();
}

export function preloadScenes() {
  if (started) return;
  started = true;

  // the JS can start now, it needs no renderer
  import('./../components/canvas/Room');
  import('./../components/PCSection');

  onKTX2Ready(async () => {
    await modelsHere;
    useGLTF.preload(MUHA_MODEL, true, true, extendGLTFLoader);
    useGLTF.preload(DESK_MODEL, true, true, extendGLTFLoader);
  });
}
