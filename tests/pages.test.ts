import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import raw from '../site.json';
import { cameFrom, may, message } from '../src/count';
import { QUOTES, quoteFor } from '../src/note';
import { fill, policy } from '../src/pages/shell';
import { settle } from '../src/site';
import type { Settings } from '../src/site';

const none: Settings = { donate: '', contact: '', lettersOpen: false, repositoryOpen: false, researchOpen: false, posthog: { key: '', host: 'https://eu.i.posthog.com', countArrivals: true }, cloudflareCounts: false };
const all: Settings = { ...none, donate: 'https://example.org/give', contact: 'hello@example.org', lettersOpen: true, repositoryOpen: true, researchOpen: true, posthog: { ...none.posthog, key: 'phc_1234567890abcdef' }, cloudflareCounts: true };
const PAGES = ['index', 'support', 'community', 'next', 'privacy', 'score'], html = (p: string, s: Settings) => fill(readFileSync(`${p}.html`, 'utf8'), p, './', settle(s), []);

test('every page is complete with nothing filled in, and with everything filled in', () => {
  for (const s of [none, all]) for (const p of PAGES) { const h = html(p, s); expect(h, p).not.toMatch(/%[A-Z]+%|<!--(if|else|end)|undefined|href=""/); expect(h, p).toContain('noindex'); }
});
test('what is empty doesn’t show, and with no key nothing may leave the page', () => {
  expect(html('support', none)).not.toMatch(/Donate|mailto:|github\.com/); expect(html('support', all)).toContain('https://example.org/give');
  expect(html('community', none)).not.toContain('Send your link'); expect(html('community', all)).toContain('issues/new?template=performance.yml');
  expect(html('privacy', none)).toContain('The page itself counts nothing'); expect(html('privacy', none)).not.toContain('PostHog'); expect(html('privacy', all)).toContain('PostHog');
  for (const app of [true, false]) { expect(policy(settle(none), app)).not.toMatch(/https?:/); expect(policy(settle(all), app)).toContain('connect-src \'self\'' + (app ? ' data: blob:' : '') + ' https://eu.i.posthog.com'); }
});
test('a slip in the settings switches a thing off instead of breaking the page', () => {
  const s = settle({ ...all, donate: 'javascript:alert(1)', contact: 'not an address', posthog: { key: 'phc_1234567890abcdef', host: "https://evil.example; script-src *", countArrivals: true } });
  expect([s.donate, s.contact, s.posthog.key, s.posthog.host]).toEqual(['', '', '', '']);
  expect(settle({ ...all, donate: 'https://x.org/"onload=' }).donate).toBe('');
});
test('the settings in the repository hold no work address and no secret', () => { expect(JSON.stringify(raw)).not.toMatch(/paytm/i); expect(settle(raw as Settings)).toBeTruthy(); });
test('only approved links with a proper address are featured, and names can’t carry code', () => {
  const h = fill(readFileSync('community.html', 'utf8'), 'community', './', settle(none), [{ name: '<b>Asha</b>', piece: 'Spring', link: 'https://example.org/a', approved: '2027-01-02' }, { name: 'x', piece: 'y', link: 'javascript:1', approved: '' }]);
  expect(h).toContain('&lt;b&gt;Asha'); expect(h).not.toContain('javascript:'); expect(h).not.toContain('Nobody is on this wall');
});
test('counting: a no is a no, a browser’s no is a no, and what people did needs a yes', () => {
  expect(may('arrival', '', {}, true)).toBe(true); expect(may('arrival', '', {}, false)).toBe(false); expect(may('arrival', 'no', {}, true)).toBe(false);
  expect(may('performance', '', {}, true)).toBe(false); expect(may('performance', 'yes', {}, true)).toBe(true);
  for (const n of [{ doNotTrack: '1' }, { globalPrivacyControl: true }]) { expect(may('arrival', '', n, true)).toBe(false); expect(may('performance', 'yes', n, true)).toBe(false); }
  expect(cameFrom('https://news.example.org/item?id=1&q=me', 'here.org')).toBe('news.example.org'); expect(cameFrom('', 'here.org')).toBe('nowhere');
  expect(message('arrived', { page: 'x' }, 'k', 'id')).toEqual({ api_key: 'k', event: 'arrived', distinct_id: 'id', properties: { page: 'x', $process_person_profile: false, $geoip_disable: true } });
});
test('every piece has its own quotation, and every quotation has a source', () => {
  const ids = (JSON.parse(readFileSync('public/scores/index.json', 'utf8')) as { id: string }[]).map((p) => p.id);
  expect(Object.keys(QUOTES).sort()).toEqual([...ids].sort());
  for (const q of [...Object.values(QUOTES), quoteFor('own')]) { expect(q.source).toMatch(/^https:\/\//); expect(q.where.length).toBeGreaterThan(3); expect(q.words.split(' ').length).toBeLessThan(25); }
});
