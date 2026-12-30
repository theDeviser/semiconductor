import { defineConfig } from 'vite';

// Links shared in chats need a full address for their picture. Netlify tells the build what it is;
// SITE_URL can say so anywhere else.
const site = (process.env.SITE_URL || process.env.URL || '').replace(/\/*$/, '');

// `base: './'` lets the build run from any folder or host.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  plugins: [{ name: 'site-address', transformIndexHtml: (html) => html.replaceAll('%SITE%', /^https:\/\/[\w.-]+$/.test(site) ? `${site}/` : './') }],
});
