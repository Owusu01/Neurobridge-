// npm run preview:page  →  one self-contained file, dist-preview/index.html, with sample data and no server
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const singleFile = {
  name: 'single-file',
  enforce: 'post',
  generateBundle(_options, bundle) {
    const page = Object.values(bundle).find((f) => f.fileName.endsWith('.html'));
    const js = Object.values(bundle).find((f) => f.type === 'chunk');
    const css = Object.values(bundle).find((f) => f.fileName.endsWith('.css'));
    const html = String(page.source)
      .replace(/<script type="module"[^>]*><\/script>/, '')
      .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css.source}</style>`)
      .replace('</body>', () => `<script type="module">${js.code.replace(/<\/script/g, '<\\/script')}</script></body>`);
    for (const name of Object.keys(bundle)) delete bundle[name];
    this.emitFile({ type: 'asset', fileName: 'index.html', source: html });
  },
};
export default defineConfig({
  root: at('.'),
  publicDir: false,
  plugins: [react(), tailwindcss(), singleFile],
  resolve: {
    alias: [
      { find: '@/api/client', replacement: at('./client.js') },
      { find: '@/lib/photos', replacement: at('./photos.js') },
      { find: '@/pages/public/SignIn', replacement: at('./SignIn.jsx') },
      { find: '@shared', replacement: at('../shared') },
      { find: '@', replacement: at('../src') },
    ],
  },
  build: { outDir: at('../dist-preview'), emptyOutDir: true, assetsInlineLimit: 1e7, chunkSizeWarningLimit: 9e3 },
});
