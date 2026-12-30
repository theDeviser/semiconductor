import * as THREE from 'three';
import type { P3 } from './geometry';

/**
 * Grows one smooth body over a skeleton. Every limb is a tapered rod; where rods meet,
 * their surfaces flow into each other, so shoulders, elbows and hips have no seams.
 * The surface is then traced as a mesh (surface nets) once, and drawn many times.
 */
export interface Limb {
  a: P3; b: P3; r0: number; r1: number;
  /** Depth compared with width: a chest is flatter than it is wide. */
  flat?: number;
  /** How far this limb travels with the bow, slide or stick, at each end. */
  m0?: P3; m1?: P3;
  /** Where the same limb is once the player has stood up. */
  up?: [P3, P3];
}

const NIL: P3 = [0, 0, 0];

/** Distance to a tapered rod, and how far along it the nearest point is. */
function rodAt(l: Limb, x: number, y: number, z: number, out: { h: number }): number {
  const f = 1 / (l.flat ?? 1);
  const px = x - l.a[0], py = y - l.a[1], pz = (z - l.a[2]) * f, bx = l.b[0] - l.a[0], by = l.b[1] - l.a[1], bz = (l.b[2] - l.a[2]) * f;
  const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1e-9)));
  out.h = h;
  return Math.sqrt((px - bx * h) ** 2 + (py - by * h) ** 2 + (pz - bz * h) ** 2) - (l.r0 + (l.r1 - l.r0) * h);
}

/** @param cell size of the grid in metres: smaller is smoother and heavier */
export function flesh(limbs: Limb[], cell: number, soft = 0.03): THREE.BufferGeometry {
  const lo = [9, 9, 9], hi = [-9, -9, -9], pad = soft + cell * 2;
  for (const l of limbs) for (const p of [l.a, l.b]) for (let i = 0; i < 3; i++) { const r = Math.max(l.r0, l.r1) + pad; lo[i] = Math.min(lo[i], p[i] - r); hi[i] = Math.max(hi[i], p[i] + r); }
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 2), [nx, ny, nz] = n, at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const field = new Float32Array(nx * ny * nz).fill(9), hit = { h: 0 };
  for (const l of limbs) { // each limb only touches the cells around it
    const r = Math.max(l.r0, l.r1) + pad, from = [0, 1, 2].map((i) => Math.max(0, Math.floor((Math.min(l.a[i], l.b[i]) - r - lo[i]) / cell))), to = [0, 1, 2].map((i) => Math.min(n[i] - 1, Math.ceil((Math.max(l.a[i], l.b[i]) + r - lo[i]) / cell)));
    for (let k = from[2]; k <= to[2]; k++) for (let j = from[1]; j <= to[1]; j++) for (let i = from[0]; i <= to[0]; i++) {
      const d = rodAt(l, lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell, hit), q = at(i, j, k), e = field[q];
      const w = Math.max(0, soft - Math.abs(d - e)) / soft;
      field[q] = Math.min(d, e) - (w * w * soft) / 4;
    }
  }
  // one vertex in every cell the surface passes through, placed where the edges cross
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], id = new Int32Array(field.length).fill(-1);
  const X = [0, 1, 0, 1, 0, 1, 0, 1], Y = [0, 0, 1, 1, 0, 0, 1, 1], Z = [0, 0, 0, 0, 1, 1, 1, 1], E = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (Math.abs(field[at(i, j, k)]) > cell * 2.2) continue; // too far from the surface to cross it
    let mask = 0;
    for (let c = 0; c < 8; c++) { v[c] = field[at(i + X[c], j + Y[c], k + Z[c])]; if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (let e = 0; e < 24; e += 2) {
      const a = E[e], b = E[e + 1]; if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]); x += X[a] + (X[b] - X[a]) * t; y += Y[a] + (Y[b] - Y[a]) * t; z += Z[a] + (Z[b] - Z[a]) * t; m++;
    }
    id[at(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + x / m) * cell, lo[1] + (j + y / m) * cell, lo[2] + (k + z / m) * cell);
    const g = [v[1] + v[3] + v[5] + v[7] - v[0] - v[2] - v[4] - v[6], v[2] + v[3] + v[6] + v[7] - v[0] - v[1] - v[4] - v[5], v[4] + v[5] + v[6] + v[7] - v[0] - v[1] - v[2] - v[3]], l = Math.hypot(...g) || 1;
    nor.push(g[0] / l, g[1] / l, g[2] / l);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = field[at(i, j, k)] < 0;
    if (s !== field[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== field[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== field[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  // skin: each vertex moves with the limbs nearest to it
  const count = pos.length / 3, move = new Float32Array(count * 3), stand = new Float32Array(count * 3);
  for (let q = 0; q < count; q++) {
    const x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2]; let sum = 0; const mv = [0, 0, 0], up = [0, 0, 0];
    for (const l of limbs) {
      const d = rodAt(l, x, y, z, hit); if (d > 0.09) continue;
      const h = hit.h, w = Math.exp(-Math.max(0, d) / 0.014) + 1e-9, m0 = l.m0 ?? NIL, m1 = l.m1 ?? l.m0 ?? NIL;
      sum += w;
      for (let i = 0; i < 3; i++) { mv[i] += w * (m0[i] + (m1[i] - m0[i]) * h); if (l.up) up[i] += w * ((l.up[0][i] - l.a[i]) * (1 - h) + (l.up[1][i] - l.b[i]) * h); }
    }
    for (let i = 0; i < 3; i++) { move[q * 3 + i] = mv[i] / sum; stand[q * 3 + i] = up[i] / sum; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aMove', new THREE.BufferAttribute(move, 3));
  g.setAttribute('aStand', new THREE.BufferAttribute(stand, 3));
  g.setIndex(idx);
  return g;
}
