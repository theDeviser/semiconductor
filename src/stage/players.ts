import type { Inst, SizeId } from '../types';
import { SEATS } from '../audio/orchestra';

/** Draws every musician as a handful of glowing lines. All shapes are our own. Metres, seated, facing +z. */

export type P3 = [number, number, number];
export interface Stroke { pts: P3[]; /** Moves with the bow, slide or stick. */ move?: P3; weight?: number }
export interface Seat { inst: Inst; desk: number; x: number; y: number; z: number; turn: number; id: string }

export const COLOR: Record<Inst, number> = {
  vn1: 0xffc163, vn2: 0xffa04f, svn: 0xffe2a6, va: 0xff7f5c, vc: 0xf4587a, db: 0xb65be0,
  fl: 0x9df7dc, picc: 0xc8ffee, ob: 0x66e6b8, cl: 0x4fc9e8, bn: 0x5a97f5,
  hn: 0xffe58f, tpt: 0xfff2c4, tbn: 0xffd66b, tba: 0xf2b84a,
  timp: 0xb9a4ff, cym: 0xe4dcff, bd: 0x9a86f0, tri: 0xf0eaff, harp: 0xffbfe0, hpsi: 0xffd9a8,
};

const ring = (c: P3, r: number, n = 14, u: P3 = [1, 0, 0], v: P3 = [0, 1, 0], squash = 1, a0 = 0, a1 = Math.PI * 2): P3[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n, x = Math.cos(a) * r, y = Math.sin(a) * r * squash;
    return [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y, c[2] + u[2] * x + v[2] * y];
  });

/** The waisted outline of a violin, laid along an axis. */
function fiddle(from: P3, to: P3, side: P3, body: number, wide: number): Stroke[] {
  const d: P3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const at = (s: number, w: number): P3 => [from[0] + d[0] * s + side[0] * w, from[1] + d[1] * s + side[1] * w, from[2] + d[2] * s + side[2] * w];
  const w = (k: number) => wide * Math.sin(Math.PI * Math.min(1, Math.max(0, k))) ** 0.55 * (1 - 0.34 * Math.exp(-(((k - 0.52) / 0.13) ** 2))) * (1.06 - 0.24 * k);
  const L: P3[] = [], R: P3[] = [];
  for (let i = 0; i <= 18; i++) { const k = i / 18; L.push(at(k * body, w(k))); R.push(at(k * body, -w(k))); }
  return [{ pts: L }, { pts: R }, { pts: [at(body * 0.2, 0), at(1, 0)] }, { pts: ring(at(1, 0), 0.02, 6, side, d) }];
}

const person = (standing: boolean, lift = standing ? 0.3 : 0): Stroke[] => {
  const h = (y: number) => y + lift;
  const legs: Stroke[] = standing
    ? [{ pts: [[-0.12, h(0.56), 0], [-0.14, 0.02, 0.02]], weight: 0.5 }, { pts: [[0.12, h(0.56), 0], [0.14, 0.02, 0.02]], weight: 0.5 }]
    : [{ pts: [[-0.12, 0.52, 0], [-0.17, 0.52, 0.4], [-0.17, 0.03, 0.4]], weight: 0.5 }, { pts: [[0.12, 0.52, 0], [0.17, 0.52, 0.4], [0.17, 0.03, 0.4]], weight: 0.5 }];
  return [
    { pts: ring([0, h(1.31), 0.02], 0.098, 16, [1, 0, 0], [0, 1, 0.1], 1.22), weight: 1.2 },
    { pts: [[-0.05, h(1.19), 0], [-0.2, h(1.12), 0], [-0.17, h(0.85), 0.01], [-0.13, h(0.54), 0]] },
    { pts: [[0.05, h(1.19), 0], [0.2, h(1.12), 0], [0.17, h(0.85), 0.01], [0.13, h(0.54), 0]] },
    ...legs,
  ];
};
const arm = (side: 1 | -1, elbow: P3, hand: P3, lift = 0, move?: P3): Stroke => ({ pts: [[0.2 * side, 1.12 + lift, 0], elbow, hand], move: move && [move[0] * 0.5, move[1] * 0.5, move[2] * 0.5], weight: 0.8 });

