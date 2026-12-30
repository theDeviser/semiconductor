import * as THREE from 'three';
import type { SizeId } from '../types';
import type { Seat } from '../stage/players';
import { arcPath, block, capsule, merge, rod, sweep } from '../stage/geometry';
import { bakeFloor, boards, dice, inHall } from '../stage/light';
import type { Uniforms } from '../stage/light';
import { CROWD_F, CROWD_V } from '../stage/shaders';

/** A place to play, built from numbers. Ask for a bigger orchestra and you get a bigger room. */
export interface Hall {
  group: THREE.Group; crowd: THREE.InstancedMesh; pipes: THREE.InstancedMesh | null; pipeGlow: Float32Array;
  radius: number; deep: number; high: number;
  /** Where the beams of light start. */
  lampTop: number;
  mood: Mood;
  /** Places the camera goes that depend on the room. Missing ones use the usual spots. */
  spots: { house?: Spot; curtain?: Spot; gallery?: Spot };
  /** The way in, from the back of the house to the podium. */
  way: { pos: P3[]; look: P3[] };
  tick?(t: number, dt: number, loud: number, joy: number): void;
  dispose(): void;
}
type P3 = [number, number, number];
export interface Spot { pos: P3; look: P3; fov: number }
export interface Mood { sky: number; key: number; keyPower: number; keyFrom: P3; env: number; hemi: [number, number, number]; beams: number }
export interface Ask { size: SizeId; seats: Seat[]; steps: number; u: Uniforms; people: number; rich: boolean }
export interface Person { x: number; y: number; z: number; turn: number }

const TINTS = [0xffc89a, 0xe8b088, 0xc9a2d8, 0x9fb6e8, 0xf0c2b0, 0xb8c9a8];
const cache = new Map<string, ReturnType<typeof boards>>();
export const timber = (name: string, make: () => ReturnType<typeof boards>) => { if (!cache.has(name)) cache.set(name, make()); return cache.get(name)!; };

export type Material = THREE.MeshStandardMaterial;
export const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
const c = new THREE.Color();

/** What every place shares: the steps for the players, the podium, the people, and the bookkeeping. */
export class Kit {
  readonly group = new THREE.Group();
  readonly rnd: () => number;
  readonly own: { dispose(): void }[] = [];
  constructor(readonly ask: Ask, seed: number) { this.rnd = dice(seed + ask.size); }

  mesh(g: THREE.BufferGeometry, m: THREE.Material, shade = true): THREE.Mesh { const x = new THREE.Mesh(g, m); x.receiveShadow = shade; this.group.add(x); this.own.push(g); return x; }

  many(g: THREE.BufferGeometry, m: THREE.Material, at: THREE.Matrix4[], tone?: (i: number) => number): THREE.InstancedMesh {
    const x = new THREE.InstancedMesh(g, m, at.length);
    at.forEach((a, i) => { x.setMatrixAt(i, a); if (tone) x.setColorAt(i, c.setScalar(tone(i))); });
    x.frustumCulled = false; x.receiveShadow = true; this.group.add(x); this.own.push(g, x);
    return x;
  }

