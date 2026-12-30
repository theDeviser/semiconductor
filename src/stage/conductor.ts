import * as THREE from 'three';
import type { Frame } from '../types';
import { merge, of, rod, STUFF, turned } from './geometry';
import { TRAIL_F, TRAIL_V, RODS, YOU_F, YOU_V } from './shaders';

const UNIT = 0.4, FLOOR = 0.2, SHOULDER = 1.42;
const V = () => new THREE.Vector3();

/** You, on the podium: a figure of light that moves as you do, with a baton that writes in the air. */
export class ConductorFigure {
  readonly group = new THREE.Group();
  /** 1 faces the players, -1 has turned to the audience. Left and right on screen never swap. */
  facing = 1;
  glow = 1;
  /** Seen through your own eyes: only the arms, held a little further out so that they stay in view. */
  first = false;
  bow = 0;
  /** Where this figure stands, for a teacher beside you. */
  readonly beside = V();
  readonly tip = V();
  private body: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial>;
  private A = Array.from({ length: RODS }, () => new THREE.Vector4());
  private B = Array.from({ length: RODS }, () => new THREE.Vector4());
  private baton: THREE.Mesh;
  private trails: Trail[];
  private color = { value: new THREE.Color(0xffd9a0) };
  private power = { value: 1 };
  /** Seen from outside you are solid light. Your own arms are thin, so that you can see past them. */
  private solid = { value: 1 };
  private pose = new Map<string, THREE.Vector3>();
  private up = new THREE.Vector3(0, 1, 0);

