import { CONDUCTOR, NAME, REVIVAL, SEMI, TAGLINE } from '../brand';
import { REPO, SITE } from '../site';
import type { settle } from '../site';
import { BOX, HEART } from '../ui/heart';
import featured from './featured.json';

/** What the building step puts into the pages: the head, the way around, and only those parts that are ready to be shown. */
type Site = ReturnType<typeof settle>;
export interface Featured { name: string; piece: string; link: string; approved: string }
const PAGES: [string, string][] = [['support', 'Support'], ['community', 'Community'], ['next', 'What comes next'], ['privacy', 'Privacy']];
const safe = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Everything a page may load or talk to. Only a counter that has been switched on adds an address. */
export function policy(s: Site, app: boolean): string {
  const count = s.posthog.host ? ` ${s.posthog.host}` : '', cf = s.cloudflareCounts;
  return [`default-src 'self'`, `script-src 'self'${app ? " 'wasm-unsafe-eval' blob:" : ''}${cf ? ' https://static.cloudflareinsights.com' : ''}`, ...(app ? [`worker-src 'self' blob:`] : []), `connect-src 'self'${app ? ' data: blob:' : ''}${count}${cf ? ' https://cloudflareinsights.com' : ''}`,
    `img-src 'self' data:${app ? ' blob:' : ''}`, ...(app ? [`media-src 'self' blob: mediastream:`] : []), `font-src 'self' data:`, `style-src 'self' 'unsafe-inline'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'none'`].join('; ');
}

const LOGO = `<picture><source media="(prefers-reduced-motion: reduce)" srcset="./logo/still.svg" /><img src="./logo/baton.svg" alt="${NAME}" width="5073" height="810" /></picture>`;
const nav = (here: string) => `<header><a class="home" href="./">${LOGO}</a><nav aria-label="Pages"><a href="./">The hall</a>${PAGES.map(([id, t]) => `<a href="./${id}.html"${id === here ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav></header>`;
const foot = `<footer><p>${safe(REVIVAL)}. Google didn’t make it and has no part in it.</p><p><a class="go" href="./">Take the podium</a></p></footer>`;

const show = (list: Featured[]) => list.filter((f) => /^https:\/\/[\w.-]+\.[a-z]{2,}\//i.test(f.link)).map((f) => `<li><a href="${safe(f.link)}" target="_blank" rel="noopener noreferrer"><b dir="auto">${safe(f.name)}</b><span dir="auto">${safe(f.piece)}</span></a></li>`).join('');

/** The pages meant to be found, by the short address that the host sends people to. The score only makes sense beside a performance. */
export const FOUND: Record<string, string> = { index: '', support: 'support', community: 'community', next: 'next', privacy: 'privacy' };
/** The site answers at more than one address, so each page says which one counts. */
const canonical = (page: string, address: string) => (page in FOUND && address.startsWith('https://') ? `  <link rel="canonical" href="${address}${FOUND[page]}" />\n</head>` : '</head>');
export const robots = (address: string) => `User-agent: *\nAllow: /\n\nSitemap: ${address}sitemap.xml\n`;
export const sitemap = (address: string) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.values(FOUND).map((p) => `  <url><loc>${address}${p}</loc></url>\n`).join('')}</urlset>\n`;

/** `<!--if donate-->…<!--else-->…<!--end-->` keeps one side. */
export function fill(html: string, page: string, address: string, s: Site = SITE, list: Featured[] = featured): string {
  const is: Record<string, boolean> = { give: s.give, sponsor: !!s.sponsor, coffee: !!s.coffee, contact: !!s.contact, partner: !!s.partner, code: s.repositoryOpen, research: s.researchOpen, forms: !!s.perform, send: !!s.send, counting: !!s.posthog.key, arrivals: s.posthog.countArrivals, hostcounts: s.cloudflareCounts, featured: !!show(list), quiet: !s.posthog.key && !s.cloudflareCounts };
  const words: Record<string, string> = { SITE: address, NAME, TAGLINE, REVIVAL, SEMI, CONDUCTOR, REPO, SPONSOR: safe(s.sponsor), COFFEE: safe(s.coffee), HEART: `<svg class="heart" viewBox="${BOX}" shape-rendering="crispEdges" aria-hidden="true"><path d="${HEART}"/></svg>`, CONTACT: safe(s.contact), IDEA: safe(s.idea), PERFORM: safe(s.perform), PROBLEM: safe(s.problem), PARTNER: safe(s.partner), SEND: safe(s.send), FEATURED: show(list), NAV: nav(page), FOOT: foot, WHERE: /\/\/us\./.test(s.posthog.host) ? ', on computers in the United States' : /\/\/eu\./.test(s.posthog.host) ? ', on computers in Europe' : '', POLICY: policy(s, page === 'index') };
  let out = html, was = '';
  while (was !== out) { was = out; out = out.replace(/<!--if (\w+)-->((?:(?!<!--if )[\s\S])*?)<!--end-->/g, (_, k: string, body: string) => { if (!(k in is)) throw new Error(`No such condition: ${k}`); const [yes, no = ''] = body.split('<!--else-->'); return is[k] ? yes : no; }); }
  return out.replace(/%([A-Z]+)%/g, (all, k: string) => words[k] ?? all).replace('</head>', () => canonical(page, address));
}
