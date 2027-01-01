import { describe, expect, it } from 'vitest';
import { cutting, SHORTEST } from '../src/edit';
import type { Style } from '../src/edit';
import { storyboard } from '../src/stage/film';

const STYLES: Style[] = ['concert', 'cinematic', 'quick'], beats = Array.from({ length: 400 }, (_, i) => 0.31 + i * 0.52);
describe('how a film is cut', () => {
  for (const style of STYLES) for (const [music, whole] of [[13, false], [32, true], [185, true]] as const) for (const me of [true, false]) it(`${style}, ${music} s, ${me ? 'with' : 'without'} you`, () => {
    const c = cutting(style, music, whole, me, beats);
    expect(c[0].at).toBe(0); expect(c.length).toBeGreaterThan(1);
    c.forEach((x, i) => { expect(x.secs).toBeGreaterThanOrEqual(SHORTEST - 1e-9); expect(x.at + x.secs).toBeCloseTo(c[i + 1]?.at ?? music); if (!me) expect(x.layout).toBe('stage'); });
    expect(c.slice(1).every((x) => beats.some((b) => Math.abs(b - x.at) < 1e-9))).toBe(true); // every cut lands on a beat
  });
  it('goes on without any beats', () => { for (const s of STYLES) expect(cutting(s, 13, false, true, []).length).toBeGreaterThan(1); });
  it('asks only for close-ups that the stage knows', () => {
    const seats = (['vn1', 'tpt', 'vc', 'timp', 'db'] as const).map((inst, i) => ({ inst, x: i, y: 0, z: -3 })) as never, known = storyboard(seats, 8, { pos: [0, 3, 10], look: [0, 3, -4], fov: 50 }).map((s) => s.name);
    for (const s of STYLES) for (const c of cutting(s, 185, true, true, beats)) if (c.shot) expect(known).toContain(c.shot);
  });
});
