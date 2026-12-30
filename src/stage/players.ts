import * as THREE from 'three';
import type { Inst, SizeId } from '../types';
import { SEATS } from '../audio/orchestra';
import { flesh } from './flesh';
import type { Limb } from './flesh';
import { block, merge, of, rod, STUFF, tube, turned, v3 } from './geometry';
import type { P3, Stuff } from './geometry';

/**
 * Every musician is a body of light holding a real instrument: varnished wood, brass and silver.
 * All shapes are made here. Metres, seated, facing +z, the player's own left at +x.
 */

export interface Seat { inst: Inst; desk: number; x: number; y: number; z: number; turn: number }
export interface Figure { body: THREE.BufferGeometry; gear: THREE.BufferGeometry; standing: boolean }

export const COLOR: Record<Inst, number> = {
  vn1: 0xffb44a, vn2: 0xff9240, svn: 0xffe2a6, va: 0xff6f4e, vc: 0xf24a6e, db: 0xb457e6,
  fl: 0x8ff7da, picc: 0xc8ffee, ob: 0x54e4b0, cl: 0x45c6ea, bn: 0x5a93ff,
  hn: 0xffd66a, tpt: 0xffedb0, tbn: 0xffc648, tba: 0xf2a838,
  timp: 0xb39cff, cym: 0xe0d6ff, bd: 0x9580f5, tri: 0xf0eaff, harp: 0xffb4dc, hpsi: 0xffcf98,
};

const NO: P3 = [0, 0, 0];
const S = STUFF;
type G = THREE.BufferGeometry;

/** A waisted, arched body with its neck, scroll, bridge and strings. */
function fiddle(from: P3, to: P3, side: P3, body: number, wide: number, deep: number, wood: Stuff): G[] {
  const F = v3(from), d = v3(to).sub(F), len = d.length(), D = d.clone().normalize();
  const X = v3(side).addScaledVector(D, -v3(side).dot(D)).normalize(), N = new THREE.Vector3().crossVectors(X, D).normalize();
  const w = (k: number) => wide * Math.sin(Math.PI * Math.min(1, Math.max(0, k))) ** 0.5 * (1 - 0.36 * Math.exp(-(((k - 0.54) / 0.115) ** 2))) * (1.07 - 0.25 * k);
  const L = len * body, shape = new THREE.Shape(), n = 22;
  shape.moveTo(0, 0);
  for (let i = 1; i <= n; i++) shape.lineTo(w(i / n), (i / n) * L);
  for (let i = n - 1; i >= 0; i--) shape.lineTo(-w(i / n), (i / n) * L);
  const b = deep * 0.22;
  const box = new THREE.ExtrudeGeometry(shape, { depth: deep - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b * 0.8, bevelSegments: 2, curveSegments: 1 });
  box.translate(0, 0, -deep + b);
  const put = (g: G) => g.applyMatrix4(new THREE.Matrix4().makeBasis(X, D, N).setPosition(F));
  const P = (x: number, y: number, z: number): P3 => [x, y, z];
  const t = wide * 0.13;
  const parts: G[] = [
    of(put(box), wood),
    of(put(block(P(0, L * 0.86, deep * 0.16), [t * 1.9, len - L * 0.66, deep * 0.16])), S.ebony),
    of(put(block(P(0, (L + len) / 2, -deep * 0.05), [t * 1.7, len - L, deep * 0.34])), wood),
    of(put(rod(P(-t * 1.5, len, 0), P(t * 1.5, len, 0), t * 1.25, t * 1.25, 10)), S.walnut),
    of(put(block(P(0, L * 0.4, deep * 0.2), [t * 4, wide * 0.05, deep * 0.36])), S.maple),
    of(put(block(P(0, L * 0.16, deep * 0.14), [t * 2, L * 0.24, deep * 0.12])), S.ebony),
  ];
  for (const s of [-1, 1]) {
    parts.push(of(put(rod(P(s * t * 0.8, L * 0.25, deep * 0.36), P(s * t * 0.5, len, deep * 0.2), wide * 0.012, wide * 0.012, 4)), S.silver));
    // sound holes
    parts.push(of(put(block(P(s * wide * 0.42, L * 0.42, deep * 0.02), [wide * 0.07, L * 0.17, deep * 0.05])), S.ebony));
  }
  return parts;
}