export function drawPlayer(inst: Inst): Stroke[] {
  switch (inst) {
    case 'vn1': case 'vn2': case 'svn': case 'va': {
      const up = inst === 'svn' ? 0.3 : 0, k = inst === 'va' ? 1.13 : 1;
      const from: P3 = [0.07, 1.16 + up, 0.07], to: P3 = [0.07 + 0.36 * k, 1.13 + up, 0.07 + 0.38 * k];
      const bow: P3 = [0.62, 0.05, -0.5];
      const c: P3 = [0.2, 1.19 + up, 0.2];
      return [
        ...person(inst === 'svn'), ...fiddle(from, to, [0.7, 0, -0.7], 0.6, 0.088 * k),
        { pts: [[c[0] - bow[0] * 0.62, c[1] - 0.05, c[2] - bow[2] * 0.62], [c[0] + bow[0] * 0.42, c[1] + 0.03, c[2] + bow[2] * 0.42]], move: [bow[0] * 0.3, bow[1] * 0.3, bow[2] * 0.3], weight: 1.5 },
        arm(1, [0.36, 0.98 + up, 0.16], [to[0] - 0.05, to[1] - 0.04, to[2] - 0.05], up),
        arm(-1, [-0.36, 0.98 + up, 0.24], [c[0] - bow[0] * 0.62, c[1] - 0.06, c[2] - bow[2] * 0.62], up, [bow[0] * 0.3, 0, bow[2] * 0.3]),
      ];
    }
    case 'vc': case 'db': {
      const big = inst === 'db', s = big ? 1.42 : 1, up = big ? 0.3 : 0;
      const from: P3 = [0.02, 0.2, big ? 0.36 : 0.44], to: P3 = [0.09, 0.2 + 1.12 * s, big ? 0.16 : 0.14];
      const y = big ? 0.82 : 0.56, z = big ? 0.46 : 0.5;
      return [
        ...person(big), ...fiddle(from, to, [1, 0, 0], 0.62, 0.215 * (big ? 1.32 : 1)),
        { pts: [[0.02, 0.2, from[2]], [0.01, 0.02, from[2] + 0.06]], weight: 0.6 },
        { pts: [[-0.44, y, z], [0.34, y + 0.03, z]], move: [0.24, 0, 0], weight: 1.5 },
        arm(1, [0.33, 1.0 + up, 0.12], [0.1, 1.12 + up * 1.1, 0.2], up),
        arm(-1, [-0.42, 0.84 + up * 0.7, 0.18], [-0.44, y, z], up, [0.24, 0, 0]),
      ];
    }
    case 'fl': case 'picc': {
      const l = inst === 'picc' ? 0.34 : 0.66;
      return [...person(false), { pts: [[0.07, 1.25, 0.13], [0.07 - l, 1.2, 0.15]], weight: 2 }, arm(1, [0.3, 1.0, 0.22], [-0.05, 1.23, 0.16]), arm(-1, [-0.38, 1.0, 0.12], [0.07 - l * 0.7, 1.2, 0.16])];
    }
    case 'ob': case 'cl': {
      const b: P3 = inst === 'cl' ? [0, 0.72, 0.42] : [0, 0.8, 0.46];
      return [...person(false), { pts: [[0, 1.24, 0.13], b], weight: 2 }, { pts: ring(b, 0.04, 8, [1, 0, 0], [0, 0.4, 0.9]) }, arm(1, [0.32, 0.88, 0.14], [0.02, 1.05, 0.26]), arm(-1, [-0.32, 0.8, 0.16], [-0.02, 0.88, 0.36])];
    }
    case 'bn':
      return [...person(false), { pts: [[-0.2, 0.42, 0.18], [0.16, 1.62, 0.12]], weight: 2 }, { pts: [[0.05, 1.2, 0.2], [0, 1.25, 0.12]] }, arm(1, [0.36, 0.98, 0.14], [0.08, 1.12, 0.18]), arm(-1, [-0.36, 0.82, 0.1], [-0.1, 0.72, 0.2])];
    case 'hn': {
      const c: P3 = [-0.12, 0.84, 0.24];
      return [...person(false), { pts: ring(c, 0.15, 22, [1, 0, 0.3], [0, 1, 0]), weight: 1.4 }, { pts: ring(c, 0.11, 16, [1, 0, 0.3], [0, 1, 0]) }, { pts: ring([-0.3, 0.68, 0.12], 0.15, 18, [0.7, 0, -0.7], [0, 1, 0]), weight: 1.4 }, { pts: [[0.02, 0.92, 0.27], [0, 1.24, 0.13]] }, arm(1, [0.34, 0.86, 0.14], [0.0, 0.88, 0.28]), arm(-1, [-0.38, 0.82, 0.02], [-0.3, 0.7, 0.12])];
    }
    case 'tpt':
      return [...person(false), { pts: [[0, 1.24, 0.12], [0, 1.22, 0.62]], weight: 1.8 }, { pts: [[0, 1.15, 0.28], [0, 1.15, 0.48], [0, 1.22, 0.5]] }, { pts: ring([0, 1.22, 0.63], 0.07, 12), weight: 1.6 }, arm(1, [0.3, 0.98, 0.2], [0.04, 1.18, 0.36]), arm(-1, [-0.3, 0.98, 0.2], [-0.04, 1.2, 0.36])];
    case 'tbn':
      return [...person(false), { pts: [[0.05, 1.22, 0.0], [0.05, 1.24, 0.5]] }, { pts: ring([0.06, 1.24, 0.52], 0.11, 14), weight: 1.6 }, { pts: [[-0.04, 1.2, 0.14], [-0.04, 1.15, 0.86], [-0.07, 1.12, 0.86], [-0.05, 1.17, 0.2]], move: [0, -0.01, 0.2], weight: 1.6 }, arm(1, [0.3, 1.0, 0.16], [0.03, 1.18, 0.2]), arm(-1, [-0.32, 1.0, 0.24], [-0.05, 1.16, 0.55], 0, [0, 0, 0.2])];
    case 'tba':
      return [...person(false), { pts: ring([0, 0.86, 0.26], 0.27, 24, [1, 0, 0], [0, 1.25, 0]), weight: 1.4 }, { pts: ring([0, 0.84, 0.28], 0.17, 18, [1, 0, 0], [0, 1.3, 0]) }, { pts: ring([0.2, 1.5, 0.16], 0.22, 22, [1, 0, 0], [0, 0.35, 0.9]), weight: 1.8 }, arm(1, [0.38, 0.86, 0.12], [0.22, 0.86, 0.32]), arm(-1, [-0.36, 0.84, 0.14], [-0.1, 0.92, 0.38])];
    case 'timp': {
      const out: Stroke[] = [...person(true)];
      [-0.92, -0.33, 0.33, 0.92].forEach((x, i) => {
        const z = 0.52 - Math.abs(x) * 0.28, r = i === 0 || i === 3 ? 0.36 : 0.31;
        out.push({ pts: ring([x, 0.84, z], r, 28, [1, 0, 0], [0, 0, 1]), weight: 1.5 }, { pts: ring([x, 0.84, z], r, 14, [1, 0, 0], [0, -1, 0], 1.1, 0, Math.PI) });
      });
      out.push({ pts: [[-0.3, 1.22, 0.24], [-0.36, 0.98, 0.52]], move: [0, 0.3, -0.08], weight: 2 }, { pts: [[0.3, 1.22, 0.24], [0.36, 0.98, 0.52]], move: [0, -0.3, 0.08], weight: 2 }, arm(1, [0.38, 1.12, 0.06], [0.3, 1.22, 0.24], 0.3), arm(-1, [-0.38, 1.12, 0.06], [-0.3, 1.22, 0.24], 0.3));
      return out;
    }
    case 'cym':
      return [...person(true), { pts: ring([-0.13, 1.2, 0.36], 0.23, 26, [0.15, 0, 1], [0, 1, 0]), move: [-0.2, 0.08, 0], weight: 1.7 }, { pts: ring([0.13, 1.2, 0.36], 0.23, 26, [-0.15, 0, 1], [0, 1, 0]), move: [0.2, -0.08, 0], weight: 1.7 }, arm(1, [0.4, 1.12, 0.12], [0.15, 1.2, 0.34], 0.3), arm(-1, [-0.4, 1.12, 0.12], [-0.15, 1.2, 0.34], 0.3)];
    case 'bd':
      return [...person(true), { pts: ring([0.42, 0.86, 0.3], 0.46, 40), weight: 1.6 }, { pts: ring([0.42, 0.86, 0.5], 0.46, 40) }, { pts: [[-0.12, 1.12, 0.3], [0.12, 0.96, 0.3]], move: [-0.18, 0.12, 0], weight: 2 }, arm(-1, [-0.36, 1.1, 0.12], [-0.12, 1.12, 0.3], 0.3)];
    case 'tri':
      return [...person(true), { pts: [[-0.02, 1.36, 0.4], [-0.14, 1.14, 0.4], [0.1, 1.14, 0.4], [-0.02, 1.36, 0.4]], weight: 2 }, { pts: [[0.24, 1.2, 0.34], [0.06, 1.18, 0.4]], move: [0.08, 0.05, 0], weight: 1.6 }, arm(1, [0.4, 1.12, 0.1], [0.24, 1.2, 0.34], 0.3), arm(-1, [-0.34, 1.2, 0.14], [-0.02, 1.4, 0.38], 0.3)];
    case 'harp': {
      const out: Stroke[] = [...person(false)];
      out.push({ pts: [[-0.02, 0.05, 0.86], [-0.02, 1.72, 0.92]], weight: 1.8 }, { pts: Array.from({ length: 12 }, (_, i): P3 => { const k = i / 11; return [-0.02, 1.72 - 0.42 * k + 0.17 * Math.sin(k * Math.PI * 2), 0.92 - 0.72 * k]; }), weight: 1.6 }, { pts: [[-0.02, 1.3, 0.2], [-0.02, 0.12, 0.72]], weight: 1.4 });
      for (let i = 1; i < 13; i++) { const k = i / 13; out.push({ pts: [[-0.02, 1.72 - 0.42 * (1 - k) + 0.17 * Math.sin((1 - k) * Math.PI * 2), 0.92 - 0.72 * (1 - k)], [-0.02, 1.3 - 1.18 * k, 0.2 + 0.52 * k]], weight: 0.45 }); }
      out.push(arm(1, [0.36, 1.0, 0.2], [0.05, 1.05, 0.52], 0, [0, 0.05, 0.1]), arm(-1, [-0.36, 0.98, 0.2], [-0.1, 0.95, 0.5], 0, [0, -0.05, -0.1]));
      return out;
    }
    case 'hpsi': {
      const y = 0.78;
      return [...person(false), { pts: [[-0.42, y, 0.42], [0.42, y, 0.42], [0.42, y, 0.8], [0.0, y, 1.9], [-0.42, y, 2.05], [-0.42, y, 0.42]], weight: 1.5 }, { pts: [[-0.4, y, 0.5], [0.4, y, 0.5]] }, { pts: [[-0.42, y, 0.6], [-0.5, 1.5, 0.75], [-0.5, 1.45, 1.9], [-0.42, y, 2.0]] }, { pts: [[-0.38, y, 0.6], [-0.38, 0.02, 0.6]], weight: 0.5 }, { pts: [[0.38, y, 0.6], [0.38, 0.02, 0.6]], weight: 0.5 }, arm(1, [0.32, 0.9, 0.18], [0.18, 0.82, 0.48], 0, [0, 0.03, 0]), arm(-1, [-0.32, 0.9, 0.18], [-0.18, 0.82, 0.48], 0, [0, -0.03, 0])];
    }
  }
}