  constructor(steps: number) {
    this.body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({
      uniforms: { uColor: this.color, uGlow: this.power, uA: { value: this.A }, uB: { value: this.B }, uLo: { value: V() }, uHi: { value: V() }, uTime: { value: 0 }, uSolid: this.solid, uVP: { value: new THREE.Matrix4() } },
      vertexShader: YOU_V, fragmentShader: YOU_F, defines: { STEPS: steps }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    this.body.frustumCulled = false; this.body.renderOrder = 5;
    const stick = merge([of(rod([0, 0, 0], [0, 0.4, 0], 0.0055, 0.0022, 8), STUFF.hair), of(turned([[0.001, -0.05], [0.013, -0.04], [0.015, -0.015], [0.006, 0.01]], [0, 0, 0], [0, 1, 0], 10), STUFF.maple)]);
    stick.setAttribute('aSeat', new THREE.BufferAttribute(new Float32Array(stick.attributes.position.count * 2), 2));
    this.baton = new THREE.Mesh(stick, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.2, 1.9, 1.4) }));
    this.trails = [new Trail(0xffc983, 0.02), new Trail(0xff9d5c, 0.013)];
    this.group.add(this.body, this.baton, ...this.trails.map((t) => t.mesh));
    this.group.visible = false;
  }

  private at(name: string, x: number, y: number, z: number, k: number): THREE.Vector3 {
    let p = this.pose.get(name);
    if (!p) this.pose.set(name, (p = new THREE.Vector3(x, y, z)));
    return p.lerp(new THREE.Vector3(x, y, z), k);
  }

  update(f: Frame | null, dt: number, now: number, cam: THREE.Camera, level: number): void {
    if (!f) { this.group.visible = false; return; }
    this.group.visible = true;
    this.power.value = this.glow * (0.75 + level * 0.5); this.solid.value += ((this.first ? 0 : 1) - this.solid.value) * (1 - Math.exp(-dt * 8));
    const j = f.joints, k = 1 - Math.exp(-dt * 26), face = this.facing;
    const sink = Math.max(-0.25, Math.min(1.2, f.crouch)) * UNIT, lean = f.lean * UNIT * 0.7;
    const bow = this.bow, cy = FLOOR + SHOULDER - sink;
    // the upper body tips forward from the hips when you bow
    const place = (name: string, x: number, y: number, z: number, amount = k) => {
      const hipY = cy - 0.52, h = y - hipY, a = bow * 1.15;
      if (h > 0) { y = hipY + h * Math.cos(a) - z * Math.sin(a) * 0.3; z = z + h * Math.sin(a); }
      return this.at(name, x + lean + this.beside.x, y + this.beside.y, -z * face + this.beside.z, amount);
    };
    const J = (i: number, z: number, name: string, dx = 0, dy = 0, need = 0.35): THREE.Vector3 | null =>
      j && j[i * 3 + 2] > need ? place(name, j[i * 3] * UNIT + dx, cy + j[i * 3 + 1] * UNIT + dy, z) : null;
    const sides = [-1, 1] as const, limbs: [THREE.Vector3, THREE.Vector3, number, number][] = [], trunk: typeof limbs = [];
    const neck = place('neck', 0, cy + 0.075, -0.005), hip = place('hip', 0, cy - 0.5, 0);
    const head = J(0, 0.03, 'head', 0, 0.02) ?? place('head', 0, cy + 0.27, 0.02);
    head.y = Math.max(head.y, cy - 0.2 + this.beside.y);
    const sh: THREE.Vector3[] = [], hands: THREE.Vector3[] = [];
    sides.forEach((s, i) => {
      const hand = i ? f.right : f.left;
      const S = J(3 + i, 0, `s${i}`) ?? place(`s${i}`, s * 0.5 * UNIT, cy, 0);
      const seen = hand.seen, hx = seen ? hand.x * UNIT : s * 0.24, hy = seen ? hand.y * UNIT : -0.62;
      const reach = Math.hypot(hx - s * 0.5 * UNIT, hy), cap = 0.66, sc = reach > cap ? cap / reach : 1;
      const far = seen ? 0.12 + Math.sqrt(Math.max(0, cap * cap - Math.min(cap, reach) ** 2)) * 0.55 + (this.first ? 0.2 : 0) : 0.04;
      const H = place(`h${i}`, s * 0.5 * UNIT + (hx - s * 0.5 * UNIT) * sc, cy + hy * sc, far, seen ? 1 - Math.exp(-dt * 45) : k * 0.3);
      const E = J(5 + i, far * 0.45, `e${i}`, 0, 0, 0.5) ?? place(`e${i}`, (S.x + H.x) / 2 - lean - this.beside.x + s * 0.12, (S.y + H.y) / 2 - this.beside.y - 0.12, far * 0.4);
      sh.push(S); hands.push(H);
      const wrist = V().subVectors(H, E); const wl = wrist.length() || 1; wrist.divideScalar(wl);
      limbs.push([S, E, 0.05, 0.036], [E, H, 0.038, 0.021], [H, V().copy(H).addScaledVector(wrist, 0.055), 0.026, 0.028]);
      const hx2 = hip.x + s * 0.06;
      const knee = place(`k${i}`, s * 0.13, (cy - 0.54 + FLOOR) / 2 + sink * 0.1, 0.02 + sink * 0.5);
      const foot = this.at(`f${i}`, s * 0.15 + this.beside.x, FLOOR + 0.04 + this.beside.y, this.beside.z, 1);
      limbs.push([new THREE.Vector3(hx2, hip.y - 0.03, hip.z), knee, 0.086, 0.052], [knee, foot, 0.052, 0.032]);
    });
    const mix = (a: THREE.Vector3, b: THREE.Vector3, t: number) => V().lerpVectors(a, b, t);
    const waist = mix(hip, neck, 0.38), chest = mix(hip, neck, 0.74), top = V().copy(neck).add(new THREE.Vector3(0, 0.02, 0));
    trunk.push([hip, waist, 0.112, 0.098], [waist, chest, 0.1, 0.13], [mix(chest, sh[0], 0.45), mix(chest, sh[1], 0.45), 0.09, 0.09], [mix(top, sh[0], 0.92), top, 0.05, 0.05], [top, mix(top, sh[1], 0.92), 0.05, 0.05], [neck, mix(neck, head, 0.7), 0.048, 0.042]);
    trunk.push([V().copy(head).add(new THREE.Vector3(0, -0.05, -0.02 * face)), V().copy(head).add(new THREE.Vector3(0, 0.035, 0)), 0.06, 0.086]);
    const lo = new THREE.Vector3(9, 9, 9), hi = new THREE.Vector3(-9, -9, -9);
    const arms = limbs.filter((_, i) => i % 5 < 3); // each side: upper arm, forearm, hand, thigh, shin
    for (let i = 0; i < RODS; i++) { this.A[i].set(0, -9, 0, 0.001); this.B[i].set(0, -9.1, 0, 0.001); }
    // the first four rods are flattened like a chest, so arms alone start after them
    (this.first ? [...Array(4).fill(null), ...arms] as typeof limbs : [...trunk, ...limbs]).slice(0, RODS).forEach((rod, i) => { if (!rod) return; const [a, b, r0, r1] = rod; this.A[i].set(a.x, a.y, a.z, r0); this.B[i].set(b.x, b.y, b.z, r1); lo.min(a).min(b); hi.max(a).max(b); });
    lo.subScalar(0.22); hi.addScalar(0.22);
    const m = this.body.material.uniforms;
    m.uLo.value.copy(lo); m.uHi.value.copy(hi); m.uTime.value = now; m.uVP.value.multiplyMatrices((cam as THREE.PerspectiveCamera).projectionMatrix, cam.matrixWorldInverse);
    this.body.position.addVectors(lo, hi).multiplyScalar(0.5); this.body.scale.subVectors(hi, lo);

    const H = hands[1], E = this.pose.get('e1')!;
    const dir = V().subVectors(H, E).normalize().multiplyScalar(0.55).add(new THREE.Vector3(-0.22, 0.42, -0.55 * face)).normalize();
    this.baton.position.copy(H);
    this.baton.quaternion.setFromUnitVectors(this.up, dir);
    this.baton.visible = f.right.seen;
    this.tip.copy(H).addScaledVector(dir, 0.4);
    this.trails[0].push(this.tip, now, cam, f.right.seen, this.glow * (0.5 + level));
    this.trails[1].push(hands[0], now, cam, f.left.seen, this.glow * 0.6 * (0.4 + level));
  }

  /** Fixes the colour, for the teacher. */
  own: THREE.Color | null = null;
  tint(c: THREE.Color): void { if (this.own) { this.color.value.copy(this.own); return; } this.color.value.copy(c).lerp(new THREE.Color(0xffe3b8), 0.6); }
}

