import { describe, expect, it } from 'vitest';
import { Gaze } from '../src/conduct/gaze';

/** A head turned and tilted by so many degrees to your right, seen in a mirror, 0.1 wide from ear to ear. */
function head(turn: number, tilt: number, size = 0.1) {
  const a = (turn * Math.PI) / 180, b = (tilt * Math.PI) / 180;
  const at = (x: number, z: number, y = 0) => { const u = x * Math.cos(a) + z * Math.sin(a); return { x: 0.5 + u * Math.cos(b) + y * Math.sin(b), y: 0.5 - u * Math.sin(b) + y * Math.cos(b), sure: 1 }; };
  const pair = (x: number, z: number): [ReturnType<typeof at>, ReturnType<typeof at>] => [at(-x, z), at(x, z)];
  return [at(0, size * 0.65, -size * 0.1), pair(size / 2, 0), pair(size * 0.3, size * 0.45)] as const;
}
function look(g: Gaze, t: number, secs: number, turn: number, tilt = 0, size = 0.1): number {
  for (let i = 0; i < secs * 30; i++) g.push(...head(turn, tilt, size), (t += 1 / 30));
  return t;
}

describe('looking to one side', () => {
  it('follows a turn of the head, to the side it turns to', () => { const g = new Gaze(); let t = look(g, 1, 3, 0); t = look(g, t, 1, -28); expect(g.value).toBeLessThan(-0.9); t = look(g, t, 1, 0); expect(Math.abs(g.value)).toBeLessThan(0.03); look(g, t, 1, 28); expect(g.value).toBeGreaterThan(0.9); });
  it('follows a tilt of the head too', () => { const g = new Gaze(); let t = look(g, 1, 3, 0); t = look(g, t, 1, 0, -32); expect(g.value).toBeLessThan(-0.9); look(g, t, 1.5, 0, 32); expect(g.value).toBeGreaterThan(0.9); });
  it('takes no notice of small movements', () => { const g = new Gaze(); const t = look(g, 1, 3, 0); look(g, t, 2, 5, 3); expect(g.value).toBe(0); });
  it('learns where straight ahead is for somebody beside their camera', () => { const g = new Gaze(); const t = look(g, 1, 3, 17); expect(Math.abs(g.value)).toBeLessThan(0.05); look(g, t, 1, -11); expect(g.value).toBeLessThan(-0.8); });
  it('stays on the side however far the head turns', () => { const g = new Gaze(); const t = look(g, 1, 3, 0); look(g, t, 1, 85); expect(g.value).toBeGreaterThan(0.9); });
  it('isn’t thrown by one wild reading', () => { const g = new Gaze(); let t = look(g, 1, 3, 0); g.push(...head(-60, 0), (t += 1 / 30)); look(g, t, 0.1, 0); expect(Math.abs(g.value)).toBeLessThan(0.02); });
  it('comes back to the middle when the face is hidden', () => { const g = new Gaze(); let t = look(g, 1, 3, 0); t = look(g, t, 1, 28); const [n, ears, eyes] = head(28, 0); for (let i = 0; i < 60; i++) g.push({ ...n, sure: 0 }, ears, eyes, (t += 1 / 30)); expect(Math.abs(g.value)).toBeLessThan(0.02); });
  it('doesn’t mind somebody stepping closer', () => { const g = new Gaze(); let t = look(g, 1, 3, 0); t = look(g, t, 5, 0, 0, 0.16); look(g, t, 1, -28, 0, 0.16); expect(g.value).toBeLessThan(-0.9); });
});
