import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseScore, writtenRate } from '../src/score';
import { Follower } from '../src/conduct/follower';
import { Gestures } from '../src/conduct/gestures';
import { AutoConductor } from '../src/conduct/figure';
import type { Frame } from '../src/types';

const DIR = new URL('../public/scores/', import.meta.url);
const score = (id: string) => parseScore(JSON.parse(readFileSync(new URL(`${id}.json`, DIR), 'utf8')));
const ids = readdirSync(DIR).filter((f) => f !== 'index.json').map((f) => f.replace('.json', ''));

/** Runs a whole performance: figure -> gestures -> follower, at camera speed. */
function perform(id: string, speed = 1, wobble = 0, fps = 30, noise = 0) {
  const s = score(id), f = new Follower(s), g = new Gestures();
  g.latency = 0;
  let now = 0, beats = 0;
  g.onBeat = (at) => { beats++; f.beat(at, now); };
  const auto = new AutoConductor(s, f, speed, wobble);
  let back = 0, worst = 0, prev = 0, seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  const rates: number[] = [];
  for (; now < 900 && f.state !== 'ended'; now += 1 / 120) {
    if (Math.floor(now * fps) !== Math.floor((now - 1 / 120) * fps)) {
      const fr = auto.frame(now);
      for (const h of [fr.left, fr.right]) { h.x += rnd() * noise; h.y += rnd() * noise; }
      g.push(fr);
    }
    f.update(now);
    if (f.pos < prev - 1e-9) back++;
    worst = Math.max(worst, f.pos - prev);
    prev = f.pos;
    if (f.state === 'playing' && f.waitingAt === null) rates.push(f.rate / f.written);
  }
  rates.sort((a, b) => a - b);
  return { s, f, now, beats, back, worst, mid: rates[rates.length >> 1], low: rates[Math.floor(rates.length * 0.05)], high: rates[Math.floor(rates.length * 0.95)] };
}

const written = (id: string) => { const s = score(id); let t = 0; for (let p = 0; p < s.length; p += 0.05) t += 0.05 / writtenRate(s, p); return t; };

describe('every piece can be conducted from start to finish', () => {
  for (const id of ids) it(id, () => {
    const r = perform(id);
    expect(r.f.state).toBe('ended');
    expect(r.f.pos).toBeCloseTo(r.s.length, 1);
    expect(r.back).toBe(0);
    expect(r.worst).toBeLessThan(0.4);
    expect(r.mid).toBeGreaterThan(0.9);
    expect(r.mid).toBeLessThan(1.1);
    expect(r.now).toBeLessThan(written(id) * 1.3 + 12);
  });
});

describe('the orchestra follows', () => {
  it('goes faster when beaten faster', () => expect(perform('allegretto', 1.35).mid).toBeGreaterThan(1.2));
  it('goes slower when beaten slower', () => expect(perform('allegretto', 0.72).mid).toBeLessThan(0.82));
  it('survives a shaky beat and a noisy camera', () => {
    const r = perform('ode', 1, 0.15, 24, 0.02);
    expect(r.f.state).toBe('ended');
    expect(r.high - r.low).toBeLessThan(0.55);
  });
  it('slows down and waits when the conductor stops', () => {
    const f = new Follower(score('allegretto'));
    f.beat(0);
    let now = 0;
    for (let k = 1; k < 8; k++) { for (; now < k * 0.83; now += 0.01) f.update(now); f.beat(now); }
    for (; now < 20; now += 0.01) f.update(now);
    expect(f.state).toBe('holding');
    const at = f.pos;
    for (; now < 25; now += 0.01) f.update(now);
    expect(f.pos).toBe(at);
    f.beat(now);
    expect(f.state).toBe('playing');
  });
  it('holds the fermata of the Fifth until the next beat', () => {
    const s = score('beethoven5'), f = new Follower(s);
    f.mode = 'maestro';
    f.beat(0);
    let now = 0;
    for (; now < 5; now += 0.01) f.update(now);
    expect(f.waitingAt).not.toBeNull();
    const at = f.pos;
    f.beat(now);
    f.update(now + 0.05);
    expect(f.pos).toBeGreaterThan(at);
  });
  it('is not fooled by hands that only shake', () => {
    const g = new Gestures();
    let n = 0;
    g.onBeat = () => n++;
    for (let t = 0; t < 5; t += 1 / 30) {
      const j = 0.4 + Math.sin(t * 50) * 0.02;
      const f: Frame = { t, left: { x: -0.6, y: j, seen: true }, right: { x: 0.6, y: j, seen: true }, crouch: 0, lean: 0 };
      g.push(f);
    }
    expect(n).toBe(0);
    expect(g.reading.raised).toBe(true);
  });
  it('gets louder with bigger strokes and turns to the side you lean to', () => {
    const run = (size: number, x: number) => {
      const g = new Gestures();
      for (let t = 0; t < 5; t += 1 / 30) g.push({ t, left: { x: x - 0.5, y: Math.sin(t * 7) * size, seen: true }, right: { x: x + 0.5, y: Math.sin(t * 7) * size, seen: true }, crouch: 0, lean: 0 });
      return g.reading;
    };
    expect(run(0.9, 0).level).toBeGreaterThan(run(0.15, 0).level + 0.3);
    expect(run(0.5, -1).aim).toBeLessThan(-0.6);
    expect(run(0.5, 1).pull).toBeGreaterThan(0.6);
    expect(run(0.5, 0).pull).toBeLessThan(0.1);
  });
});