const RAD = Math.PI / 180;

/** Seats the orchestra on arcs around the podium, as on a concert platform. */
export function seatPlan(insts: Inst[], size: SizeId): Seat[] {
  const has = (i: Inst) => insts.includes(i), seats: Seat[] = [];
  let reach = 0;
  const put = (inst: Inst, desk: number, a: number, r: number, y = 0) => {
    const x = Math.sin(a * RAD) * r, z = -Math.cos(a * RAD) * r;
    seats.push({ inst, desk, x, y, z, turn: Math.atan2(-x, -z), id: `${inst}${desk}` });
  };
  const arc = (inst: Inst, a0: number, a1: number, r0: number, step: number, gap: number, lift = 0) => {
    if (!has(inst)) return;
    let left = SEATS[inst][size], r = r0, desk = 0;
    while (left > 0) {
      const fit = Math.max(1, Math.floor(((a1 - a0) * RAD * r) / gap + 0.35)), n = Math.min(left, fit);
      for (let i = 0; i < n; i++) put(inst, desk++, a0 + ((a1 - a0) * (i + 0.5)) / n, r, lift);
      left -= n;
      if (Math.abs((a0 + a1) / 2) < 30) reach = Math.max(reach, r);
      r += step;
    }
  };
  const near = [2.25, 2.6, 2.75, 2.9][size];
  arc('vn1', -84, -45, near, 1.05, 0.84);
  arc('vn2', -43, -12, near + (size ? 0 : 0.2), 1.05, 0.84);
  arc('va', -8, 24, has('hpsi') ? near + 2.3 : near + (size ? 0.1 : 0.2), 1.05, 0.84);
  arc('vc', 29, 58, near, 1.2, 1.0);
  arc('db', 62, 86, near + (size > 1 ? 1.5 : 0.7), 1.15, 1.05, 0.12);
  if (has('hpsi')) put('hpsi', 0, 6, near + 0.6);
  if (has('svn')) put('svn', 0, -30, 1.75);

  const w = Math.max(reach, 3.4) + 1.45;
  const row = (inst: Inst, a0: number, a1: number, r: number, y: number) => {
    if (!has(inst)) return;
    const n = SEATS[inst][size];
    for (let i = 0; i < n; i++) put(inst, i, a0 + ((a1 - a0) * (i + 0.5)) / n, r, y);
  };
  row('fl', -17, -2, w, 0.3); row('ob', 2, 17, w, 0.3); row('picc', -25, -18, w, 0.3);
  row('cl', -17, -2, w + 1.15, 0.6); row('bn', 2, 17, w + 1.15, 0.6);
  row('hn', -47, -24, w + 0.8, 0.6);
  row('tpt', 5, 23, w + 2.35, 0.95); row('tbn', 26, 44, w + 2.1, 0.95); row('tba', 46, 52, w + 1.9, 0.95);
  row('timp', -7, 1, w + 2.75, 0.95); row('cym', -20, -15, w + 2.6, 0.95); row('bd', -30, -24, w + 2.5, 0.95); row('tri', -36, -32, w + 2.3, 0.95);
  row('harp', -70, -60, w + 0.6, 0.15);
  return seats;
}
