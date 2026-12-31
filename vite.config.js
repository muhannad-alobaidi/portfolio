import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { defineConfig, transformWithEsbuild } from 'vite';
import react from '@vitejs/plugin-react';

/*
  What the workstation is made of. The site is published with a gzipped copy of
  each, as hosts don't compress models: boot.js fetches and unpacks those. Their
  names change with what is in them, so browsers can keep them for good.
*/
const PACKED = [
  '/basis/basis_transcoder.js',
  '/basis/basis_transcoder.wasm',
  '/images/blue_photo_studio_2k.hdr',
  '/muha/muha.glb',
  '/muha/desk.glb',
];

/* puts the loading screen into the page itself, so it waits for no request */
const inlineBoot = () => {
  const refs = new Map();
  return {
    name: 'inline-boot',
    buildStart() {
      if (this.meta.watchMode) return; // developing: the files as they are
      for (const url of PACKED) {
        const file = new URL(`./public${url}`, import.meta.url);
        const source = gzipSync(readFileSync(file), { level: 9 });
        const name = `${url.split('/').pop()}.bin`;
        const ref = this.emitFile({ type: 'asset', name, source });
        refs.set(url, { ref, size: source.length });
      }
    },
    generateBundle() {
      for (const pack of refs.values()) pack.url = `/${this.getFileName(pack.ref)}`;
    },
    transformIndexHtml: {
      order: 'post',
      async handler(html) {
        const packs = PACKED.map(url => {
          const pack = refs.get(url);
          return pack ? [url, pack.url, pack.size] : [url, url, 0];
        });
        const file = new URL('./src/boot/boot.js', import.meta.url);
        const { code } = await transformWithEsbuild(
          readFileSync(file, 'utf8'),
          'boot.js',
          {
            minify: true,
            sourcemap: false,
            define: { PACKS: JSON.stringify(packs) },
          }
        );
        return html.replace('<!-- boot -->', () => `<script>${code}</script>`);
      },
    },
  };
};

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), inlineBoot()],
  build: {
    rollupOptions: {
      output: {
        /*
          three + drei are ~1MB and change only when the dependency is upgraded,
          while app code changes constantly. Splitting them keeps that megabyte
          in a chunk browsers can reuse across deploys instead of re-downloading
          it whenever a component is edited.
        */
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (
            id.includes('three-stdlib') ||
            /node_modules[\\/]three[\\/]/.test(id)
          ) {
            return 'three';
          }
          if (id.includes('@react-three')) return 'react-three';
        },
      },
    },
  },
});
