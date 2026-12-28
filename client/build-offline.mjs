import { fileURLToPath } from 'node:url';
import { build } from 'vite';

await build({
  root: fileURLToPath(new URL('.', import.meta.url)),
  configFile: false,
  envFile: false,
  define: { __OFFLINE_PLAYTEST__: 'true' },
  // Open windows can still lazily import a chunk from their loaded build.
  build: { outDir: 'dist-offline', emptyOutDir: false },
  plugins: [{
    name: 'offline-fonts',
    enforce: 'pre',
    transform(source, id) {
      if (id.endsWith('/src/dashboard.css')) {
        return source.replace(/^@import url\('https:\/\/fonts\.googleapis\.com\/[^\n]*\);\r?\n/m, '');
      }
    },
  }],
});
