import { REPO, SITE } from './site';

/**
 * Counting visits, only if a PostHog key is set in site.json. No cookies, no storage except the person's own
 * yes or no, no names, no pictures, no screen recording, and a new random number for every page load, so that two visits
 * can't be tied together. Their library isn't loaded, so nothing is gathered by itself: what is listed here is all there is.
 * The names with a $ are the ones that PostHog's own reports read, so several sites can share one project.
 */
const KEY = 'semiconductor.count';
/** What this site is called in the PostHog project that all of Vedansh's sites share. */
export const NAME = 'semiconductor.vedansh.cv';
type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const box = (): Box | null => { try { return localStorage; } catch { return null; } };
export const answer = (b = box()): string => { try { return b?.getItem(KEY) ?? ''; } catch { return ''; } };
export function decide(yes: boolean, b = box()): void { remember(yes, b); if (yes) tellArrival(); }
function remember(yes: boolean, b: Box | null): void { try { b?.setItem(KEY, yes ? 'yes' : 'no'); } catch { /* private window: ask nothing, send nothing */ } }
/** Do Not Track and Global Privacy Control count as a no. */
const refuses = (n: { doNotTrack?: string | null; globalPrivacyControl?: boolean }): boolean => n.doNotTrack === '1' || n.globalPrivacyControl === true;

export const on = !!SITE.posthog.key;
export const mayAsk = (said = answer(), nav = navigator as never): boolean => on && !said && !refuses(nav);
/** Nothing is counted without a yes. Only arrivals can be let through before it, by a switch in site.json that is off. */
export const may = (kind: 'arrival' | 'deed', said: string, nav: object, arrivals: boolean): boolean => !refuses(nav) && said !== 'no' && (said === 'yes' || (kind === 'arrival' && arrivals));

/** A random number that begins with the time, the kind PostHog wants for one visit (UUID version 7). */
export function visit(now = Date.now(), r = crypto.getRandomValues(new Uint8Array(10))): string {
  const t = now.toString(16).padStart(12, '0'), b = [...r].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${t.slice(0, 8)}-${t.slice(8)}-7${b.slice(1, 4)}-${(8 + (r[2] & 3)).toString(16)}${b.slice(5, 8)}-${b.slice(8, 20)}`;
}
/** Which site and which page, without anything that stands behind a ? or a # in the address. */
export const where = (u: URL | Location): Record<string, string> => ({ $host: u.hostname, $pathname: u.pathname, $current_url: `https://${u.hostname}${u.pathname}` });
/** The label on a link that we spread ourselves, like ?utm_source=instagram. Nothing else is read from the address, and nothing that looks like a person's mail. */
export function campaign(search: string): Record<string, string> {
  const q = new URLSearchParams(search), out: Record<string, string> = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) { const v = q.get(k)?.trim() ?? ''; if (/^[\w .+~-]{1,64}$/.test(v)) out[k] = v; }
  return out;
}

let who = '';
export function message(event: string, about: Record<string, string | number | boolean>, key: string, id: string): object {
  return { api_key: key, event, distinct_id: id, properties: { ...about, $session_id: id, $process_person_profile: false, $geoip_disable: true } };
}
function send(event: string, about: Record<string, string | number | boolean>): void {
  who ||= visit();
  void fetch(`${SITE.posthog.host}/i/v0/e/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(message(event, { site: NAME, ...where(location), ...about }, SITE.posthog.key, who)), keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => {});
}
/** Only the name of the website, never the page or what was searched for. */
export function cameFrom(referrer: string, here: string): string { try { const h = new URL(referrer).hostname; return h === here ? 'here' : h; } catch { return '$direct'; } }

/** What is known at the door. It waits here, in the open page and nowhere else, until somebody says yes. */
let door: Record<string, string> | null = null;
function tellArrival(): void {
  if (!door || !on || !may('arrival', answer(), navigator, SITE.posthog.countArrivals)) return;
  send('$pageview', door); door = null;
}
export function arrived(page: string): void {
  here = page;
  // the label goes with the arrival only. What is counted later carries the same number, so PostHog can tell which link brought it
  door = { page, $referring_domain: cameFrom(document.referrer, location.hostname), ...campaign(location.search), device: matchMedia('(pointer: coarse)').matches ? 'phone or tablet' : 'computer' };
  tellArrival();
  for (const type of ['click', 'auxclick']) document.addEventListener(type, (e) => { const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null; if (a && on && may('deed', answer(), navigator, false)) { const p = press(a.href, location.href, here, !!a.closest('main')); if (p) send(p.event, p.about); } }, true);
}
export function performed(about: { piece: string; place: string; players: number; way: string; friends: number; fun: string }): void {
  if (on && may('deed', answer(), navigator, true)) send('performed', about);
}

let here = '';
type Links = Pick<typeof SITE, 'sponsor' | 'coffee' | 'idea' | 'perform' | 'problem' | 'partner' | 'send'>;
/** Which of the few links we care about was pressed: giving, supporting, and the way back to vedansh.cv. Only its name is sent, never an address. */
export function press(href: string, at: string, page: string, inMain: boolean, s: Links = SITE): { event: string; about: Record<string, string> } | null {
  let u: URL, home: URL; try { u = new URL(href); home = new URL(at); } catch { return null; }
  const same = (x: string) => { try { return !!x && new URL(x).href === u.href; } catch { return false; } };
  const support = (link: string) => ({ event: 'support_click', about: { link, place: page } });
  for (const to of ['sponsor', 'coffee'] as const) if (same(s[to])) return { event: 'donate_click', about: { to, place: page } };
  if (/^(www\.)?vedansh\.cv$/.test(u.hostname)) return { event: 'vedansh_click', about: { place: page } };
  for (const [link, x] of [['idea', s.idea], ['partner', s.partner], ['problem', s.problem], ['performance', s.perform], ['film', s.send]] as const) if (same(x)) return support(link);
  const name = u.origin === home.origin ? (/\/(\w+)(?:\.html)?$/.exec(u.pathname)?.[1] ?? '') : '';
  if (name === 'support') return support('support page');
  if (page !== 'support' || !inMain) return null;
  return name ? support(name) : u.href.startsWith(REPO) ? support(u.pathname.endsWith('CONTRIBUTING.md') ? 'guide' : 'code') : null;
}
