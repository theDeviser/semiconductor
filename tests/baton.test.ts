import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { deeds, lists, MOST, prizes, share, together, TRIES } from '../src/baton';
import type { Turn } from '../src/baton';
import { Follower } from '../src/conduct/follower';
import { parseScore, writtenRate } from '../src/score';
import type { Moment } from '../src/take';

const ids = readdirSync('public/scores').filter((f) => f !== 'index.json').map((f) => f.replace('.json', ''));
const load = (id: string) => parseScore(JSON.parse(readFileSync(`public/scores/${id}.json`, 'utf8')));

test('every piece can be shared fairly among up to six friends, at the start of a bar', () => {
  for (const id of ids) for (let n = 1; n <= MOST; n++) {
    const s = load(id), c = share(s, n), secs = (a: number, b: number) => { let t = 0; for (let x = a; x < b; x += 0.25) t += 0.25 / writtenRate(s, x); return t; };
    expect(c.length, `${id} ${n}`).toBe(n + 1);
    const each = c.slice(1).map((b, i) => secs(c[i], b));
    expect(Math.min(...each), `${id} ${n}`).toBeGreaterThan(15); expect(Math.max(...each) / Math.min(...each), `${id} ${n}`).toBeLessThan(1.7);
    for (const x of c.slice(1, -1)) { expect(s.bars.some((b) => Math.abs(b.t - x) < 1e-6)).toBe(true); expect(s.holds.some((h) => x > h.t && x < h.end)).toBe(false); }
  }
});

test('the music rests at the change and goes on from the same place', () => {
  const s = load('ode'), f = new Follower(s); f.start(0);
  for (let t = 0; t < 10; t += 0.02) { f.lastBeat = t; f.update(t); }
  const at = f.pos; f.rest(); for (let t = 10; t < 40; t += 0.1) f.update(t);
  expect(f.pos).toBe(at); expect(f.state).toBe('waiting');
  f.beat(40, 40); for (let t = 40; t < 42; t += 0.02) f.update(t);
  expect(f.pos).toBeGreaterThan(at + 2); expect(f.pos).toBeLessThan(at + 8);
});

const s = load('carmen');
const play = (o: Partial<Record<'rate' | 'level' | 'aim' | 'pull', (k: number) => number>> & { sway?: number; first?: boolean }, t0 = 0) => {
  const m: Moment[] = [], b: { t: number }[] = [], r = writtenRate(s, 0);
  for (let t = 0; t < 30; t += 0.05) m.push({ t: t0 + t, frame: null, pos: t * r, rate: r * (o.rate?.(t / 30) ?? 1), limit: 999, state: 'playing', waitingAt: null, level: o.level?.(t / 30) ?? 0.5, aim: o.aim?.(t / 30) ?? 0, pull: o.pull?.(t / 30) ?? 0, key: 0, size: 2, next: 0 });
  for (let t = 0, i = 0; t < 30; i++) { b.push({ t: t0 + t }); t += 0.5 * (1 + (i % 2 ? 1 : -1) * (o.sway ?? 0.02)); }
  return deeds(m, b, s, { t0, t1: t0 + 30, first: o.first ?? false });
};

test('titles fit what people did, and nobody shares one or goes without', () => {
  const d = [play({ rate: (k) => 0.8 + k * 0.7 }), play({ level: () => 0.95 }), play({ level: () => 0.1 }), play({ aim: () => -0.8, pull: () => 0.9, sway: 0.2 }), play({ sway: 0.25 }), play({ sway: 0.25 })], p = prizes(d);
  expect(p[0].title).toBe('The Time Bender'); expect(p[1].title).toBe('The Thunderstorm'); expect(p[2].title).toBe('The Whisperer'); expect(p[3].title).toBe('The Violins’ Favourite');
  expect(new Set(p.map((x) => x.title)).size).toBe(6);
  const same = prizes(Array.from({ length: MOST }, () => play({}))); expect(new Set(same.map((x) => x.title)).size).toBe(MOST);
  for (const x of [...p, ...same]) expect(x.why).not.toMatch(/undefined|NaN/);
});

test('someone who hardly moved still gets a title, and no sums go wrong', () => {
  const d = deeds([], [], s, { t0: 0, t1: 0, first: true }); expect(d.steady).toBeNull(); expect(d.tried).toEqual([]);
  expect(prizes([d])[0].why).not.toMatch(/NaN|undefined/);
});

test('the lists put fun first, keep ties in order, and say how first timers count', () => {
  const t = (name: string, fun: number | null, d = play({})): Turn => ({ name, first: name === 'Mei', from: 0, to: 1, t0: 0, t1: 30, fun, deeds: d });
  const l = lists([t('Asha', 2), t('Vikram', 4, play({ level: (k) => k, rate: (k) => 0.7 + k * 0.6 })), t('Mei', 4)], [2, 2, 0]);
  expect(l.map((x) => x.head)).toEqual(['Had the most fun', 'Tried the most', 'Steadiest hands', 'The room’s choice']);
  expect(l[0].rows.map((r) => r.name)).toEqual(['Vikram', 'Mei', 'Asha']); expect(l[1].rows[0].name).toBe('Vikram'); expect(l[3].rows[0]).toMatchObject({ name: 'Mei', said: '2 votes', first: true }); expect(l[2].note).toMatch(/First timers/);
  expect(together(['Asha', 'Vikram', 'Mei'])).toBe('Asha, Vikram and Mei'); expect(TRIES.length).toBe(10);
});
