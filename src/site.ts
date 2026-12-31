import raw from '../site.json';

/** The few things only the owner can fill in. They live in site.json, and whatever is empty doesn't show. */
export interface Settings { donate: string; contact: string; /** Whether ideas, performances and offers to work together may be sent to the contact address. */ lettersOpen: boolean; repositoryOpen: boolean; researchOpen: boolean; posthog: { key: string; host: string; countArrivals: boolean }; cloudflareCounts: boolean }
export const REPO = 'https://github.com/theDeviser/semiconductor';

/** Reads the settings and drops anything that isn't what it should be, so that a typing mistake can't break the page or open a hole in it. */
export function settle(s: Settings): Settings & { idea: string; perform: string; partner: string; problem: string } {
  const web = (u: string) => (/^https:\/\/[\w.-]+\.[a-z]{2,}(\/[\w./?=&%#~+-]*)?$/i.test(u.trim()) ? u.trim() : '');
  const contact = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(s.contact.trim()) ? s.contact.trim() : '';
  const letters = s.lettersOpen === true ? contact : '';
  const host = web(s.posthog.host).replace(/\/+$/, ''), key = /^phc_\w{10,}$/.test(s.posthog.key.trim()) && /^https:\/\/[\w.-]+$/.test(host) ? s.posthog.key.trim() : '';
  const form = (t: string, subject: string) => (s.repositoryOpen === true ? `${REPO}/issues/new?template=${t}.yml` : letters ? `mailto:${letters}?subject=${encodeURIComponent(subject)}` : '');
  return {
    donate: web(s.donate), contact, lettersOpen: !!letters, repositoryOpen: s.repositoryOpen === true, researchOpen: s.researchOpen === true, posthog: { key, host: key ? host : '', countArrivals: !!key && s.posthog.countArrivals === true }, cloudflareCounts: s.cloudflareCounts === true,
    idea: form('idea', 'An idea for Semiconductor'), perform: form('performance', 'A performance for Semiconductor'), problem: form('problem', 'A problem with Semiconductor'), partner: letters ? `mailto:${letters}?subject=${encodeURIComponent('Working together on Semiconductor')}` : '',
  };
}
export const SITE = settle(raw);
export const SITE_LINKS: { id: string; text: string; href: string }[] = [
  { id: 'support', text: 'Support these experiments', href: 'support.html' },
  ...(SITE.idea ? [{ id: 'idea', text: 'Tell us what got in the way', href: SITE.idea }] : []),
];