const bow = (a: P3, b: P3, move: P3, k = 1): G[] => [
  of(rod(a, b, 0.0055 * k, 0.0042 * k, 6), S.maple, move),
  of(rod([a[0], a[1] - 0.022 * k, a[2]], [b[0], b[1] - 0.014 * k, b[2]], 0.0036 * k, 0.0036 * k, 4), S.hair, move),
  of(block([a[0], a[1] - 0.012 * k, a[2]], [0.03 * k, 0.03 * k, 0.03 * k]), S.ebony, move),
];

const pipe = (a: P3, b: P3, r0: number, r1: number, s: Stuff, keys: number, ks: Stuff): G[] => {
  const out = [of(rod(a, b, r0, r1, 10), s)];
  for (let i = 1; i <= keys; i++) {
    const k = 0.22 + (0.68 * i) / (keys + 1), p: P3 = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    const r = r0 + (r1 - r0) * k;
    out.push(of(new THREE.SphereGeometry(r * 0.72, 6, 4).translate(p[0], p[1] + r * 0.62, p[2] + r * 0.62), ks));
  }
  return out;
};

const BELL: [number, number][] = [[0.09, 0], [0.12, 0.35], [0.2, 0.62], [0.42, 0.85], [0.8, 0.97], [1, 1], [0.97, 1.01], [0.4, 0.88], [0.16, 0.6], [0.07, 0.2]];
const bell = (at: P3, dir: P3, r: number, len: number, s = S.brass): G => of(turned(BELL.map(([a, b]) => [a * r, b * len]), at, dir, 24), s);
const ring = (c: P3, r: number, n: number, u: P3, v: P3, a0 = 0, a1 = Math.PI * 2): P3[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n, x = Math.cos(a) * r, y = Math.sin(a) * r; return [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y, c[2] + u[2] * x + v[2] * y]; });

/** Shoulder, elbow, wrist and a closed hand, tapering all the way down. */
const arm = (side: 1 | -1, elbow: P3, hand: P3, lift = 0, move: P3 = NO): Limb[] => {
  const S: P3 = [0.158 * side, 1.095 + lift, -0.005], part = (k: number): P3 => [move[0] * k, move[1] * k, move[2] * k];
  const d: P3 = [hand[0] - elbow[0], hand[1] - elbow[1], hand[2] - elbow[2]], l = Math.hypot(...d) || 1, on = (k: number): P3 => [hand[0] + (d[0] / l) * k, hand[1] + (d[1] / l) * k, hand[2] + (d[2] / l) * k];
  const belly: P3 = [elbow[0] + d[0] * 0.3, elbow[1] + d[1] * 0.3, elbow[2] + d[2] * 0.3];
  return [
    { a: S, b: elbow, r0: 0.05, r1: 0.034, m0: NO, m1: part(0.42) },
    { a: elbow, b: belly, r0: 0.034, r1: 0.037, m0: part(0.42), m1: part(0.6) },
    { a: belly, b: on(-0.045), r0: 0.037, r1: 0.0205, m0: part(0.6), m1: part(0.95) },
    { a: on(-0.02), b: on(0.038), r0: 0.024, r1: 0.029, flat: 1, m0: move, m1: move },
  ];
};

