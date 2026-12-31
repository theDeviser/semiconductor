import { SITE } from './site';

/**
 * Counting visits, only if a PostHog key is set in site.json. No cookies, no storage except the person's own
 * yes or no, no names, no pictures, no screen recording, and a new random number for every page load, so that two visits
 * can't be tied together. Their library isn't loaded: one small message is all it takes.
 */
const KEY = 'semiconductor.count';
type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const box = (): Box | null => { try { return localStorage; } catch { return null; } };
export const answer = (b = box()): string => { try { return b?.getItem(KEY) ?? ''; } catch { return ''; } };
export function decide(yes: boolean, b = box()): void { try { b?.setItem(KEY, yes ? 'yes' : 'no'); } catch { /* private window: ask nothing, send nothing */ } }
/** Do Not Track and Global Privacy Control count as a no. */
const refuses = (n: { doNotTrack?: string | null; globalPrivacyControl?: boolean }): boolean => n.doNotTrack === '1' || n.globalPrivacyControl === true;

export const on = !!SITE.posthog.key;
export const mayAsk = (said = answer(), nav = navigator as never): boolean => on && !said && !refuses(nav);
/** Arrivals are counted unless somebody has said no. What people did is counted only after a yes. */
export const may = (kind: 'arrival' | 'performance', said: string, nav: object, arrivals: boolean): boolean => !refuses(nav) && said !== 'no' && (kind === 'performance' ? said === 'yes' : arrivals);

let who = '';
export function message(event: string, about: Record<string, string | number | boolean>, key: string, id: string): object {
  return { api_key: key, event, distinct_id: id, properties: { ...about, $process_person_profile: false, $geoip_disable: true } };
}
function send(event: string, about: Record<string, string | number | boolean>): void {
  who ||= crypto.randomUUID();
  void fetch(`${SITE.posthog.host}/i/v0/e/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(message(event, about, SITE.posthog.key, who)), keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => {});
}
/** Only the name of the website, never the page or what was searched for. */
export function cameFrom(referrer: string, here: string): string { try { const h = new URL(referrer).hostname; return h === here ? 'here' : h; } catch { return 'nowhere'; } }

export function arrived(page: string): void {
  if (!on || !may('arrival', answer(), navigator, SITE.posthog.countArrivals)) return;
  const from = cameFrom(document.referrer, location.hostname);
  send('arrived', { page, from, device: matchMedia('(pointer: coarse)').matches ? 'phone or tablet' : 'computer' });
}
export function performed(about: { piece: string; place: string; players: number; way: string; friends: number; fun: string }): void {
  if (on && may('performance', answer(), navigator, true)) send('performed', about);
}
