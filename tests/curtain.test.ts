import { afterEach, expect, test, vi } from 'vitest';
import { troubleOf } from '../src/conduct/camera';
import { Curtain } from '../src/stage/curtain';
import { SOFT } from '../src/stage/stage';
import { Late, steady, within } from '../src/wait';

// A visitor on Windows 11 sat in front of a shut curtain, 2 January 2027. Nothing may hold it for ever.
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

test('the curtain opens on time however slowly the pictures come', () => {
  for (const [dt, atMost] of [[1 / 60, 3.1], [0.25, 3.3], [1, 10]]) {
    const c = new Curtain(); c.draw(false, 0.9); for (let i = 0; i < 200; i++) c.update(dt, 1.6);
    expect(c.shut).toBe(true);
    c.draw(true, 3); let t = 0; while (c.open < 1 && t < 60) { c.update(dt, 1.6); t += dt; }
    expect(t).toBeLessThan(atMost);
  }
});

test('a wait that never ends is ended', async () => {
  vi.useFakeTimers();
  const w = expect(within(new Promise(() => {}), 5, 'the camera')).rejects.toBeInstanceOf(Late);
  await vi.advanceTimersByTimeAsync(5001); await w;
  await expect(within(Promise.resolve(7), 5, 'x')).resolves.toBe(7);
});

test('a slow line is given time, a dead one is asked again', async () => {
  vi.useFakeTimers();
  let asked = 0;
  vi.stubGlobal('fetch', async () => {
    const dead = ++asked === 1; let n = 0;
    return new Response(new ReadableStream({ async pull(c) { if (dead) return new Promise(() => {}); await new Promise((r) => setTimeout(r, 9000)); if (n++ < 4) c.enqueue(new Uint8Array([n])); else c.close(); } }));
  });
  const got = steady('/a.bin'); await vi.advanceTimersByTimeAsync(90_000);
  expect([...new Uint8Array(await got)]).toEqual([1, 2, 3, 4]); // 45 seconds altogether, and never 12 without a byte
  expect(asked).toBe(2);
});

test('the camera’s troubles on Windows each get their own words', () => {
  const of = (name: string, message = '') => troubleOf(new DOMException(message, name));
  expect(of('NotAllowedError', 'Permission denied by system')).toBe('locked');
  expect(of('NotAllowedError', 'Permission denied')).toBe('blocked');
  expect(of('NotReadableError', 'Could not start video source')).toBe('busy');
  expect(of('NotFoundError')).toBe('missing');
});

test('a browser without a graphics card is recognised', () => {
  for (const r of ['ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)']) expect(SOFT.test(r)).toBe(true);
  for (const r of ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Direct3D11)', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2)']) expect(SOFT.test(r)).toBe(false);
});
