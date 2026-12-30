import * as THREE from 'three';
import type { SizeId } from '../types';
import type { Seat } from './players';
import { arcPath, block, capsule, merge, rod, sweep, turned } from './geometry';
import { bakeFloor, boards, dice, inHall } from './light';
import type { Uniforms } from './light';
import { CROWD_F, CROWD_V } from './shaders';

/** The room, built from numbers. Ask for a bigger orchestra and you get a bigger hall. */
export interface Hall {
  group: THREE.Group; crowd: THREE.InstancedMesh; pipes: THREE.InstancedMesh | null; pipeGlow: Float32Array;
  radius: number; deep: number; high: number; lampTop: number; dispose(): void;
}

let wood: ReturnType<typeof boards> | null = null, panel: ReturnType<typeof boards> | null = null;

const TINTS = [0xffc89a, 0xe8b088, 0xc9a2d8, 0x9fb6e8, 0xf0c2b0, 0xb8c9a8];

export function buildHall(size: SizeId, seats: Seat[], steps: number, u: Uniforms, people: number, rich: boolean): Hall {
  const group = new THREE.Group(), rnd = dice(71 + size);
  const R = steps + 4.0, wall = R + 1.1, deep = [13, 18, 24, 30][size], high = [7.5, 9.5, 12, 14.5][size], front = 2.5;
  const own: { dispose(): void }[] = [];
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, shade = true) => { const x = new THREE.Mesh(g, m); x.receiveShadow = shade; group.add(x); own.push(g); return x; };

  wood ??= boards(1024, 16, 5, [94, 60, 36]);
  panel ??= boards(512, 5, 11, [84, 42, 24]);
  const tile = (t: THREE.Texture, k: number) => { const c = t.clone(); c.repeat.set(k, k); c.needsUpdate = true; own.push(c); return c; };
  const floorM = inHall(new THREE.MeshStandardMaterial({ map: tile(wood.map, 0.34), bumpMap: tile(wood.bump, 0.34), bumpScale: 0.6, roughness: 0.3, envMapIntensity: 0.6 }), u, { floor: true });
  const panelM = inHall(new THREE.MeshStandardMaterial({ map: tile(panel.map, 0.5), roughness: 0.42, envMapIntensity: 0.55, side: THREE.DoubleSide }), u);
  const slatM = inHall(new THREE.MeshStandardMaterial({ color: 0x5e2d18, roughness: 0.4, envMapIntensity: 0.55 }), u);
  const plaster = inHall(new THREE.MeshStandardMaterial({ color: 0x2a1612, roughness: 0.85, envMapIntensity: 0.4, side: THREE.DoubleSide }), u);
  const cream = inHall(new THREE.MeshStandardMaterial({ color: 0x9a7a58, roughness: 0.55, envMapIntensity: 0.5, side: THREE.DoubleSide }), u);
  const gilt = inHall(new THREE.MeshStandardMaterial({ color: 0xb8842f, roughness: 0.5, metalness: 0.9, envMapIntensity: 1.1, side: THREE.DoubleSide }), u);
  const carpet = inHall(new THREE.MeshStandardMaterial({ color: 0x3a0d14, roughness: 0.95, envMapIntensity: 0.2 }), u);
  const bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc27a).multiplyScalar(3.2) });
  own.push(floorM, panelM, slatM, plaster, cream, gilt, carpet, bulb);

  // platform: a wide apron with a curved front edge, then three steps for the winds and drums
  const apron = new THREE.Shape();
  apron.moveTo(-wall, 0.6);
  apron.absarc(0, 0, wall, Math.PI, 0, true);
  apron.lineTo(wall, 0.6);
  apron.lineTo(wall, -0.6);
  apron.quadraticCurveTo(wall * 0.5, -front - 0.2, 0, -front - 0.2);
  apron.quadraticCurveTo(-wall * 0.5, -front - 0.2, -wall, -0.6);
  const lay = (g: THREE.BufferGeometry) => { // boards run toward the audience, measured in metres
    const p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) uv.set([p.getX(i), p.getZ(i)], i * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  };
  mesh(lay(new THREE.ShapeGeometry(apron, 40).rotateX(-Math.PI / 2)), floorM);
  const lip: [number, number][] = Array.from({ length: 41 }, (_, i) => { const t = i / 40, x = wall * (1 - 2 * t); return [x, 0.6 + (front - 0.4) * (1 - (x / wall) ** 2)]; });
  mesh(sweep(lip, [[0, 0], [0.05, 0], [0.05, -0.06], [0, -0.06], [0, -1.25]]), panelM);
  mesh(sweep(lip, [[0.06, -0.005], [0.075, -0.02], [0.06, -0.035]]), gilt, false);
  const tiers = [[steps, 0.25], [steps + 1.15, 0.5], [steps + 2.3, 0.8]];
  tiers.forEach(([r, y], i) => {
    const below = i ? tiers[i - 1][1] : 0, end = i < 2 ? tiers[i + 1][0] : wall;
    const g = sweep(arcPath(r, -64, 64, 56), [[0, below], [0, y]], 0.9);
    mesh(g, panelM);
    const top = new THREE.RingGeometry(r, end, 56, 1, Math.PI / 2 - (64 * Math.PI) / 180, (128 * Math.PI) / 180).rotateX(-Math.PI / 2).translate(0, y, 0);
    mesh(lay(top), floorM);
    mesh(sweep(arcPath(r - 0.004, -64, 64, 56), [[0, y - 0.03], [-0.012, y - 0.015], [0, y + 0.004]]), gilt, false);
    for (const s of [-1, 1]) { // close the ends
      const a = (64 * s * Math.PI) / 180, w = end - r;
      const q = new THREE.PlaneGeometry(w, y).rotateY(-a + (s > 0 ? Math.PI / 2 : Math.PI / 2)).translate(Math.sin(a) * (r + w / 2), y / 2, -Math.cos(a) * (r + w / 2));
      mesh(q, panelM);
    }
  });
  // podium
  const pod = new THREE.Group();
  const top = new THREE.Mesh(lay(new THREE.BoxGeometry(1.15, 0.2, 1.05).translate(0, 0.1, 0)), panelM);
  const trim = new THREE.Mesh(merge([rod([-0.58, 0.19, -0.53], [0.58, 0.19, -0.53], 0.012), rod([-0.58, 0.19, 0.53], [0.58, 0.19, 0.53], 0.012), rod([-0.58, 0.19, -0.53], [-0.58, 0.19, 0.53], 0.012), rod([0.58, 0.19, -0.53], [0.58, 0.19, 0.53], 0.012)]), gilt);
  top.castShadow = top.receiveShadow = true;
  pod.add(top, trim); group.add(pod); own.push(top.geometry, trim.geometry);

  // back wall: a shell of wooden ribs, each a little deeper or shallower than the next, to scatter the sound
  const shell = 104;
  mesh(new THREE.CylinderGeometry(wall + 0.35, wall + 0.35, high, 72, 1, true, Math.PI - (shell * Math.PI) / 180, (2 * shell * Math.PI) / 180).translate(0, high / 2, 0), plaster);
  const organ = size >= 2, ribTop = organ ? high * 0.36 : high * 0.82;
  const n = Math.round(wall * 2 * ((shell * Math.PI) / 180) / 0.3), rib = new THREE.BoxGeometry(0.17, 1, 0.3).translate(0, 0.5, 0);
  const ribs = new THREE.InstancedMesh(rib, slatM, n * 2), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = ((-shell + (2 * shell * (i + 0.5)) / n) * Math.PI) / 180, d = 0.16 * Math.sin(i * 0.61) + 0.1 * Math.sin(i * 1.73 + 2);
    const cut = ribTop * (0.62 + 0.12 * Math.sin(i * 0.23) ** 2);
    for (let k = 0; k < 2; k++) {
      const r = wall + 0.12 + d * (k ? -0.7 : 1), y0 = k ? cut + 0.05 : 0.0, h = k ? ribTop - cut : cut;
      M.compose(new THREE.Vector3(Math.sin(a) * r, y0, -Math.cos(a) * r), Q.setFromAxisAngle(Y, -a), new THREE.Vector3(1, h, 1));
      ribs.setMatrixAt(i * 2 + k, M);
      ribs.setColorAt(i * 2 + k, c.setScalar(0.72 + rnd() * 0.45));
    }
  }
  ribs.receiveShadow = true; group.add(ribs); own.push(rib, ribs);
  mesh(sweep(arcPath(wall + 0.05, -shell, shell, 72), [[0.3, ribTop - 0.05], [-0.25, ribTop - 0.05], [-0.32, ribTop + 0.05], [-0.32, ribTop + 0.16], [0.3, ribTop + 0.16]]), cream);

  // the organ, for halls large enough to have one
  let pipes: THREE.InstancedMesh | null = null, pipeGlow = new Float32Array(0);
  if (organ) {
    const count = size === 3 ? 75 : 57, half = (count - 1) / 2, base = ribTop + 0.2;
    const g = turned([[0.12, 0], [0.5, 0.13], [0.5, 1], [0.44, 1], [0.44, 0.9]], [0, 0, 0], [0, 1, 0], 14);
    const m = inHall(new THREE.MeshStandardMaterial({ color: 0xe8c07a, metalness: 1, roughness: 0.24, envMapIntensity: 1.25, side: THREE.DoubleSide }), u);
    pipes = new THREE.InstancedMesh(g, m, count);
    pipeGlow = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const s = (i - half) / half, a = s * 0.62, tower = Math.abs(((Math.abs(s) * 3.0 + 0.5) % 1) - 0.5) * 2;
      const h = (high - base - 0.9) * (0.5 + 0.5 * tower ** 1.6 * (1 - 0.32 * Math.abs(s))), w = 0.1 + 0.19 * (h / high);
      const r = wall - 0.25 - 0.3 * tower;
      M.compose(new THREE.Vector3(Math.sin(a) * r, base, -Math.cos(a) * r), Q.setFromAxisAngle(Y, -a), new THREE.Vector3(w * 1.5, h, w * 1.5));
      pipes.setMatrixAt(i, M);
      pipes.setColorAt(i, c.setScalar(0.9));
    }
    group.add(pipes); own.push(g, m, pipes);
  }

  // side walls and balconies, running round the back like a horseshoe
  const za = -Math.cos(((180 - shell) * Math.PI) / 180) * 0 + Math.sin(((shell - 90) * Math.PI) / 180) * wall, xw = wall;
  const side = (inset: number): [number, number][] => {
    const x = xw - inset, zEnd = deep - x * 0.75, p: [number, number][] = [[x, za - 0.4]];
    for (let i = 1; i < 8; i++) p.push([x, za + ((zEnd - za) * i) / 8]);
    for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI; p.push([Math.cos(a) * x, zEnd + Math.sin(a) * x * 0.75]); }
    for (let i = 7; i >= 0; i--) p.push([-x, za + ((zEnd - za) * i) / 8]);
    return p;
  };
  mesh(sweep(side(-0.3), [[0, -1.3], [0, high]]), plaster);
  const lamps: THREE.Vector3[] = [], gallery: { x: number; y: number; z: number; turn: number }[] = [];
  const floors = [0, 1, 2, 3][size];
  for (let f = 0; f < floors; f++) {
    const y = [2.7, 5.3, 7.9][f], inset = 1.9 - f * 0.25, path = side(inset);
    mesh(sweep(path, [[0.5, y - 0.34], [0.12, y - 0.34], [-0.05, y - 0.2], [-0.1, y + 0.1], [-0.02, y + 0.5], [-0.1, y + 0.56], [-0.1, y + 0.62], [0.12, y + 0.62], [0.12, y], [1.9, y]].map(([o, h]) => [o, h] as [number, number]), 0.8), cream);
    mesh(sweep(path, [[-0.12, y + 0.52], [-0.15, y + 0.57], [-0.12, y + 0.62]]), gilt, false);
    mesh(sweep(path, [[-0.1, y + 0.02], [-0.13, y + 0.05], [-0.1, y + 0.08]]), gilt, false);
    mesh(sweep(side(-0.28), [[0, y - 0.9], [-0.18, y - 0.82], [0, y - 0.74]]), gilt, false);
    let gap = 0;
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1], [bx, bz] = path[i], l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l, nz = -(bx - ax) / l;
      for (let s = gap; s < l; s += 1.5) lamps.push(new THREE.Vector3(ax + ((bx - ax) * s) / l - nx * 0.17, y + 0.28, az + ((bz - az) * s) / l - nz * 0.17));
      gap = 1.5 - ((l - gap) % 1.5);
      for (let s = 0.3; s < l; s += 0.62) { const px = ax + ((bx - ax) * s) / l + nx * 0.55, pz = az + ((bz - az) * s) / l + nz * 0.55; if (rnd() < 0.86) gallery.push({ x: px, y: y + 0.02, z: pz, turn: Math.atan2(px, pz + 3) }); }
    }
  }
  // wall lamps for every hall
  for (const s of [-1, 1]) for (let z = -1; z < deep - 5; z += 3) lamps.push(new THREE.Vector3(s * (xw + 0.12), 1.9, z));
  const lampG = new THREE.SphereGeometry(0.055, 8, 6), lampI = new THREE.InstancedMesh(lampG, bulb, lamps.length);
  lamps.forEach((p, i) => lampI.setMatrixAt(i, M.makeTranslation(p)));
  group.add(lampI); own.push(lampG, lampI);

  // ceiling: a dark vault with ribs, and curved reflectors floating over the players
  mesh(new THREE.PlaneGeometry(xw * 2 + 1, deep + wall * 2).rotateX(Math.PI / 2).translate(0, high, deep / 2 - wall / 2), plaster);
  for (let z = -wall * 0.6; z < deep; z += 2.6) mesh(block([0, high - 0.16, z], [xw * 2, 0.32, 0.22]), cream);
  const cloud = new THREE.SphereGeometry(4.2, 28, 5, 0, Math.PI * 2, 0, 0.3).scale(1, 0.7, 1).translate(0, -3.3, 0);
  const discs: [number, number, number][] = [[0, -0.42, 1.15], [-0.42, -0.2, 0.95], [0.42, -0.2, 0.95], [-0.25, -0.68, 0.85], [0.25, -0.68, 0.85], [0, 0.05, 0.9]];
  const clouds = new THREE.InstancedMesh(cloud, panelM, discs.length), rims: THREE.BufferGeometry[] = [], drops: THREE.BufferGeometry[] = [];
  const lampTop = high - 1.7;
  discs.forEach(([x, z, k], i) => {
    const s = (k * wall) / 11, y = lampTop + 0.35 + (i % 3) * 0.16;
    M.compose(new THREE.Vector3(x * wall, y, z * wall), Q.identity(), new THREE.Vector3(s, s, s));
    clouds.setMatrixAt(i, M);
    rims.push(new THREE.TorusGeometry(1.24 * s, 0.02, 6, 48).rotateX(Math.PI / 2).translate(x * wall, y - 0.49 * s, z * wall));
    for (let q = 0; q < 5; q++) { const a = (q / 5) * 6.283; drops.push(new THREE.SphereGeometry(0.05, 8, 6).translate(x * wall + Math.cos(a) * 0.8 * s, y - 0.4 * s, z * wall + Math.sin(a) * 0.8 * s)); }
  });
  group.add(clouds); own.push(cloud, clouds);
  mesh(merge(rims), gilt, false); mesh(merge(drops), bulb, false);

  // the floor of the house, sloping up, with rows of seats and people in them
  const floorY = -1.2, slope = [0.05, 0.06, 0.07, 0.075][size], g0 = new THREE.PlaneGeometry(xw * 2 + 0.6, deep + 6, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, deep / 2 + 1);
  { const p = g0.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, floorY + Math.max(0, p.getZ(i) - 3.4) * slope); g0.computeVertexNormals(); }
  mesh(g0, carpet);
  const spots: { x: number; y: number; z: number; turn: number }[] = [];
  for (let z = 5.1; z < deep - 1.6; z += 1.05) {
    const zc = deep - xw * 0.75, half = z > zc ? xw * Math.sqrt(Math.max(0, 1 - ((z - zc) / (xw * 0.75)) ** 2)) : xw;
    for (let x = -half + 1.0; x <= half - 1.0; x += 0.62) if (Math.abs(x) > 0.75) spots.push({ x: x + ((z * 10) % 2 > 1 ? 0.2 : 0), y: floorY + (z - 3.4) * slope, z, turn: Math.atan2(x, z + 3) });
  }
  const chairG = merge([block([0, 0.42, 0], [0.5, 0.1, 0.46]).toNonIndexed(), block([0, 0.72, 0.24], [0.5, 0.62, 0.08]).toNonIndexed(), block([0, 0.2, 0.05], [0.44, 0.4, 0.3]).toNonIndexed()]);
  const velvet = inHall(new THREE.MeshStandardMaterial({ color: 0x7a1524, roughness: 0.8, envMapIntensity: 0.35 }), u);
  const chairs = new THREE.InstancedMesh(chairG, velvet, spots.length);
  spots.forEach((s, i) => chairs.setMatrixAt(i, M.compose(new THREE.Vector3(s.x, s.y, s.z), Q.setFromAxisAngle(Y, s.turn), new THREE.Vector3(1, 1, 1))));
  group.add(chairs); own.push(chairG, velvet, chairs);

  // someone in most seats; the galleries fill first because the conductor can see them
  const want = [...gallery.sort(() => rnd() - 0.5).slice(0, Math.round(people * 0.4)), ...spots.filter(() => rnd() < 0.9).sort((a, b) => a.z - b.z)].slice(0, people);
  const bodyG = merge([capsule([-0.1, 0.92, 0], [0.1, 0.92, 0], 0.1, 0.1, 7), capsule([0, 0.55, 0.02], [0, 0.88, 0], 0.17, 0.15, 7), capsule([0, 1.13, -0.01], [0, 1.18, -0.02], 0.095, 0.1, 8), capsule([0.17, 0.72, -0.16], [0.05, 0.84, -0.3], 0.04, 0.035, 5), capsule([-0.17, 0.72, -0.16], [-0.05, 0.84, -0.3], 0.04, 0.035, 5)]);
  const crowdM = new THREE.ShaderMaterial({ uniforms: u as any, vertexShader: CROWD_V, fragmentShader: CROWD_F });
  const crowd = new THREE.InstancedMesh(bodyG, crowdM, want.length), info = new Float32Array(want.length * 2), cols = new Float32Array(want.length * 3);
  want.forEach((s, i) => {
    const k = 0.94 + rnd() * 0.14;
    crowd.setMatrixAt(i, M.compose(new THREE.Vector3(s.x + (rnd() - 0.5) * 0.08, s.y, s.z), Q.setFromAxisAngle(Y, s.turn + (rnd() - 0.5) * 0.3), new THREE.Vector3(k, k, k)));
    info.set([i, rnd()], i * 2);
    c.set(TINTS[(rnd() * TINTS.length) | 0]); cols.set([c.r, c.g, c.b], i * 3);
  });
  bodyG.setAttribute('aSeat', new THREE.InstancedBufferAttribute(info, 2));
  bodyG.setAttribute('aColor', new THREE.InstancedBufferAttribute(cols, 3));
  crowd.frustumCulled = chairs.frustumCulled = ribs.frustumCulled = false;
  group.add(crowd); own.push(bodyG, crowdM, crowd);

  // soft shadows, painted once
  const span = (wall + 1) * 2;
  const bake = bakeFloor([...seats.flatMap((s) => [{ x: s.x, z: s.z, r: 0.62, k: 0.5 }, { x: s.x + Math.sin(s.turn) * 0.65, z: s.z + Math.cos(s.turn) * 0.65, r: 0.3, k: 0.28 }]), { x: 0, z: 0, r: 1.15, k: 0.75 }], span, R);
  u.uBake.value?.dispose();
  u.uBake.value = bake; u.uSpan.value = span;
  void rich;

  return { group, crowd, pipes, pipeGlow, radius: R, deep, high, lampTop, dispose() { own.forEach((o) => o.dispose()); } };
}
