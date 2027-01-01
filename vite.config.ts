import { defineConfig } from 'vite';
import { fill, robots, sitemap } from './src/pages/shell.ts';
import { built } from './src/site.ts';

// Links shared in chats need a full address for their picture. Netlify and Cloudflare Pages tell the
// build what it is; SITE_URL can say so for a custom domain or anywhere else.
const env = process.env;
// Cloudflare gives the address of this one deployment, https://1a2b3c4d.name.pages.dev. The live site drops the first part.
const pages = env.CF_PAGES_BRANCH === 'main' ? env.CF_PAGES_URL?.replace(/^https:\/\/[\w-]+\.(?=[\w-]+\.pages\.dev)/, 'https://') : env.CF_PAGES_URL;
const given = (env.SITE_URL || env.URL || pages || '').replace(/\/*$/, ''), site = /^https:\/\/[\w.-]+$/.test(given) ? `${given}/` : '';

// `base: './'` lets the build run from any folder or host.
export default defineConfig({
  base: './',
  // POSTHOG_KEY and POSTHOG_HOST, set where the site is built, switch the counting on
  define: { __COUNTING__: JSON.stringify(built(env)) },
  build: { target: 'es2022', chunkSizeWarningLimit: 900, rollupOptions: { input: ['index', 'support', 'community', 'next', 'privacy', 'score'].map((p) => `${p}.html`) } },
  // pages are filled in here, from site.json, so that they need no scripts to be read
  plugins: [{ name: 'fill-in', generateBundle() { if (site) for (const [fileName, source] of [['robots.txt', robots(site)], ['sitemap.xml', sitemap(site)]]) this.emitFile({ type: 'asset', fileName, source }); }, transformIndexHtml: { order: 'pre', handler: (html, { filename }) => fill(html, /(\w+)\.html$/.exec(filename)?.[1] ?? '', site || './') } }],
});
