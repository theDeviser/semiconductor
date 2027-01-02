import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import raw from '../site.json';
import { cameFrom, campaign, may, message, press, visit, where } from '../src/count';
import { QUOTES, quoteFor } from '../src/note';
import { fill, FOUND, policy, robots, sitemap } from '../src/pages/shell';
import { built, settle, withBuilt } from '../src/site';
import type { Settings } from '../src/site';

const none: Settings = { sponsor: '', coffee: '', contact: '', lettersOpen: false, repositoryOpen: false, researchOpen: false, posthog: { key: '', host: 'https://eu.i.posthog.com', countArrivals: true }, cloudflareCounts: false };
const all: Settings = { ...none, sponsor: 'https://example.org/give', coffee: 'https://example.org/cup', contact: 'hello@example.org', lettersOpen: true, repositoryOpen: true, researchOpen: true, posthog: { ...none.posthog, key: 'phc_1234567890abcdef' }, cloudflareCounts: true };
const PAGES = ['index', 'support', 'community', 'next', 'privacy', 'score'], html = (p: string, s: Settings) => fill(readFileSync(`${p}.html`, 'utf8'), p, './', settle(s), []);

test('every page is complete with nothing filled in, and with everything filled in', () => {
  for (const s of [none, all]) for (const p of PAGES) { const h = html(p, s); expect(h, p).not.toMatch(/%[A-Z]+%|<!--(if|else|end)|undefined|href=""/); }
});
test('search engines may find every page but the score, and each page names one address', () => {
  const at = 'https://semiconductor.vedansh.cv/', on = (p: string, a = at) => fill(readFileSync(`${p}.html`, 'utf8'), p, a, settle(none), []);
  for (const p of Object.keys(FOUND)) { expect(on(p), p).not.toContain('noindex'); expect(on(p).match(/rel="canonical" href="([^"]*)"/)?.[1], p).toBe(at + FOUND[p]); expect(on(p, './')).not.toContain('canonical'); }
  expect(on('score')).toContain('noindex'); expect(on('score')).not.toContain('canonical'); expect(readFileSync('public/404.html', 'utf8')).toContain('noindex'); expect(readFileSync('public/_headers', 'utf8')).not.toMatch(/robots/i);
  expect(robots(at)).toContain(`Sitemap: ${at}sitemap.xml`); expect(sitemap(at).match(/<loc>/g)).toHaveLength(5); expect(sitemap(at)).not.toContain('score');
});
test('what is empty doesn’t show, and with no key nothing may leave the page', () => {
  expect(html('support', none)).not.toMatch(/Sponsor|coffee|mailto:|github\.com/); expect(html('support', all)).toContain('https://example.org/give');
  expect(html('community', none)).not.toContain('Send your link'); expect(html('community', all)).toContain('issues/new?template=performance.yml');
  expect(html('privacy', none)).toContain('The page itself counts nothing'); expect(html('privacy', none)).not.toContain('PostHog'); expect(html('privacy', all)).toContain('PostHog');
  for (const app of [true, false]) { expect(policy(settle(none), app)).not.toMatch(/https?:/); expect(policy(settle(all), app)).toContain('connect-src \'self\'' + (app ? ' data: blob:' : '') + ' https://eu.i.posthog.com'); }
});
test('films and offers can be emailed, each to its own address, and the button for support always leads somewhere', () => {
  const s = settle({ ...all, partners: 'together@example.org' });
  expect(s.send).toMatch(/^mailto:hello@example\.org\?subject=/); expect(s.partner).toMatch(/^mailto:together@example\.org\?/); expect(settle({ ...all, partners: 'not an address' }).partner).toMatch(/^mailto:hello@/);
  expect([settle(none).send, settle(none).partner]).toEqual(['', '']); expect(html('community', all)).toContain('Email me your link'); expect(html('support', all)).toContain('Send me your film'); expect(html('support', none)).toContain('Support my work');
  expect(press(s.send, 'https://semiconductor.vedansh.cv/support.html', 'support', true, s)).toEqual({ event: 'support_click', about: { link: 'film', place: 'support' } });
});
test('a slip in the settings switches a thing off instead of breaking the page', () => {
  const s = settle({ ...all, sponsor: 'javascript:alert(1)', contact: 'not an address', posthog: { key: 'phc_1234567890abcdef', host: "https://evil.example; script-src *", countArrivals: true } });
  expect([s.sponsor, s.contact, s.posthog.key, s.posthog.host]).toEqual(['', '', '', '']);
  expect(settle({ ...all, coffee: 'https://x.org/"onload=' }).coffee).toBe('');
});
test('the settings in the repository hold no work address and no secret', () => { expect(JSON.stringify(raw)).not.toMatch(/phx_|@(?!gmail\.com|vedansh\.cv)/i); expect(settle(raw as Settings)).toBeTruthy(); });
test('only approved links with a proper address are featured, and names can’t carry code', () => {
  const h = fill(readFileSync('community.html', 'utf8'), 'community', './', settle(none), [{ name: '<b>Asha</b>', piece: 'Spring', link: 'https://example.org/a', approved: '2027-01-02' }, { name: 'x', piece: 'y', link: 'javascript:1', approved: '' }]);
  expect(h).toContain('&lt;b&gt;Asha'); expect(h).not.toContain('javascript:'); expect(h).not.toContain('Nobody is on this wall');
});
test('counting: as it ships nothing goes out before a yes, not even an arrival', () => {
  expect((raw as Settings).posthog.countArrivals).toBe(false);
  for (const k of ['arrival', 'deed'] as const) { expect(may(k, '', {}, false)).toBe(false); expect(may(k, 'no', {}, false)).toBe(false); expect(may(k, 'yes', {}, false)).toBe(true); }
});
test('only giving, supporting and the way home are counted among the links, by name and never by address', () => {
  const s = settle(all), at = 'https://semiconductor.vedansh.cv/support.html', p = (h: string, page = 'support', main = true) => press(h, at, page, main, s);
  expect(p(s.sponsor)).toEqual({ event: 'donate_click', about: { to: 'sponsor', place: 'support' } }); expect(p(s.coffee)?.about.to).toBe('coffee'); expect(press(s.sponsor, at, 'support', true, settle(none))).toBeNull();
  expect(p('https://vedansh.cv/', 'the hall')).toEqual({ event: 'vedansh_click', about: { place: 'the hall' } }); expect(p('https://semiconductor.vedansh.cv/privacy.html', 'the hall')).toBeNull();
  expect(p('https://semiconductor.vedansh.cv/support.html', 'the hall')?.about).toEqual({ link: 'support page', place: 'the hall' });
  expect(p(s.idea)?.about.link).toBe('idea'); expect(p(s.partner)?.about.link).toBe('partner'); expect(p('https://semiconductor.vedansh.cv/community.html')?.about.link).toBe('community'); expect(p('https://semiconductor.vedansh.cv/community.html', 'support', false)).toBeNull();
  expect(p('https://github.com/theDeviser/semiconductor')?.about.link).toBe('code'); expect(p('https://example.org/elsewhere')).toBeNull(); expect(p('not an address')).toBeNull();
  expect(JSON.stringify([p(s.partner), p(s.idea), p(s.sponsor)])).not.toMatch(/https?:|@|mailto/);
});
test('counting: a no is a no, a browser’s no is a no, and what people did needs a yes', () => {
  expect(may('arrival', '', {}, true)).toBe(true); expect(may('arrival', '', {}, false)).toBe(false); expect(may('arrival', 'no', {}, true)).toBe(false);
  expect(may('deed', '', {}, true)).toBe(false); expect(may('deed', 'yes', {}, true)).toBe(true);
  for (const n of [{ doNotTrack: '1' }, { globalPrivacyControl: true }]) { expect(may('arrival', '', n, true)).toBe(false); expect(may('deed', 'yes', n, true)).toBe(false); }
  expect(cameFrom('https://news.example.org/item?id=1&q=me', 'here.org')).toBe('news.example.org'); expect(cameFrom('', 'here.org')).toBe('$direct');
  expect(message('arrived', { page: 'x' }, 'k', 'id')).toEqual({ api_key: 'k', event: 'arrived', distinct_id: 'id', properties: { page: 'x', $session_id: 'id', $process_person_profile: false, $geoip_disable: true } });
});
test('every piece has its own quotation, and every quotation has a source', () => {
  const ids = (JSON.parse(readFileSync('public/scores/index.json', 'utf8')) as { id: string }[]).map((p) => p.id);
  expect(Object.keys(QUOTES).sort()).toEqual([...ids].sort());
  for (const q of [...Object.values(QUOTES), quoteFor('own')]) { expect(q.source).toMatch(/^https:\/\//); expect(q.where.length).toBeGreaterThan(3); expect(q.words.split(' ').length).toBeLessThan(25); }
});
test('a key set where the site is built wins, and with none nothing is counted', () => {
  const env = { POSTHOG_KEY: ' phc_abcdefabcdef1234 ', POSTHOG_HOST: 'https://us.i.posthog.com/' };
  expect(settle(withBuilt(none, built(env))).posthog).toEqual({ key: 'phc_abcdefabcdef1234', host: 'https://us.i.posthog.com', countArrivals: true });
  expect(settle(withBuilt(none, built({ POSTHOG_KEY: 'phc_abcdefabcdef1234' }))).posthog.host).toBe('https://eu.i.posthog.com');
  for (const e of [{}, { POSTHOG_KEY: '' }, { POSTHOG_KEY: 'phx_a_private_key_by_mistake' }, { ...env, POSTHOG_HOST: 'https://x.org; script-src *' }]) expect(settle(withBuilt(none, built(e))).posthog.key).toBe('');
});
test('the key in the repository counts for our own site only, never for a copy', () => {
  const key = (env: Record<string, string>) => settle(withBuilt(raw as Settings, built(env))).posthog.key;
  for (const u of ['https://semiconductor.vedansh.cv', 'https://semiconductor.vedansh.cv/']) expect(key({ SITE_URL: u })).toMatch(/^phc_/);
  for (const e of [{}, { SITE_URL: '' }, { SITE_URL: 'https://copy.example.org' }, { SITE_URL: 'https://semiconductor.vedansh.cv.example.org' }]) expect(key(e as Record<string, string>)).toBe('');
});
test('the address gives away the site, the page and our own labels, and nothing else', () => {
  const u = new URL('https://semiconductor.vedansh.cv/?utm_source=instagram&utm_campaign=new%20year&name=Asha&utm_term=asha%40example.org&utm_content=' + 'x'.repeat(80) + '#Asha');
  expect(where(u)).toEqual({ $host: 'semiconductor.vedansh.cv', $pathname: '/', $current_url: 'https://semiconductor.vedansh.cv/' });
  expect(campaign(u.search)).toEqual({ utm_source: 'instagram', utm_campaign: 'new year' });
});
test('a visit has a number with the time in it, and never the same one twice', () => {
  const a = visit(1767225600000), b = visit(1767225600000); expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/); expect(parseInt(a.replace('-', '').slice(0, 12), 16)).toBe(1767225600000); expect(a).not.toBe(b);
});