const LONG = 56, LIFE = 0.62;

/** Light left behind in the air by a moving hand. */
class Trail {
  readonly mesh: THREE.Mesh;
  private pts: { p: THREE.Vector3; t: number }[] = [];
  private pos = new Float32Array(LONG * 6);
  private age = new Float32Array(LONG * 2);
  private glow = { value: 1 };
  constructor(color: number, private wide: number) {
    const g = new THREE.BufferGeometry(), idx: number[] = [], side = new Float32Array(LONG * 2);
    for (let i = 0; i < LONG; i++) { side[i * 2] = -1; side[i * 2 + 1] = 1; if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aAge', new THREE.BufferAttribute(this.age, 1));
    g.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(color) }, uGlow: this.glow }, vertexShader: TRAIL_V, fragmentShader: TRAIL_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  push(p: THREE.Vector3, now: number, cam: THREE.Camera, on: boolean, glow: number): void {
    this.glow.value = glow;
    if (on) { const last = this.pts[0]; if (!last || last.p.distanceToSquared(p) > 1e-5) this.pts.unshift({ p: p.clone(), t: now }); }
    while (this.pts.length > LONG || (this.pts.length && now - this.pts[this.pts.length - 1].t > LIFE)) this.pts.pop();
    const d = V(), v = V(), s = V(), n = this.pts.length;
    for (let i = 0; i < LONG; i++) {
      const a = this.pts[Math.min(i, n - 1)], b = this.pts[Math.min(i + 1, n - 1)], c = this.pts[Math.max(0, Math.min(i - 1, n - 1))];
      if (!a) { this.age[i * 2] = this.age[i * 2 + 1] = 1; continue; }
      const age = i >= n ? 1 : Math.min(1, (now - a.t) / LIFE);
      d.subVectors(b.p, c.p); v.subVectors(cam.position, a.p); s.crossVectors(d, v).normalize().multiplyScalar(this.wide * (1 - age * 0.7));
      this.pos.set([a.p.x - s.x, a.p.y - s.y, a.p.z - s.z, a.p.x + s.x, a.p.y + s.y, a.p.z + s.z], i * 6);
      this.age[i * 2] = this.age[i * 2 + 1] = age;
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = g.attributes.aAge.needsUpdate = true;
    this.mesh.visible = n > 2;
  }
}
