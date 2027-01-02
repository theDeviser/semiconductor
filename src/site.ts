import raw from '../site.json';

/** The host's build settings, put in by vite.config.ts. They win over site.json. The key in that file counts only for Vedansh's own site:
 * anybody's copy counts nothing, unless they set a key of their own where it's built. */
const HOME = 'https://semiconductor.vedansh.cv';
declare const __COUNTING__: { key?: string; host?: string } | undefined;
export const built = (env: Record<string, string | undefined>): { key?: string; host?: string } => ({ key: env.POSTHOG_KEY?.trim() || (env.SITE_URL?.trim().replace(/\/+$/, '') === HOME ? undefined : ''), host: env.POSTHOG_HOST?.trim() || undefined });

/** The few things only the owner can fill in. They live in site.json, and whatever is empty doesn't show. */
export interface Settings { /** The page on GitHub Sponsors. */ sponsor: string; /** The page on Buy Me a Coffee. */ coffee: string; contact: string; /** Where offers to work together go. Empty: to the contact address. */ partners?: string; /** Whether ideas, performances and offers to work together may be sent to the contact address. */ lettersOpen: boolean; repositoryOpen: boolean; researchOpen: boolean; posthog: { key: string; host: string; countArrivals: boolean }; cloudflareCounts: boolean }
export const REPO = 'https://github.com/theDeviser/semiconductor';

const LETTER = `Link to my film:\nMy name, as I'd like it shown:\nWhat I conducted:\nMay you show my name, the piece and the link on the community page? (yes or no)\n\nIt's my own performance, and everyone you can recognise in it has agreed. I'm 18 or older, or a parent or guardian has agreed.\n`;

/** Reads the settings and drops anything that isn't what it should be, so that a typing mistake can't break the page or open a hole in it. */
export function settle(s: Settings): Settings & { idea: string; perform: string; partner: string; problem: string; give: boolean; send: string } {
  const web = (u: string) => (/^https:\/\/[\w.-]+\.[a-z]{2,}(\/[\w./?=&%#~+-]*)?$/i.test(u.trim()) ? u.trim() : '');
  const post = (a = '') => (/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(a.trim()) ? a.trim() : ''), contact = post(s.contact);
  const letters = s.lettersOpen === true ? contact : '';
  const host = web(s.posthog.host).replace(/\/+$/, ''), key = /^phc_\w{10,}$/.test(s.posthog.key.trim()) && /^https:\/\/[\w.-]+$/.test(host) ? s.posthog.key.trim() : '';
  const form = (t: string, subject: string) => (s.repositoryOpen === true ? `${REPO}/issues/new?template=${t}.yml` : letters ? `mailto:${letters}?subject=${encodeURIComponent(subject)}` : '');
  return {
    sponsor: web(s.sponsor), coffee: web(s.coffee), give: !!(web(s.sponsor) || web(s.coffee)), contact, lettersOpen: !!letters, repositoryOpen: s.repositoryOpen === true, researchOpen: s.researchOpen === true, posthog: { key, host: key ? host : '', countArrivals: !!key && s.posthog.countArrivals === true }, cloudflareCounts: s.cloudflareCounts === true,
    idea: form('idea', 'An idea for Semiconductor'), perform: form('performance', 'A performance for Semiconductor'), problem: form('problem', 'A problem with Semiconductor'), partner: letters ? `mailto:${post(s.partners) || letters}?subject=${encodeURIComponent('Working together on Semiconductor')}` : '',
    // the letter that somebody's film comes in, with the questions already in it
    send: letters ? `mailto:${letters}?subject=${encodeURIComponent('My performance on Semiconductor')}&body=${encodeURIComponent(LETTER)}` : '',
  };
}
/** What was set at the host goes before what's in the file. */
export const withBuilt = (s: Settings, b: { key?: string; host?: string } = {}): Settings => ({ ...s, posthog: { ...s.posthog, key: b.key ?? s.posthog.key, host: b.host ?? s.posthog.host } });
export const SITE = settle(withBuilt(raw, typeof __COUNTING__ === 'undefined' ? built(globalThis.process?.env ?? {}) : __COUNTING__));
export const SITE_LINKS: { id: string; text: string; href: string }[] = [
  { id: 'support', text: 'Support my work', href: 'support.html' },
  ...(SITE.idea ? [{ id: 'idea', text: 'Tell us what got in the way', href: SITE.idea }] : []),
];
