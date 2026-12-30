import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Small tools for shaping everything on stage from code. No model files anywhere. */

export type P3 = [number, number, number];
export const v3 = (p: P3) => new THREE.Vector3(p[0], p[1], p[2]);

/** What a surface is made of, stored per vertex so that one material can draw a whole instrument. */
export interface Stuff { color: number; rough: number; metal: number }
export const STUFF = {
  varnish: { color: 0x8a3512, rough: 0.24, metal: 0 },
  amber: { color: 0xa04a16, rough: 0.22, metal: 0 },
  walnut: { color: 0x6a2f16, rough: 0.28, metal: 0 },
  ebony: { color: 0x14100f, rough: 0.32, metal: 0 },
  grenadilla: { color: 0x1b1414, rough: 0.26, metal: 0 },
  maple: { color: 0x5e1f0f, rough: 0.27, metal: 0 },
  brass: { color: 0xe8a63a, rough: 0.2, metal: 1 },
  silver: { color: 0xe6e8ee, rough: 0.18, metal: 1 },
  steel: { color: 0x9aa0aa, rough: 0.35, metal: 1 },
  copper: { color: 0xc8693c, rough: 0.24, metal: 1 },
  gilt: { color: 0xe0ac4c, rough: 0.3, metal: 1 },
  bronze: { color: 0xd9a545, rough: 0.3, metal: 1 },
  skin: { color: 0xe9dfcb, rough: 0.62, metal: 0 },
  hair: { color: 0xf2ead8, rough: 0.7, metal: 0 },
  lacquer: { color: 0x0d0c0f, rough: 0.35, metal: 0.1 },
  paper: { color: 0xfff1d4, rough: 0.9, metal: 0 },
  velvet: { color: 0x4a0f1c, rough: 0.95, metal: 0 },
  felt: { color: 0xf0ead8, rough: 0.95, metal: 0 },
} satisfies Record<string, Stuff>;

const still: P3 = [0, 0, 0];

/** Gives a piece its material and how far it travels with the bow, slide or stick. */
export function of(g: THREE.BufferGeometry, s: Stuff, move: P3 = still, held = 1): THREE.BufferGeometry {
  const n = g.attributes.position.count, c = new THREE.Color(s.color);
  const col = new Float32Array(n * 3), rm = new Float32Array(n * 2), mv = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    col.set([c.r, c.g, c.b], i * 3); rm.set([s.rough, s.metal], i * 2); mv.set([move[0], move[1], move[2], held], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aRM', new THREE.BufferAttribute(rm, 2));
  g.setAttribute('aMove', new THREE.BufferAttribute(mv, 4));
  g.deleteAttribute('uv');
  if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
  return g;
}

export const merge = (gs: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const g = mergeGeometries(gs, false);
  if (!g) throw new Error('Pieces of a shape do not fit together');
  gs.forEach((x) => x.dispose());
  return g;
};

/** A straight rod or cone between two points. */
export function rod(a: P3, b: P3, r0: number, r1 = r0, sides = 8, open = false): THREE.BufferGeometry {
  const A = v3(a), B = v3(b), d = B.clone().sub(A), len = d.length() || 1e-3;
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 1, open);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
}

export const tube = (pts: P3[], r: number, segs = pts.length * 5, sides = 7, closed = false): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v3), closed, 'centripetal'), segs, r, sides, closed);

/** A turned shape: bells, bowls and drums. The profile is [radius, along] pairs. */
export function turned(profile: [number, number][], at: P3, dir: P3, sides = 22): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v3(dir).normalize()));
  g.translate(...at);
  return g;
}

export const block = (at: P3, size: P3): THREE.BufferGeometry => new THREE.BoxGeometry(...size).translate(...at);

export function capsule(a: P3, b: P3, r0: number, r1: number, sides = 9): THREE.BufferGeometry {
  const A = v3(a), B = v3(b), d = B.clone().sub(A), len = d.length() || 1e-3;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 3; i++) { const q = (-Math.PI / 2) * (1 - i / 3); pts.push(new THREE.Vector2(Math.cos(q) * r0 + 1e-4, Math.sin(q) * r0)); }
  for (let i = 0; i <= 3; i++) { const q = (Math.PI / 2) * (i / 3); pts.push(new THREE.Vector2(Math.cos(q) * r1 + 1e-4, len + Math.sin(q) * r1)); }
  const g = new THREE.LatheGeometry(pts, sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate(...a);
  return g;
}

/**
 * Runs a cross-section along a path on the floor plan, for balconies, steps, rails and cornices.
 * `path` is [x, z] pairs; the profile is [outward, up] pairs, outward being to the left of travel.
 */
export function sweep(path: [number, number][], profile: [number, number][], uvScale = 1): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let run = 0;
  const m = profile.length;
  for (let i = 0; i < path.length; i++) {
    const p = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const nx = dz / l, nz = -dx / l;
    if (i) run += Math.hypot(p[0] - a[0], p[1] - a[1]);
    let along = 0;
    // every edge of the profile gets its own vertices, so that corners stay sharp
    for (let j = 0; j < m - 1; j++) for (const k of [j, j + 1]) {
      const q = profile[k];
      if (k > j) along += Math.hypot(profile[k][0] - profile[j][0], profile[k][1] - profile[j][1]);
      pos.push(p[0] + nx * q[0], q[1], p[1] + nz * q[0]);
      uv.push(run * uvScale, along * uvScale);
    }
  }
  const w = (m - 1) * 2;
  for (let i = 0; i < path.length - 1; i++) for (let j = 0; j < m - 1; j++) {
    const a = i * w + j * 2, b = a + 1, c = a + w, d = b + w;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** An arc on the floor plan. Angle 0 is straight ahead of the conductor (-z), growing to the right. */
export const arcPath = (r: number, a0: number, a1: number, n = 48): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [Math.sin(a) * r, -Math.cos(a) * r]; });
