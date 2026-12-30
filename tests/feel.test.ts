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

interface Person { speed: number; /** Beat to beat unevenness. */ sway: number; size: number; hands: 'both' | 'one' | 'mirrorless'; /** Camera noise, in shoulder widths. */ shake: number; fps: number; /** Chance that a frame is lost. */ lost: number; /** Freezes now and then. */ hesitant?: boolean; /** Speeds up or slows down over time. */ drift?: number; /** How the arm travels between beats. */ path?: 'bounce' | 'sine' | 'four' | 'rebound' | 'circle' | 'lazy'; /** Seconds out of ten in which the hands leave the picture. */ away?: number; /** Stops for this long after 15 s. */ stop?: number }

/** Height of the hand (0 at the beat, 1 at the top) and its sideways place, k of the way to the next beat. */
function path(kind: Person['path'], k: number, i: number): [number, number] {
  const up = k < 0.5 ? Math.sin(k * Math.PI) : 1 - (2 * k - 1) ** 2;
  if (kind === 'sine') return [0.5 - 0.5 * Math.cos(2 * Math.PI * k), 0];
  if (kind === 'circle') return [0.5 - 0.5 * Math.cos(2 * Math.PI * k), 0.45 * Math.sin(2 * Math.PI * k)];
  if (kind === 'lazy') return [k < 0.35 ? k / 0.35 : k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4, 0];
  // the textbook four: down, left, right, up, with only the first beat right at the bottom
  if (kind === 'four') { const y = [0, 0.18, 0.14, 0.3], x = [0, -0.4, 0.5, 0.1], a = i & 3, b = (i + 1) & 3, h = [0.62, 0.5, 0.62, 1][a]; return [y[a] * (1 - k) + y[b] * k + (h - 0.1) * Math.sin(k * Math.PI), x[a] * (1 - k) + x[b] * k]; }
  // the hand bounces off the beat, hangs, and only then lifts for the next one
  if (kind === 'rebound') return [k < 0.35 ? 0.42 * Math.sin((k / 0.35) * Math.PI * 0.82) : k < 0.45 ? 0.23 : 0.23 + 0.77 * Math.sin(((k - 0.45) / 0.55) * Math.PI) ** 1 * (k < 0.725 ? 1 : 1) - (k > 0.725 ? 0.23 * ((k - 0.725) / 0.275) : 0), 0];
  return [up, 0];
}

function conduct(score: Score, p: Person, seconds: number, seed = 7, each: (now: number, f: Follower) => void = () => {}) {
  const f = new Follower(score), g = new Gestures(), r = dice(seed), n = () => (r() + r() + r() - 1.5) * p.shake;
  g.latency = 0.05;
  const heard: number[] = [], given: number[] = [], rates: number[] = [], pos: number[] = [];
  g.onBeat = (t, _, back) => { heard.push(t); f.beat(t, now, back); };
  let now = 0, next = 1.6, prev = 1.0, gap = 0.6, frozen = 0, beatNo = 0, stalled = 0, worst = 0;
  for (; now < seconds && f.state !== 'ended'; now += 1 / p.fps) {
    const natural = score.pulse / f.written;
    if (now >= next) {
      given.push(next); prev = next; beatNo++;
      if (p.hesitant && r() < 0.05) frozen = now + 0.8 + r() * 0.7;
      gap = Math.max(0.24, (natural / (p.speed * (1 + (p.drift ?? 0) * (now / seconds)))) * (1 + (r() - 0.5) * 2 * p.sway));
      if (p.stop && prev < 15 && prev + gap >= 15) frozen = now + p.stop;
      next = prev + gap + Math.max(0, frozen - now); frozen = 0;
    }
    const k = Math.max(0, Math.min(1, (now - prev) / (next - prev)));
    const [y0, dx] = path(p.path, k, beatNo - 1), y = now < 1 ? 0.5 : -0.3 + y0 * p.size;
    const out = p.away !== undefined && now > 5 && now % 10 < p.away;
    if (r() >= p.lost) g.push({ t: now, right: { x: 0.6 + dx + n(), y: y + n(), seen: !out }, left: { x: -0.6 - dx + n(), y: p.hands === 'mirrorless' ? -0.7 + n() : y * 0.8 + n(), seen: p.hands !== 'one' && !out }, crouch: n() * 0.2, lean: n() * 0.2 });
    const before = f.pos;
    f.update(now);
    each(now, f);
    expect(f.pos, 'never goes back').toBeGreaterThanOrEqual(before - 1e-9);
    if (now > 4 && f.state === 'playing' && f.waitingAt === null) { rates.push(f.rate / f.written); pos.push(f.pos); if (f.pos === before) stalled += 1 / p.fps; else { worst = Math.max(worst, stalled); stalled = 0; } }
  }
  // beats made out of the picture, or right after coming back, can't be seen
  const gone = (t: number) => p.away !== undefined && t > 5 && t % 10 < p.away + gap * 1.6;
  const inPlay = given.filter((t) => t > 3 && t < now - 0.5 && !gone(t)), caught = inPlay.filter((t) => heard.some((h) => Math.abs(h - t) < 0.14)).length / (inPlay.length || 1);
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
  'smooth waving': { ...base, path: 'sine', sway: 0.08 },
  circles: { ...base, path: 'circle', sway: 0.08 },
  'a trained four': { ...base, path: 'four', sway: 0.05 },
  'a trained four, small': { ...base, path: 'four', size: 0.5, sway: 0.05, shake: 0.02 },
  'bouncing baton': { ...base, path: 'rebound', size: 1.1, sway: 0.06 },
  'hangs at the top': { ...base, path: 'lazy', sway: 0.1 },
  'hands leave the picture': { ...base, away: 1.2, sway: 0.08 },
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

  it('stops dead, then goes on', () => {
    for (const id of ids) {
      let waited = false, after = 0, at = 0;
      const s = load(id);
      const { f } = conduct(s, { ...base, stop: 7 }, 34, 7, (now, f) => { if (now > 15 && f.state === 'holding') { waited = true; at = f.pos; } if (waited && f.state === 'playing') after = f.pos - at; });
      expect(waited, `${id} waits`).toBe(true);
      expect(after, `${id} goes on`).toBeGreaterThan(s.pulse * 4);
      expect(f.rate / f.written, `${id} back at speed`).toBeGreaterThan(0.85);
    }
  });
});
