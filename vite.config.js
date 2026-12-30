import { readFileSync } from 'node:fs';
import { defineConfig, transformWithEsbuild } from 'vite';
import react from '@vitejs/plugin-react';

/* puts the loading screen into the page itself, so it waits for no request */
const inlineBoot = {
  name: 'inline-boot',
  async transformIndexHtml(html) {
    const file = new URL('./src/boot/boot.js', import.meta.url);
    const { code } = await transformWithEsbuild(
      readFileSync(file, 'utf8'),
      'boot.js',
      {
        minify: true,
        sourcemap: false,
      }
    );
    return html.replace('<!-- boot -->', () => `<script>${code}</script>`);
  },
};

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), inlineBoot],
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
