import { defineConfig } from 'vite';

// `base: './'` lets the build run from any folder or host.
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 900 } });
