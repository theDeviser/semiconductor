import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { sounding } from '../src/company';
import { Follower } from '../src/conduct/follower';
import { Gestures } from '../src/conduct/gestures';
import { Practice } from '../src/practice';
import { parseScore } from '../src/score';

// Things that puzzled the first test visitors. Each stays fixed.
const load = (id: string) => parseScore(JSON.parse(readFileSync(`public/scores/${id}.json`, 'utf8')));
const ids = readdirSync('public/scores').filter((f) => f !== 'index.json').map((f) => f.replace('.json', ''));

test('a camera too slow to catch the beats never brings the music to a stop while the arms still move', () => {
  const f = new Follower(load('ode')), g = new Gestures(); let held = 0;
  f.start(0);
  for (let t = 0; t < 60; t += 0.02) {
    // two or three pictures a second, of a person beating faster than that
    if (Math.floor(t * 2.6) !== Math.floor((t - 0.02) * 2.6)) { const y = Math.cos(t * 9.7); g.push({ t, left: { x: -1, y, seen: true }, right: { x: 1, y, seen: true }, crouch: 0, lean: 0 }); }
    f.moving = !!g.reading.moving; f.update(t);
    if (f.state === 'holding') held++;
  }
  expect(held).toBe(0); expect(f.pos).toBeGreaterThan(100);
});

test('someone who really stops is still waited for', () => {
  const f = new Follower(load('ode')), g = new Gestures(); f.start(0);
  for (let t = 0; t < 12; t += 1 / 30) { g.push({ t, left: { x: -1, y: 0, seen: true }, right: { x: 1, y: 0.02 * Math.sin(t * 20), seen: true }, crouch: 0, lean: 0 }); f.moving = !!g.reading.moving; f.update(t); }
  expect(f.state).toBe('holding');
});

test('after the last sound the evening ends, with no waiting in silence', () => {
  for (const id of ids) {
    const s = load(id), f = new Follower(s); let over = 0, waits = 0, was: number | null = null; f.start(0); f.pos = s.length - 12;
    // no more fermatas than those still ahead
    while (s.holds.length && s.holds[0].end < f.pos) s.holds.shift();
    let t = 0;
    for (; t < 60 && f.state !== 'ended'; t += 0.02) { f.moving = true; f.lastBeat = t; f.update(t); if (f.waitingAt !== null && was === null && f.pos > s.length - 0.02) waits++; was = f.waitingAt; if (f.waitingAt !== null && f.pos > s.length - 0.02) over += 0.02; }
    expect(f.state, id).toBe('ended'); expect(waits, id).toBeLessThan(2);
    const rings = s.parts.some((p) => p.notes.some((n) => n.d >= 0.9 && n.t + n.d >= s.length - 0.01));
    if (!rings) expect(over, id).toBeLessThan(0.3);
  }
});

test('the held chord in practice needs stillness, and comes back if it slips by', () => {
  const p = new Practice(load('ode'), 'camera', false), busy = { level: 0.5, aim: 0, pull: 0, raised: false, resting: false, moving: true };
  p.begin(0); let t = 0;
  while (p.lesson !== 'hold') { t += 0.05; p.update(t, 0.05, busy, new Follower(p.score), false); }
  expect(p.record.every((r) => r.how === 'let through')).toBe(true);
  const f = new Follower(p.last); f.mode = 'maestro'; f.start(t); f.pos = 2;
  for (const end = t + 3; t < end; t += 0.05) { f.update(t); p.update(t, 0.05, busy, f, false); }
  expect(p.words(t).done).toBe(false);
  for (const end = t + 2; t < end; t += 0.05) { f.update(t); p.update(t, 0.05, { ...busy, moving: false }, f, false); if (p.words(t).done) break; }
  expect(p.record.at(-1)).toMatchObject({ move: 'hold', how: 'done' });
  const g = new Follower(p.last); g.pos = 3; const q = new Practice(load('ode'), 'camera', false);
  expect(q.again(g)).toBe(false);
});

test('Ode to Joy: the violins rest at the start, and the hint knows it', () => {
  const s = load('ode');
  expect(sounding(s, ['high strings'], 40, 50)).toBe(false);
  expect(sounding(s, ['low strings'], 40, 50)).toBe(true);
  expect(sounding(s, ['high strings'], 195, 200)).toBe(true);
});
