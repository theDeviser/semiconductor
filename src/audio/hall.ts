/** Builds the sound of a room and of the people in it, from nothing but noise. */

function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
}

/**
 * Each place answers in its own way.
 *  wooden  clear and even
 *  golden  strong, early sound from the close side walls, then a long warm tail (about two seconds with people in)
 *  stone   almost no tail: the floor answers at once, then the rows of seats, one after another
 */
export type Echo = 'wooden' | 'golden' | 'stone';
export const ECHO: Record<Echo, { seconds: [number, number, number, number]; wet: number }> = {
  wooden: { seconds: [1.1, 1.5, 1.9, 2.3], wet: 1 },
  golden: { seconds: [1.5, 1.75, 2.0, 2.15], wet: 1.18 },
  stone: { seconds: [0.7, 0.8, 0.9, 1.0], wet: 0.62 },
};

/** A place as an impulse response: a few clear echoes, then a tail that darkens as it fades. */
export function hallResponse(ctx: BaseAudioContext, seconds: number, place: Echo = 'wooden'): AudioBuffer {
  const warm = place === 'golden' ? 1.35 : 1, tail = place === 'stone' ? 0.28 : 1;
  const sr = ctx.sampleRate, n = Math.floor(sr * seconds * 1.25);
  const buf = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c), r = rng(1234 + c * 777);
    let low = 0, mid = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const build = Math.min(1, t / 0.035);
      const x = r();
      // three bands with their own decay: bass lasts longest
      low += (x - low) * 0.035;
      mid += (x - mid) * 0.28;
      const hi = x - mid, md = mid - low;
      d[i] = tail * build * (low * 3.2 * warm * Math.exp((-6.9 * t) / (seconds * 1.15)) + md * 1.25 * Math.exp((-6.9 * t) / seconds) + hi * 0.42 * Math.exp((-6.9 * t) / (seconds * 0.45)));
    }
    if (place === 'stone') {
      // sound comes back from each row a little later than from the row before, and only its brighter part
      let was = 0;
      for (let row = 0; row < 38; row++) {
        const at = Math.floor(sr * (0.034 + row * 0.0052 + (c ? 0.0011 : 0))), g = 0.42 * Math.exp(-row / 13) * (0.7 + 0.3 * Math.abs(r()));
        for (let j = 0; j < 40 && at + j < n; j++) { const x = r() * Math.exp(-j / 9); d[at + j] += g * (x - was * 0.85); was = x; }
      }
    }
    const echoes = place === 'golden' ? (c ? [0.009, 0.017, 0.023, 0.031, 0.044, 0.058] : [0.012, 0.015, 0.027, 0.034, 0.041, 0.063]) : place === 'stone' ? [0.008, 0.0115] : c ? [0.013, 0.021, 0.034, 0.047, 0.061, 0.083] : [0.011, 0.024, 0.031, 0.052, 0.066, 0.079];
    echoes.forEach((t, k) => { const at = Math.floor(t * sr * (0.6 + seconds / 5)); for (let j = 0; j < 24; j++) if (at + j < n) d[at + j] += (k % 2 ? -1 : 1) * ((place === 'golden' ? 0.8 : 0.55) / (k + 1.5)) * Math.exp(-j / 6); });
  }
  let e = 0;
  for (let c = 0; c < 2; c++) for (const v of buf.getChannelData(c)) e += v * v;
  const k = 1 / Math.sqrt(e / 2);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) d[i] *= k; }
  return buf;
}

/** Applause: thousands of single claps, each with its own hands, place and pace. */
export function applause(ctx: BaseAudioContext, seconds: number, people: number): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, n, sr), L = buf.getChannelData(0), R = buf.getChannelData(1);
  const r = rng(99), u = () => (r() + 1) / 2;
  const claps: Float32Array[] = [];
  for (let k = 0; k < 28; k++) {
    // one clap is a short burst of noise ringing in cupped hands
    const len = Math.floor(sr * (0.018 + 0.03 * u())), c = new Float32Array(len);
    const f = 700 + 1700 * u(), q = 0.9 + 0.07 * u(), w = (2 * Math.PI * f) / sr;
    let y1 = 0, y2 = 0;
    for (let i = 0; i < len; i++) {
      const x = r() * Math.exp(-i / (sr * (0.0025 + 0.004 * u())));
      const y = x + 2 * q * Math.cos(w) * y1 - q * q * y2;
      y2 = y1; y1 = y; c[i] = y * Math.exp(-i / (len * 0.35));
    }
    claps.push(c);
  }
  for (let p = 0; p < people; p++) {
    const pan = u(), near = 0.15 + 0.85 * u() ** 3, pace = 0.2 + 0.13 * u();
    const from = 0.05 + 1.1 * u() ** 2, to = seconds - 2.8 * u() - 0.2, own = claps[Math.floor(u() * claps.length)];
    for (let t = from; t < to; t += pace * (0.9 + 0.2 * u())) {
      const at = Math.floor(t * sr), g = near * (0.7 + 0.3 * u()) * Math.min(1, (t - from) / 0.6 + 0.3) * Math.min(1, (seconds - t) / 2.2);
      for (let i = 0; i < own.length && at + i < n; i++) { L[at + i] += own[i] * g * (1 - pan); R[at + i] += own[i] * g * pan; }
    }
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  for (let i = 0; i < n; i++) { L[i] /= peak; R[i] /= peak; }
  return buf;
}