  stuff(p: THREE.MeshStandardMaterialParameters, patch = {}): Material { const m = inHall(new THREE.MeshStandardMaterial(p), this.ask.u, patch); this.own.push(m); return m; }
  tile(t: THREE.Texture, k: number): THREE.Texture { const x = t.clone(); x.repeat.set(k, k); x.needsUpdate = true; this.own.push(x); return x; }
  glow(color: number, power: number): THREE.MeshBasicMaterial { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }); this.own.push(m); return m; }

  /** Boards run toward the audience, measured in metres. */
  lay(g: THREE.BufferGeometry): THREE.BufferGeometry {
    const p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) uv.set([p.getX(i), p.getZ(i)], i * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  }

  /** Three curved steps for the winds, brass and drums, and the conductor's podium. */
  platform(floor: Material, side: Material, trim: Material, end: number): void {
    const { steps } = this.ask, tiers = [[steps, 0.25], [steps + 1.15, 0.5], [steps + 2.3, 0.8]];
    tiers.forEach(([r, y], i) => {
      const below = i ? tiers[i - 1][1] : 0, out = i < 2 ? tiers[i + 1][0] : end;
      this.mesh(sweep(arcPath(r, -64, 64, 56), [[0, below], [0, y]], 0.9), side);
      this.mesh(this.lay(new THREE.RingGeometry(r, out, 56, 1, Math.PI / 2 - (64 * Math.PI) / 180, (128 * Math.PI) / 180).rotateX(-Math.PI / 2).translate(0, y, 0)), floor);
      this.mesh(sweep(arcPath(r - 0.004, -64, 64, 56), [[0, y - 0.03], [-0.012, y - 0.015], [0, y + 0.004]]), trim, false);
      for (const s of [-1, 1]) {
        const a = (64 * s * Math.PI) / 180, w = out - r;
        this.mesh(new THREE.PlaneGeometry(w, y).rotateY(-a + Math.PI / 2).translate(Math.sin(a) * (r + w / 2), y / 2, -Math.cos(a) * (r + w / 2)), side);
      }
    });
    const top = this.mesh(this.lay(new THREE.BoxGeometry(1.15, 0.2, 1.05).translate(0, 0.1, 0)), side);
    top.castShadow = true;
    this.mesh(merge([rod([-0.58, 0.19, -0.53], [0.58, 0.19, -0.53], 0.012), rod([-0.58, 0.19, 0.53], [0.58, 0.19, 0.53], 0.012), rod([-0.58, 0.19, -0.53], [-0.58, 0.19, 0.53], 0.012), rod([0.58, 0.19, -0.53], [0.58, 0.19, 0.53], 0.012)]), trim);
  }

  /** Red velvet seats in rows. */
  chairs(spots: Person[], color: number): void {
    const g = merge([block([0, 0.42, 0], [0.5, 0.1, 0.46]).toNonIndexed(), block([0, 0.72, 0.24], [0.5, 0.62, 0.08]).toNonIndexed(), block([0, 0.2, 0.05], [0.44, 0.4, 0.3]).toNonIndexed()]);
    this.many(g, this.stuff({ color, roughness: 0.8, envMapIntensity: 0.35 }), spots.map((s) => new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y, s.z), Q.setFromAxisAngle(Y, s.turn), ONE)));
  }

  crowd(want: Person[]): THREE.InstancedMesh {
    const { rnd } = this, g = merge([capsule([-0.1, 0.92, 0], [0.1, 0.92, 0], 0.1, 0.1, 7), capsule([0, 0.55, 0.02], [0, 0.88, 0], 0.17, 0.15, 7), capsule([0, 1.13, -0.01], [0, 1.18, -0.02], 0.095, 0.1, 8), capsule([0.17, 0.72, -0.16], [0.05, 0.84, -0.3], 0.04, 0.035, 5), capsule([-0.17, 0.72, -0.16], [-0.05, 0.84, -0.3], 0.04, 0.035, 5)]);
    const m = new THREE.ShaderMaterial({ uniforms: this.ask.u as any, vertexShader: CROWD_V, fragmentShader: CROWD_F });
    const info = new Float32Array(want.length * 2), cols = new Float32Array(want.length * 3);
    const mesh = this.many(g, m, want.map((s) => { const k = 0.94 + rnd() * 0.14; return new THREE.Matrix4().compose(new THREE.Vector3(s.x + (rnd() - 0.5) * 0.08, s.y, s.z), Q.setFromAxisAngle(Y, s.turn + (rnd() - 0.5) * 0.3), new THREE.Vector3(k, k, k)); }));
    want.forEach((_, i) => { info.set([i, rnd()], i * 2); c.set(TINTS[(rnd() * TINTS.length) | 0]); cols.set([c.r, c.g, c.b], i * 3); });
    g.setAttribute('aSeat', new THREE.InstancedBufferAttribute(info, 2)); g.setAttribute('aColor', new THREE.InstancedBufferAttribute(cols, 3));
    this.own.push(m);
    return mesh;
  }

  /** Soft shadows under chairs and players, painted once onto a plan of the floor. */
  shadows(R: number, span: number): void {
    const { u, seats } = this.ask;
    u.uBake.value?.dispose();
    u.uBake.value = bakeFloor([...seats.flatMap((s) => [{ x: s.x, z: s.z, r: 0.62, k: 0.5 }, { x: s.x + Math.sin(s.turn) * 0.65, z: s.z + Math.cos(s.turn) * 0.65, r: 0.3, k: 0.28 }]), { x: 0, z: 0, r: 1.15, k: 0.75 }], span, R);
    u.uSpan.value = span;
  }

  dispose = (): void => { this.own.forEach((o) => o.dispose()); };
}
