// Serves the film page, with the app's own code behind it. Everything it writes goes to media/trailer/out, which git ignores.
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url)), repo = fileURLToPath(new URL('../../..', import.meta.url)), out = fileURLToPath(new URL('../out', import.meta.url));
export default {
  root: here, publicDir: repo + 'public', cacheDir: out + '/vite',
  define: { __OUT__: JSON.stringify(out) },
  resolve: { alias: { '@app': repo + 'src', 'three/examples': repo + 'node_modules/three/examples', three: repo + 'node_modules/three', '@fontsource': repo + 'node_modules/@fontsource', '@fontsource-variable': repo + 'node_modules/@fontsource-variable' } },
  server: { port: 5189, host: '127.0.0.1', hmr: false, fs: { strict: false } }, optimizeDeps: { noDiscovery: true, include: [] },
};
