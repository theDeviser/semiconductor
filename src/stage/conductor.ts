import * as THREE from 'three';
import type { Frame } from '../types';
import { capsule, merge, of, rod, STUFF, turned } from './geometry';
import { inHall } from './light';
import type { Uniforms } from './light';
import { TRAIL_F, TRAIL_V, YOU_F, YOU_V } from './shaders';

const UNIT = 0.4, FLOOR = 0.2, SHOULDER = 1.42;
const V = () => new THREE.Vector3();

/** You, on the podium: a figure of light that moves as you do, with a baton that writes in the air. */
export class ConductorFigure {
  readonly group = new THREE.Group();
  /** 1 faces the players, -1 has turned to the audience. Left and right on screen never swap. */
  facing = 1;
  glow = 1;
  bow = 0;
  readonly tip = V();
  private bones: THREE.InstancedMesh;
  private under: THREE.InstancedMesh;
  private baton: THREE.Mesh;
  private trails: Trail[];
  private color = { value: new THREE.Color(0xffd9a0) };
  private power = { value: 1 };
  private pose = new Map<string, THREE.Vector3>();
  private M = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);

  constructor(u: Uniforms) {
    const unit = capsule([0, 0, 0], [0, 1, 0], 1, 1, 18);
    const m = new THREE.ShaderMaterial({ uniforms: { uColor: this.color, uGlow: this.power }, vertexShader: YOU_V, fragmentShader: YOU_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.bones = new THREE.InstancedMesh(unit, m, 18);
    this.bones.frustumCulled = false;
    this.bones.renderOrder = 5;
    // drawn into depth first, so that overlapping limbs read as one body
    const under = new THREE.InstancedMesh(unit, new THREE.ShaderMaterial({ vertexShader: YOU_V, fragmentShader: 'void main(){ gl_FragColor = vec4(0.); }', colorWrite: false, transparent: true }), 18);
    under.instanceMatrix = this.bones.instanceMatrix; under.frustumCulled = false; under.renderOrder = 4.5;
    this.under = under;
    const stick = merge([of(rod([0, 0, 0], [0, 0.4, 0], 0.0055, 0.0022, 8), STUFF.hair), of(turned([[0.001, -0.05], [0.013, -0.04], [0.015, -0.015], [0.006, 0.01]], [0, 0, 0], [0, 1, 0], 10), STUFF.maple)]);
    stick.setAttribute('aSeat', new THREE.BufferAttribute(new Float32Array(stick.attributes.position.count * 2), 2));
    this.baton = new THREE.Mesh(stick, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.2, 1.9, 1.4) }));
    void inHall; void u;
    this.trails = [new Trail(0xffc983, 0.02), new Trail(0xff9d5c, 0.013)];
    this.group.add(under, this.bones, this.baton, ...this.trails.map((t) => t.mesh));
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
    this.power.value = this.glow * (0.75 + level * 0.5);
    const j = f.joints, k = 1 - Math.exp(-dt * 26), face = this.facing;
    const sink = Math.max(-0.25, Math.min(1.2, f.crouch)) * UNIT, lean = f.lean * UNIT * 0.7;
    const bow = this.bow, cy = FLOOR + SHOULDER - sink;
    // the upper body tips forward from the hips when you bow
    const place = (name: string, x: number, y: number, z: number, amount = k) => {
      const hipY = cy - 0.52, h = y - hipY, a = bow * 1.15;
      if (h > 0) { y = hipY + h * Math.cos(a) - z * Math.sin(a) * 0.3; z = z + h * Math.sin(a); }
      return this.at(name, x + lean, y, -z * face, amount);
    };
    const J = (i: number, z: number, name: string, dx = 0, dy = 0, need = 0.35): THREE.Vector3 | null =>
      j && j[i * 3 + 2] > need ? place(name, j[i * 3] * UNIT + dx, cy + j[i * 3 + 1] * UNIT + dy, z) : null;
    const sides = [-1, 1] as const, bones: [THREE.Vector3, THREE.Vector3, number][] = [];
    const neck = place('neck', 0, cy + 0.06, 0), hip = place('hip', 0, cy - 0.54, 0);
    const head = J(0, 0.03, 'head', 0, 0.02) ?? place('head', 0, cy + 0.27, 0.02);
    head.y = Math.max(head.y, cy - 0.2);
    const sh: THREE.Vector3[] = [], hands: THREE.Vector3[] = [];
    sides.forEach((s, i) => {
      const hand = i ? f.right : f.left;
      const S = J(3 + i, 0, `s${i}`) ?? place(`s${i}`, s * 0.5 * UNIT, cy, 0);
      const seen = hand.seen, hx = seen ? hand.x * UNIT : s * 0.24, hy = seen ? hand.y * UNIT : -0.62;
      const reach = Math.hypot(hx - s * 0.5 * UNIT, hy), cap = 0.66, sc = reach > cap ? cap / reach : 1;
      const far = seen ? 0.12 + Math.sqrt(Math.max(0, cap * cap - Math.min(cap, reach) ** 2)) * 0.55 : 0.04;
      const H = place(`h${i}`, s * 0.5 * UNIT + (hx - s * 0.5 * UNIT) * sc, cy + hy * sc, far, seen ? 1 - Math.exp(-dt * 45) : k * 0.3);
      const E = J(5 + i, far * 0.45, `e${i}`, 0, 0, 0.5) ?? place(`e${i}`, (S.x - lean + H.x - lean) / 2 + s * 0.12, (S.y + H.y) / 2 - 0.12, far * 0.4);
      sh.push(S); hands.push(H);
      bones.push([S, E, 0.047], [E, H, 0.036]);
      const hx2 = hip.x + s * 0.09;
      const knee = place(`k${i}`, s * 0.13, (cy - 0.54 + FLOOR) / 2 + sink * 0.1, 0.02 + sink * 0.5);
      const foot = this.at(`f${i}`, s * 0.15, FLOOR + 0.04, 0, 1);
      bones.push([new THREE.Vector3(hx2, hip.y, hip.z), knee, 0.075], [knee, foot, 0.05]);
    });
    const chest = V().lerpVectors(hip, neck, 0.72);
    bones.push([hip, chest, 0.112], [V().lerpVectors(sh[0], chest, 0.45), V().lerpVectors(sh[1], chest, 0.45), 0.1], [sh[0], sh[1], 0.058], [neck, head, 0.042]);
    let n = 0;
    const d = V(), scale = V();
    for (const [a, b, r] of bones) {
      d.subVectors(b, a); const l = Math.max(0.02, d.length());
      this.M.compose(a, this.q.setFromUnitVectors(this.up, d.divideScalar(l)), scale.set(r, l, r));
      this.bones.setMatrixAt(n++, this.M);
    }
    // head
    this.M.compose(V().copy(head).add(new THREE.Vector3(0, -0.01, 0)), this.q.identity(), scale.set(0.094, 0.06, 0.1));
    this.bones.setMatrixAt(n++, this.M);
    this.bones.count = this.under.count = n;
    this.bones.instanceMatrix.needsUpdate = true;

    const H = hands[1], E = this.pose.get('e1')!;
    const dir = V().subVectors(H, E).normalize().multiplyScalar(0.55).add(new THREE.Vector3(-0.22, 0.42, -0.55 * face)).normalize();
    this.baton.position.copy(H);
    this.baton.quaternion.setFromUnitVectors(this.up, dir);
    this.baton.visible = f.right.seen;
    this.tip.copy(H).addScaledVector(dir, 0.4);
    this.trails[0].push(this.tip, now, cam, f.right.seen, this.glow * (0.5 + level));
    this.trails[1].push(hands[0], now, cam, f.left.seen, this.glow * 0.6 * (0.4 + level));
  }

  tint(c: THREE.Color): void { this.color.value.copy(c).lerp(new THREE.Color(0xffe3b8), 0.6); }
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