function gearOf(inst: Inst): { arms: Limb[]; gear: G[]; standing?: boolean } {
  switch (inst) {
    case 'vn1': case 'vn2': case 'svn': case 'va': {
      const up = inst === 'svn' ? 0.3 : 0, k = inst === 'va' ? 1.24 : 1.1;
      const from: P3 = [0.05, 1.17 + up, 0.06], to: P3 = [0.05 + 0.37 * k, 1.16 + up, 0.06 + 0.4 * k];
      const dir: P3 = [0.62, 0.06, -0.52], c: P3 = [0.2, 1.235 + up, 0.23];
      const a: P3 = [c[0] - dir[0] * 0.66, c[1] - 0.05, c[2] - dir[2] * 0.66], b: P3 = [c[0] + dir[0] * 0.4, c[1] + 0.03, c[2] + dir[2] * 0.4];
      const mv: P3 = [dir[0] * 0.3, dir[1] * 0.3, dir[2] * 0.3];
      return {
        standing: inst === 'svn',
        gear: [...fiddle(from, to, [0.7, 0, -0.7], 0.6, 0.1 * k, 0.05 * k, inst === 'va' ? S.varnish : S.amber), ...bow(a, b, mv, 1.25)],
        arms: [...arm(1, [0.36, 0.97 + up, 0.2], [to[0] - 0.07, to[1] - 0.05, to[2] - 0.07], up), ...arm(-1, [-0.37, 0.98 + up, 0.24], a, up, mv)],
      };
    }
    case 'vc': case 'db': {
      const big = inst === 'db', s = big ? 1.46 : 1.04, up = big ? 0.3 : 0;
      const from: P3 = [0.0, 0.2, big ? 0.44 : 0.48], to: P3 = [0.13, 0.2 + 1.12 * s, big ? 0.17 : 0.13];
      const y = big ? 0.92 : 0.62, z = big ? 0.52 : 0.56, a: P3 = [-0.46, y, z], b: P3 = [0.36, y + 0.04, z], mv: P3 = [0.24, 0, 0];
      return {
        standing: big,
        gear: [...fiddle(from, to, [1, 0, 0], 0.61, big ? 0.33 : 0.23, big ? 0.2 : 0.13, big ? S.walnut : S.varnish), of(rod(from, [-0.01, 0.0, from[2] + 0.06], 0.008), S.steel), ...bow(a, b, mv, 1.6)],
        arms: [...arm(1, [0.34, 1.0 + up, 0.14], [0.13, 1.1 + up * 1.1, 0.2], up), ...arm(-1, [-0.42, 0.86 + up * 0.8, 0.2], a, up, mv)],
      };
    }
    case 'fl': case 'picc': {
      const l = inst === 'picc' ? 0.36 : 0.7;
      return { gear: pipe([0.1, 1.255, 0.125], [0.1 - l, 1.2, 0.15], 0.0125, 0.0115, inst === 'picc' ? S.grenadilla : S.silver, 7, S.silver), arms: [...arm(1, [0.32, 1.0, 0.24], [-0.03, 1.21, 0.16]), ...arm(-1, [-0.4, 1.0, 0.12], [0.1 - l * 0.7, 1.19, 0.16])] };
    }
    case 'ob': case 'cl': {
      const clar = inst === 'cl', a: P3 = [0, 1.235, 0.12], b: P3 = clar ? [0, 0.72, 0.44] : [0, 0.8, 0.46], d: P3 = [0, b[1] - a[1], b[2] - a[2]];
      return { gear: [...pipe(a, b, clar ? 0.014 : 0.007, clar ? 0.019 : 0.016, S.grenadilla, 8, S.silver), of(turned([[0.018, 0], [0.024, 0.03], [clar ? 0.045 : 0.03, 0.08], [0.02, 0.05]], b, d, 14), S.grenadilla), of(rod([0, b[1] + 0.02, b[2] - 0.012], [0, b[1] + 0.03, b[2] - 0.018], 0.022, 0.022, 12), S.silver)], arms: [...arm(1, [0.33, 0.88, 0.16], [0.02, 1.03, 0.25]), ...arm(-1, [-0.33, 0.8, 0.18], [-0.02, 0.87, 0.35])] };
    }
    case 'bn': {
      const a: P3 = [-0.22, 0.4, 0.2], b: P3 = [0.17, 1.62, 0.13];
      return { gear: [...pipe(a, b, 0.036, 0.024, S.maple, 6, S.silver), of(rod([-0.18, 0.44, 0.2], [0.12, 1.3, 0.15], 0.022, 0.018, 8), S.maple), of(rod([0.155, 1.57, 0.133], b, 0.03, 0.03, 12), S.skin), of(tube([[0.08, 1.22, 0.17], [0.05, 1.3, 0.19], [0, 1.24, 0.12]], 0.005), S.silver)], arms: [...arm(1, [0.36, 0.98, 0.16], [0.09, 1.1, 0.19]), ...arm(-1, [-0.37, 0.82, 0.12], [-0.11, 0.72, 0.21])] };
    }
    case 'hn': {
      const c: P3 = [-0.1, 0.86, 0.26], u: P3 = [0.96, 0, 0.28], w: P3 = [0, 1, 0];
      return { gear: [of(tube(ring(c, 0.15, 14, u, w), 0.013, 56, 8, true), S.brass), of(tube(ring([c[0], c[1], c[2] + 0.03], 0.115, 12, u, w), 0.0085, 44, 7, true), S.brass), of(tube([[0.05, 0.86, 0.3], [-0.04, 0.8, 0.31], [-0.13, 0.88, 0.29], [-0.06, 0.93, 0.31]], 0.008), S.silver), of(tube([[0.04, 0.96, 0.29], [0.03, 1.1, 0.25], [0, 1.235, 0.13]], 0.0065), S.brass), bell([-0.14, 0.74, 0.32], [-0.62, -0.25, -0.62], 0.155, 0.32)], arms: [...arm(1, [0.35, 0.86, 0.16], [0.02, 0.88, 0.3]), ...arm(-1, [-0.4, 0.84, 0.0], [-0.3, 0.7, 0.14])] };
    }
    case 'tpt':
      return { gear: [bell([0, 1.225, 0.26], [0, -0.02, 1], 0.066, 0.4), of(tube([[0, 1.24, 0.12], [0, 1.24, 0.5], [0, 1.205, 0.55], [0, 1.16, 0.5], [0, 1.155, 0.3], [0, 1.19, 0.25], [0, 1.225, 0.28]], 0.0072, 40), S.brass), ...[0, 1, 2].map((i) => of(rod([0, 1.13, 0.34 + i * 0.03], [0, 1.27, 0.34 + i * 0.03], 0.0125, 0.0125, 8), S.silver))], arms: [...arm(1, [0.31, 0.97, 0.2], [0.03, 1.17, 0.34]), ...arm(-1, [-0.31, 0.97, 0.2], [-0.03, 1.21, 0.36])] };
    case 'tbn':
      return { gear: [bell([0.07, 1.24, 0.06], [0, 0, 1], 0.115, 0.54), of(tube([[0.07, 1.24, 0.08], [0.07, 1.24, -0.18], [0.02, 1.22, -0.22], [-0.035, 1.2, -0.16], [-0.035, 1.205, 0.5]], 0.0085, 40), S.brass), of(tube([[-0.035, 1.18, 0.24], [-0.035, 1.16, 0.82], [-0.06, 1.14, 0.88], [-0.085, 1.16, 0.82], [-0.085, 1.18, 0.24]], 0.0095, 44), S.silver, [0, -0.01, 0.22]), of(rod([-0.03, 1.21, 0.1], [0, 1.235, 0.12], 0.012), S.silver)], arms: [...arm(1, [0.31, 1.0, 0.16], [0.03, 1.18, 0.2]), ...arm(-1, [-0.33, 0.99, 0.24], [-0.06, 1.15, 0.52], 0, [0, 0, 0.22])] };
    case 'tba':
      return { gear: [of(tube([[0.17, 1.06, 0.26], [0.17, 0.62, 0.27], [0.0, 0.5, 0.28], [-0.17, 0.62, 0.27], [-0.17, 1.0, 0.26], [-0.02, 1.12, 0.26]], 0.043, 44, 10), S.brass), of(tube(ring([0, 0.8, 0.33], 0.1, 12, [1, 0, 0], [0, 1.4, 0]), 0.016, 40, 8, true), S.brass), ...[0, 1, 2].map((i) => of(rod([-0.05 + i * 0.05, 0.72, 0.38], [-0.05 + i * 0.05, 0.96, 0.38], 0.018, 0.018, 9), S.silver)), bell([0.17, 0.98, 0.26], [0.12, 1, -0.05], 0.21, 0.62), of(tube([[-0.02, 1.12, 0.27], [0, 1.2, 0.22], [0, 1.235, 0.13]], 0.009), S.silver)], arms: [...arm(1, [0.4, 0.86, 0.14], [0.2, 0.84, 0.33]), ...arm(-1, [-0.37, 0.86, 0.16], [-0.06, 0.95, 0.4])] };
    case 'timp': {
      const gear: G[] = [];
      [-0.98, -0.35, 0.35, 0.98].forEach((x, i) => {
        const z = 0.6 - Math.abs(x) * 0.3, r = i === 0 || i === 3 ? 0.38 : 0.32, y = 0.82;
        gear.push(of(turned([[0.02, -0.52], [0.12, -0.5], [r * 0.72, -0.36], [r * 0.97, -0.12], [r, 0]], [x, y, z], [0, 1, 0], 28), S.copper, undefined, 0), of(turned([[0.001, 0.012], [r * 0.98, 0.012]], [x, y, z], [0, 1, 0], 28), S.skin, undefined, 0), of(new THREE.TorusGeometry(r, 0.014, 6, 32).rotateX(Math.PI / 2).translate(x, y + 0.01, z), S.steel, undefined, 0), of(rod([x, 0, z], [x, y - 0.5, z], 0.13, 0.05, 10), S.lacquer, undefined, 0));
      });
      const L: P3 = [0, 0.3, -0.08], R: P3 = [0, -0.3, 0.08];
      gear.push(of(rod([-0.3, 1.22, 0.26], [-0.37, 1.02, 0.58], 0.006), S.maple, L), of(new THREE.SphereGeometry(0.028, 8, 6).translate(-0.37, 1.02, 0.58), S.felt, L), of(rod([0.3, 1.22, 0.26], [0.37, 1.16, 0.58], 0.006), S.maple, R), of(new THREE.SphereGeometry(0.028, 8, 6).translate(0.37, 1.16, 0.58), S.felt, R));
      return { standing: true, gear, arms: [...arm(1, [0.39, 1.12, 0.06], [0.3, 1.22, 0.26], 0.3, [0, -0.2, 0.05]), ...arm(-1, [-0.39, 1.12, 0.06], [-0.3, 1.22, 0.26], 0.3, [0, 0.2, -0.05])] };
    }
    case 'cym': {
      const plate = (x: number, s: number): G => of(turned([[0.001, 0.045], [0.05, 0.04], [0.075, 0.018], [0.22, 0.004], [0.24, 0], [0.22, -0.002], [0.07, 0.012], [0.001, 0.036]], [x, 1.22, 0.38], [s, 0, 0.18], 30), S.bronze, [s * 0.2, 0.08, 0]);
      return { standing: true, gear: [plate(-0.12, -1), plate(0.12, 1)], arms: [...arm(1, [0.42, 1.12, 0.14], [0.2, 1.22, 0.36], 0.3, [0.2, 0.08, 0]), ...arm(-1, [-0.42, 1.12, 0.14], [-0.2, 1.22, 0.36], 0.3, [-0.2, 0.08, 0])] };
    }
    case 'bd':
      return { standing: true, gear: [of(turned([[0.47, -0.17], [0.475, 0.17]], [0.46, 0.9, 0.36], [1, 0, 0.35], 36), S.walnut, undefined, 0), ...[-0.172, 0.172].flatMap((o): G[] => [of(turned([[0.001, 0], [0.465, 0]].map(([r, y]) => [r, y + (o > 0 ? 0.001 : -0.001)] as [number, number]), [0.46 + o * 0.94, 0.9, 0.36 + o * 0.33], [Math.sign(o), 0, 0.35 * Math.sign(o)], 36), S.skin, undefined, 0), of(turned([[0.455, -0.012], [0.49, -0.012], [0.49, 0.014], [0.455, 0.014]], [0.46 + o * 0.94, 0.9, 0.36 + o * 0.33], [1, 0, 0.35], 36), S.gilt, undefined, 0)]), of(rod([-0.12, 1.14, 0.3], [0.14, 0.98, 0.26], 0.01), S.maple, [-0.2, 0.12, 0]), of(new THREE.SphereGeometry(0.055, 10, 8).translate(0.14, 0.98, 0.26), S.felt, [-0.2, 0.12, 0])], arms: [...arm(-1, [-0.37, 1.1, 0.14], [-0.12, 1.14, 0.3], 0.3, [-0.2, 0.12, 0]), ...arm(1, [0.36, 1.16, 0.1], [0.42, 1.36, 0.28], 0.3)] };
    case 'tri':
      return { standing: true, gear: [of(tube([[0.07, 1.16, 0.42], [-0.02, 1.39, 0.42], [-0.13, 1.16, 0.42], [0.04, 1.16, 0.42]], 0.0075, 30), S.silver), of(rod([0.26, 1.22, 0.36], [0.05, 1.19, 0.42], 0.005), S.silver, [0.09, 0.05, 0])], arms: [...arm(1, [0.4, 1.12, 0.12], [0.26, 1.22, 0.36], 0.3, [0.09, 0.05, 0]), ...arm(-1, [-0.35, 1.2, 0.16], [-0.02, 1.43, 0.4], 0.3)] };
    case 'harp': {
      const neck = (k: number): P3 => [-0.02, 1.78 - 0.46 * k + 0.16 * Math.sin(k * Math.PI * 2), 0.98 - 0.78 * k];
      const gear: G[] = [of(rod([-0.02, 0.1, 0.92], [-0.02, 1.78, 0.98], 0.04, 0.032, 14), S.gilt, undefined, 0), of(turned([[0.05, 0], [0.075, 0.03], [0.05, 0.07], [0.07, 0.12], [0.02, 0.17], [0.001, 0.18]], [-0.02, 1.74, 0.98], [0, 1, 0], 16), S.gilt, undefined, 0), of(tube(Array.from({ length: 14 }, (_, i) => neck(i / 13)), 0.034, 44, 8), S.gilt, undefined, 0), of(rod([-0.02, 1.32, 0.2], [-0.02, 0.12, 0.76], 0.05, 0.13, 12), S.walnut, undefined, 0), of(block([-0.02, 0.06, 0.84], [0.32, 0.12, 0.42]), S.gilt, undefined, 0)];
      for (let i = 1; i < 26; i++) { const k = i / 26; gear.push(of(rod(neck(1 - k), [-0.02, 1.3 - 1.16 * k, 0.2 + 0.55 * k], 0.0022, 0.0022, 3), i % 7 === 2 ? S.copper : S.hair, undefined, 0)); }
      return { gear, arms: [...arm(1, [0.37, 1.0, 0.24], [0.05, 1.05, 0.55], 0, [0, 0.05, 0.1]), ...arm(-1, [-0.37, 0.98, 0.22], [-0.1, 0.95, 0.52], 0, [0, -0.05, -0.1])] };
    }
    case 'hpsi': {
      const outline = (inset: number) => { const s = new THREE.Shape(); s.moveTo(-0.46 + inset, 0.42 + inset); s.lineTo(0.46 - inset, 0.42 + inset); s.lineTo(0.46 - inset, 0.86); s.bezierCurveTo(0.44, 1.3, 0.02, 1.25, -0.08, 2.0 - inset); s.lineTo(-0.46 + inset, 2.1 - inset); s.closePath(); return s; };
      const slab = (inset: number, y: number, h: number, st: Stuff) => of(new THREE.ExtrudeGeometry(outline(inset), { depth: h, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, y + h, 0), st, undefined, 0);
      const lid = of(new THREE.ExtrudeGeometry(outline(0), { depth: 0.018, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0.46, 0, 0).rotateZ(1.02).translate(-0.46, 0.96, 0), S.gilt, undefined, 0);
      const gear: G[] = [slab(0, 0.72, 0.22, S.maple), slab(0.03, 0.9, 0.012, S.gilt), lid, of(block([0, 0.8, 0.44], [0.84, 0.02, 0.12]), S.ebony, undefined, 0)];
      for (let i = 0; i < 26; i++) gear.push(of(block([-0.4 + i * 0.032, 0.815, 0.44], [0.027, 0.012, 0.11]), i % 7 === 1 || i % 7 === 4 ? S.skin : S.hair, undefined, 0));
      for (let i = 0; i < 16; i++) gear.push(of(rod([-0.4 + i * 0.05, 0.925, 0.7], [-0.4 + i * 0.026, 0.925, 1.95 - i * 0.075], 0.0018, 0.0018, 3), S.brass, undefined, 0));
      for (const [x, z] of [[-0.4, 0.52], [0.4, 0.52], [-0.34, 1.9]]) gear.push(of(rod([x, 0, z], [x, 0.74, z], 0.018, 0.036, 8), S.gilt, undefined, 0));
      return { gear, arms: [...arm(1, [0.33, 0.92, 0.18], [0.18, 0.86, 0.45], 0, [0, 0.03, 0]), ...arm(-1, [-0.33, 0.92, 0.18], [-0.18, 0.86, 0.45], 0, [0, -0.03, 0])] };
    }
  }
}


/** Where the head goes: violinists tuck the chin in, wind players bring the mouth to the reed. */
const HEAD: Partial<Record<Inst, P3>> = { vn1: [0.035, -0.012, 0.03], vn2: [0.035, -0.012, 0.03], svn: [0.035, -0.012, 0.03], va: [0.035, -0.012, 0.03], vc: [-0.03, -0.015, 0.03], db: [-0.04, -0.03, 0.05], fl: [0.012, 0, 0.012], picc: [0.012, 0, 0.012], harp: [-0.055, 0, 0.02], timp: [0, -0.02, 0.04], hpsi: [0, -0.03, 0.05] };
const cache = new Map<string, Figure>();

/** Body and instrument for one kind of player, ready to be drawn many times over. */
export function figure(inst: Inst, cell: number): Figure {
  const known = cache.get(inst + cell);
  if (known) return { body: known.body.clone(), gear: known.gear.clone(), standing: known.standing };
  const { arms, gear, standing = false } = gearOf(inst), u = standing ? 0.3 : 0, y = (h: number) => h + u;
  const fwd = inst === 'vc' || inst === 'harp' || inst === 'hpsi' ? 0 : RISE;
  const [hx, hy, hz] = HEAD[inst] ?? [0, 0, 0];
  const limbs: Limb[] = [
    { a: [-0.045, y(0.63), -0.02], b: [0.045, y(0.63), -0.02], r0: 0.1, r1: 0.1, flat: 0.86 }, // hips
    { a: [0, y(0.66), -0.015], b: [0, y(0.82), -0.005], r0: 0.112, r1: 0.097, flat: 0.8 }, // waist
    { a: [0, y(0.84), 0], b: [0, y(0.99), 0.005], r0: 0.103, r1: 0.128, flat: 0.74 }, // ribs
    { a: [-0.07, y(1.02), 0], b: [0.07, y(1.02), 0], r0: 0.085, r1: 0.085, flat: 0.82 }, // chest
    { a: [-0.145, y(1.088), -0.008], b: [0, y(1.135), -0.01], r0: 0.05, r1: 0.052 }, // shoulders slope up to the neck
    { a: [0.145, y(1.088), -0.008], b: [0, y(1.135), -0.01], r0: 0.05, r1: 0.052 },
    { a: [0, y(1.13), -0.005], b: [hx * 0.7, y(1.225) + hy, 0.005 + hz * 0.6], r0: 0.045, r1: 0.04 }, // neck
    { a: [hx, y(1.255) + hy, 0.036 + hz], b: [hx, y(1.33) + hy, 0.008 + hz], r0: 0.054, r1: 0.082 }, // jaw to crown
    { a: [hx, y(1.32) + hy, -0.018 + hz], b: [hx, y(1.345) + hy, -0.006 + hz], r0: 0.078, r1: 0.076 },
    ...arms,
  ];
  const legs: Limb[] = [];
  for (const s of [1, -1]) {
    if (standing) legs.push({ a: [0.062 * s, 0.9, -0.015], b: [0.085 * s, 0.5, 0.005], r0: 0.083, r1: 0.05 }, { a: [0.085 * s, 0.5, 0.005], b: [0.092 * s, 0.34, -0.012], r0: 0.05, r1: 0.05 }, { a: [0.092 * s, 0.34, -0.012], b: [0.1 * s, 0.08, 0], r0: 0.05, r1: 0.03 }, { a: [0.1 * s, 0.035, 0.0], b: [0.125 * s, 0.03, 0.15], r0: 0.035, r1: 0.026 });
    else {
      const w = inst === 'vc' ? 0.27 : inst === 'harp' ? 0.2 : 0.14;
      legs.push(
        { a: [0.07 * s, 0.565, 0.0], b: [w * s, 0.525, 0.4], r0: 0.08, r1: 0.054, up: [[0.062 * s, 0.9, fwd - 0.015], [0.085 * s, 0.5, fwd]] },
        { a: [w * s, 0.525, 0.4], b: [w * 1.03 * s, 0.34, 0.4], r0: 0.052, r1: 0.05, up: [[0.085 * s, 0.5, fwd], [0.092 * s, 0.34, fwd - 0.01]] },
        { a: [w * 1.03 * s, 0.34, 0.4], b: [w * 1.05 * s, 0.08, 0.41], r0: 0.049, r1: 0.03, up: [[0.092 * s, 0.34, fwd - 0.01], [0.1 * s, 0.08, fwd]] },
        { a: [w * 1.05 * s, 0.035, 0.4], b: [w * 1.15 * s, 0.03, 0.55], r0: 0.034, r1: 0.026, up: [[0.1 * s, 0.035, fwd], [0.125 * s, 0.03, fwd + 0.15]] },
      );
    }
  }
  if (!standing) for (const l of limbs) { const up = (p: P3): P3 => [p[0], p[1] + 0.3, p[2] + fwd]; l.up = [up(l.a), up(l.b)]; }
  const all = merge(gear);
  if (fwd === 0) { const a = all.attributes.aMove; for (let i = 0; i < a.count; i++) a.setW(i, 0); }
  const body = flesh([...limbs, ...legs], cell), at = body.attributes.position, head = new Float32Array(at.count);
  // how much each spot belongs to the head, so that heads can turn to a neighbour
  for (let i = 0; i < at.count; i++) { const r = Math.hypot(at.getX(i) - hx, at.getZ(i) - hz), k = Math.max(0, Math.min(1, (at.getY(i) - y(1.17)) / 0.09)) * Math.max(0, Math.min(1, (0.17 - r) / 0.04)); head[i] = k * k * (3 - 2 * k); }
  body.setAttribute('aHead', new THREE.BufferAttribute(head, 1));
  const f = { body, gear: all, standing };
  cache.set(inst + cell, f);
  return { body: f.body.clone(), gear: f.gear.clone(), standing };
}
/** How far a player steps forward of the chair to stand. */
export const RISE = 0.28;

const RAD = Math.PI / 180;

export interface Plan { seats: Seat[]; /** Where the first step of the platform starts. */ steps: number }

/** Seats the orchestra on arcs around the podium, as on a concert platform. */
export function seatPlan(insts: Inst[], size: SizeId): Plan {
  const has = (i: Inst) => insts.includes(i), seats: Seat[] = [];
  let reach = 0;
  const put = (inst: Inst, desk: number, a: number, r: number, y = 0) => {
    const x = Math.sin(a * RAD) * r, z = -Math.cos(a * RAD) * r;
    seats.push({ inst, desk, x, y, z, turn: Math.atan2(-x, -z) });
  };
  const arc = (inst: Inst, a0: number, a1: number, r0: number, step: number, gap: number) => {
    if (!has(inst)) return;
    let left = SEATS[inst][size], r = r0, desk = 0;
    while (left > 0) {
      const fit = Math.max(1, Math.floor(((a1 - a0) * RAD * r) / gap + 0.45));
      const n = left - Math.min(left, fit) === 1 && fit > 2 ? Math.min(left, fit + 1) : Math.min(left, fit);
      for (let i = 0; i < n; i++) put(inst, desk++, a0 + ((a1 - a0) * (i + 0.5)) / n, r);
      left -= n;
      if (Math.abs((a0 + a1) / 2) < 50) reach = Math.max(reach, r);
      r += step;
    }
  };
  const near = [2.2, 2.35, 2.45, 2.55][size];
  arc('vn1', -86, -46, near, 1.0, 0.8);
  arc('vn2', -43, -11, near + (size ? 0 : 0.2), 1.0, 0.8);
  arc('va', -8, 24, has('hpsi') ? near + 2.6 : near + (size ? 0.1 : 0.2), 1.0, 0.8);
  arc('vc', 29, 58, near, 1.12, 0.95);
  arc('db', 63, 88, near + (size > 1 ? 1.4 : 0.7), 1.1, 1.05);
  if (has('hpsi')) put('hpsi', 0, 8, near + 0.55);
  if (has('svn')) put('svn', 0, -32, 1.7);

  const w = Math.max(reach, 3.3) + 1.5;
  const row = (inst: Inst, a0: number, a1: number, r: number, y: number) => {
    if (!has(inst)) return;
    const n = SEATS[inst][size];
    for (let i = 0; i < n; i++) put(inst, i, a0 + ((a1 - a0) * (i + 0.5)) / n, r, y);
  };
  row('fl', -16, -2, w, 0.25); row('ob', 2, 16, w, 0.25); row('picc', -24, -17, w, 0.25);
  row('cl', -16, -2, w + 1.15, 0.5); row('bn', 2, 16, w + 1.15, 0.5);
  row('hn', -48, -24, w + 1.15, 0.5);
  row('tpt', 6, 23, w + 2.3, 0.8); row('tbn', 26, 44, w + 2.3, 0.8); row('tba', 46, 52, w + 2.3, 0.8);
  row('timp', -7, 1, w + 2.6, 0.8); row('cym', -20, -15, w + 2.6, 0.8); row('bd', -31, -25, w + 2.6, 0.8); row('tri', -38, -33, w + 2.5, 0.8);
  row('harp', -72, -62, w + 0.5, 0);
  return { seats, steps: w - 0.62 };
}
