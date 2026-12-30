import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseScore } from '../src/score';
import { Follower } from '../src/conduct/follower';
import { Practice } from '../src/practice';
import { RANGE } from '../src/audio/sampler';

const base = parseScore(JSON.parse(readFileSync('public/scores/ode.json', 'utf8')));
const r = (level: number, aim = 0, pull = 0) => ({ level, aim, pull, raised: false, resting: false });

describe('practice', () => {
  it('waits for the real gesture and then moves on', () => {
    const p = new Practice(base, 'camera', false), f = new Follower(p.score);
    p.begin(0);
    let t = 0;
    const run = (secs: number, x: ReturnType<typeof r>, beat = false) => { for (const end = t + secs; t < end; t += 0.05) { if (beat && Math.floor(t / 0.6) !== Math.floor((t - 0.05) / 0.6)) p.heard(t); p.update(t, 0.05, x, f, false); } };
    run(5, r(0.5)); expect(p.lesson).toBe('beat');
    run(6, r(0.5), true); expect(p.lesson).toBe('loud');
    run(4, r(0.5)); expect(p.lesson).toBe('loud');
    run(3, r(0.8)); expect(p.lesson).toBe('soft');
    run(3, r(0.2)); expect(p.lesson).toBe('left');
    run(3, r(0.5, 0.8, 0.9)); expect(p.lesson).toBe('left');
    run(3, r(0.5, -0.8, 0.9)); expect(p.lesson).toBe('right');
    run(3, r(0.5, 0.8, 0.9)); expect(p.lesson).toBe('hold');
  });
  it('lets someone who struggles move on anyway', () => {
    const p = new Practice(base, 'pointer', false), f = new Follower(p.score);
    p.begin(0);
    for (let t = 0; t < 200 && !p.over; t += 0.05) p.update(t, 0.05, r(0.5), f, false);
    expect(p.over).toBe(true);
  });
  it('writes music the players can reach, in every key', () => {
    for (const tonic of ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']) for (const mode of ['major', 'minor'] as const) {
      const p = new Practice({ ...base, tonic, mode }, 'keys', false);
      for (const s of [p.score, p.last]) for (const part of s.parts) for (const n of part.notes) { const [lo, hi] = (RANGE as any)[part.inst] ?? [0, 127]; expect(n.pitch, `${part.inst} in ${tonic} ${mode}`).toBeGreaterThanOrEqual(lo); expect(n.pitch).toBeLessThanOrEqual(hi); }
    }
  });
});
