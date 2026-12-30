import { defineConfig } from 'vite';
import * as brand from './src/brand';

// Links shared in chats need a full address for their picture. Netlify and Cloudflare Pages tell the
// build what it is; SITE_URL can say so for a custom domain or anywhere else.
const env = process.env;
// Cloudflare gives the address of this one deployment, https://1a2b3c4d.name.pages.dev. The live site drops the first part.
const pages = env.CF_PAGES_BRANCH === 'main' ? env.CF_PAGES_URL?.replace(/^https:\/\/[\w-]+\.(?=[\w-]+\.pages\.dev)/, 'https://') : env.CF_PAGES_URL;
const site = (env.SITE_URL || env.URL || pages || '').replace(/\/*$/, '');

// `base: './'` lets the build run from any folder or host.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  plugins: [{ name: 'site-address', transformIndexHtml: (html) => html.replaceAll('%SITE%', /^https:\/\/[\w.-]+$/.test(site) ? `${site}/` : './').replace(/%(NAME|TAGLINE|REVIVAL|SEMI|CONDUCTOR)%/g, (_, k: 'NAME') => brand[k]) }],
});
