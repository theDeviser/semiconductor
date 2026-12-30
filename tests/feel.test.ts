import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseScore } from '../src/score';
import { Follower } from '../src/conduct/follower';
import { Gestures } from '../src/conduct/gestures';
import type { Score } from '../src/types';

/**
 * People are not metronomes. Each of these is a kind of person we expect in front of the camera.
 * What we ask is what they would feel: the music keeps going, stays near their beat, and never lurches.
 */
const load = (id: string): Score => parseScore(JSON.parse(readFileSync(`public/scores/${id}.json`, 'utf8')));
const ids = readdirSync('public/scores').filter((f) => f !== 'index.json').map((f) => f.replace('.json', ''));
const dice = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

interface Person { speed: number; /** Beat to beat unevenness. */ sway: number; size: number; hands: 'both' | 'one' | 'mirrorless'; /** Camera noise, in shoulder widths. */ shake: number; fps: number; /** Chance that a frame is lost. */ lost: number; /** Freezes now and then. */ hesitant?: boolean; /** Speeds up or slows down over time. */ drift?: number }

function conduct(score: Score, p: Person, seconds: number, seed = 7) {
  const f = new Follower(score), g = new Gestures(), r = dice(seed), n = () => (r() + r() + r() - 1.5) * p.shake;
  g.latency = 0.05;
  const heard: number[] = [], given: number[] = [], rates: number[] = [], pos: number[] = [];
  g.onBeat = (t) => { heard.push(t); f.beat(t, now); };
  let now = 0, next = 1.6, prev = 1.0, gap = 0.6, frozen = 0, stalled = 0, worst = 0;
  for (; now < seconds && f.state !== 'ended'; now += 1 / p.fps) {
    const natural = score.pulse / f.written;
    if (now >= next) {
      given.push(next); prev = next;
      if (p.hesitant && r() < 0.05) frozen = now + 0.8 + r() * 0.7;
      gap = Math.max(0.24, (natural / (p.speed * (1 + (p.drift ?? 0) * (now / seconds)))) * (1 + (r() - 0.5) * 2 * p.sway));
      next = prev + gap + Math.max(0, frozen - now); frozen = 0;
    }
    const k = Math.max(0, Math.min(1, (now - prev) / (next - prev)));
    const y0 = k < 0.5 ? Math.sin(k * Math.PI) : 1 - (2 * k - 1) ** 2, y = now < 1 ? 0.5 : -0.3 + y0 * p.size;
    if (r() >= p.lost) g.push({ t: now, right: { x: 0.6 + n(), y: y + n(), seen: true }, left: { x: -0.6 + n(), y: p.hands === 'mirrorless' ? -0.7 + n() : y * 0.8 + n(), seen: p.hands !== 'one' }, crouch: n() * 0.2, lean: n() * 0.2 });
    const before = f.pos;
    f.update(now);
    expect(f.pos, 'never goes back').toBeGreaterThanOrEqual(before - 1e-9);
    if (now > 4 && f.state === 'playing' && f.waitingAt === null) { rates.push(f.rate / f.written); pos.push(f.pos); if (f.pos === before) stalled += 1 / p.fps; else { worst = Math.max(worst, stalled); stalled = 0; } }
  }
  const inPlay = given.filter((t) => t > 3 && t < now - 0.5), caught = inPlay.filter((t) => heard.some((h) => Math.abs(h - t) < 0.14)).length / (inPlay.length || 1);
  const extra = heard.filter((h) => h > 3 && !given.some((t) => Math.abs(h - t) < 0.2)).length / (heard.length || 1);
  const sorted = [...rates].sort((a, b) => a - b), at = (q: number) => sorted[Math.floor(q * (sorted.length - 1))] ?? 0;
  const jump = Math.max(0, ...rates.slice(1).map((x, i) => Math.abs(x - rates[i])));
  return { f, caught, extra, mid: at(0.5), low: at(0.05), high: at(0.95), jump, worst, moved: f.pos / score.length };
}

const base: Person = { speed: 1, sway: 0.03, size: 0.9, hands: 'both', shake: 0.015, fps: 30, lost: 0.01 };
const people: Record<string, Person> = {
  steady: base,
  'uneven beginner': { ...base, sway: 0.18, size: 0.7 },
  'very uneven beginner': { ...base, sway: 0.3, size: 0.8, shake: 0.02 },
  'shy and small': { ...base, size: 0.3, sway: 0.08 },
  'huge arms': { ...base, size: 1.9, sway: 0.08 },
  'one hand only': { ...base, hands: 'one', sway: 0.08 },
  'one hand beats, one rests': { ...base, hands: 'mirrorless', sway: 0.08 },
  hesitant: { ...base, hesitant: true, sway: 0.12 },
  rushing: { ...base, speed: 1.35, sway: 0.08 },
  'racing off': { ...base, speed: 1, drift: 0.6, sway: 0.06 },
  dragging: { ...base, speed: 0.72, sway: 0.08 },
  'poor webcam': { ...base, fps: 14, lost: 0.12, shake: 0.03, sway: 0.08 },
};

describe('all sorts of people', () => {
  for (const [who, p] of Object.entries(people)) it(who, () => {
    const bad: string[] = [];
    for (const id of ids) {
      const s = load(id), pulse = (s.bpm / s.pulse) * p.speed;
      if (pulse > 165 && p.fps < 20) continue; // too fast for that camera to see at all
      const r = conduct(s, p, 45);
      const line = `${id}: caught ${(r.caught * 100) | 0}% extra ${(r.extra * 100) | 0}% rate ${r.low.toFixed(2)}..${r.mid.toFixed(2)}..${r.high.toFixed(2)} jump ${r.jump.toFixed(2)} stall ${r.worst.toFixed(1)}`;
      const near = p.drift ? r.high > 1.15 : Math.abs(r.mid / p.speed ** 0.86 - 1) < 0.14;
      if (r.caught < 0.88 || r.extra > 0.08 || !near || r.jump > 0.22 || r.high - r.low > (p.drift ? 1 : 0.62)) bad.push(line);
    }
    expect(bad).toEqual([]);
  });
});
