import * as THREE from 'three';
import { arcPath, block, merge, sweep, turned } from '../stage/geometry';
import { boards } from '../stage/light';
import { Kit, M, ONE, Q, timber, Y } from './kit';
import type { Ask, Hall, Person } from './kit';

/** The modern wooden hall: a shell of ribs, an organ, balconies like a horseshoe. Our own invention. */
export default function wooden(ask: Ask): Hall {
  const { size, steps, people } = ask, k = new Kit(ask, 71), { rnd } = k, c = new THREE.Color();
  const mesh = k.mesh.bind(k), group = k.group, own = k.own;
  const R = steps + 4.0, wall = R + 1.1, deep = [13, 18, 24, 30][size], high = [7.5, 9.5, 12, 14.5][size], front = 2.5;
  const wood = timber('oak', () => boards(1024, 16, 5, [94, 60, 36])), panel = timber('walnut', () => boards(512, 5, 11, [84, 42, 24]));
  const floorM = k.stuff({ map: k.tile(wood.map, 0.34), bumpMap: k.tile(wood.bump, 0.34), bumpScale: 0.6, roughness: 0.3, envMapIntensity: 0.6 }, { floor: true });
  const panelM = k.stuff({ map: k.tile(panel.map, 0.5), roughness: 0.42, envMapIntensity: 0.55, side: THREE.DoubleSide });
  const slatM = k.stuff({ color: 0x5e2d18, roughness: 0.4, envMapIntensity: 0.55 });
  const plaster = k.stuff({ color: 0x2a1612, roughness: 0.85, envMapIntensity: 0.4, side: THREE.DoubleSide });
  const cream = k.stuff({ color: 0x9a7a58, roughness: 0.55, envMapIntensity: 0.5, side: THREE.DoubleSide });
  const gilt = k.stuff({ color: 0xb8842f, roughness: 0.5, metalness: 0.9, envMapIntensity: 1.1, side: THREE.DoubleSide });
  const carpet = k.stuff({ color: 0x3a0d14, roughness: 0.95, envMapIntensity: 0.2 });
  const bulb = k.glow(0xffc27a, 3.2);

  // platform: a wide apron with a curved front edge, then three steps for the winds and drums
  const apron = new THREE.Shape();
  apron.moveTo(-wall, 0.6);
  apron.absarc(0, 0, wall, Math.PI, 0, true);
  apron.lineTo(wall, 0.6);
  apron.lineTo(wall, -0.6);
  apron.quadraticCurveTo(wall * 0.5, -front - 0.2, 0, -front - 0.2);
  apron.quadraticCurveTo(-wall * 0.5, -front - 0.2, -wall, -0.6);
  mesh(k.lay(new THREE.ShapeGeometry(apron, 40).rotateX(-Math.PI / 2)), floorM);
  const lip: [number, number][] = Array.from({ length: 41 }, (_, i) => { const t = i / 40, x = wall * (1 - 2 * t); return [x, 0.6 + (front - 0.4) * (1 - (x / wall) ** 2)]; });
  mesh(sweep(lip, [[0, 0], [0.05, 0], [0.05, -0.06], [0, -0.06], [0, -1.25]]), panelM);
  mesh(sweep(lip, [[0.06, -0.005], [0.075, -0.02], [0.06, -0.035]]), gilt, false);
  k.platform(floorM, panelM, gilt, wall);

  // back wall: a shell of wooden ribs, each a little deeper or shallower than the next, to scatter the sound
  const shell = 104;
  mesh(new THREE.CylinderGeometry(wall + 0.35, wall + 0.35, high, 72, 1, true, Math.PI - (shell * Math.PI) / 180, (2 * shell * Math.PI) / 180).translate(0, high / 2, 0), plaster);
  const organ = size >= 2, ribTop = organ ? high * 0.36 : high * 0.82;
  const n = Math.round(wall * 2 * ((shell * Math.PI) / 180) / 0.3), rib = new THREE.BoxGeometry(0.17, 1, 0.3).translate(0, 0.5, 0);
  const ribs = new THREE.InstancedMesh(rib, slatM, n * 2);
  for (let i = 0; i < n; i++) {
    const a = ((-shell + (2 * shell * (i + 0.5)) / n) * Math.PI) / 180, d = 0.16 * Math.sin(i * 0.61) + 0.1 * Math.sin(i * 1.73 + 2);
    const cut = ribTop * (0.62 + 0.12 * Math.sin(i * 0.23) ** 2);
    for (let f = 0; f < 2; f++) {
      const r = wall + 0.12 + d * (f ? -0.7 : 1), y0 = f ? cut + 0.05 : 0.0, h = f ? ribTop - cut : cut;
      M.compose(new THREE.Vector3(Math.sin(a) * r, y0, -Math.cos(a) * r), Q.setFromAxisAngle(Y, -a), new THREE.Vector3(1, h, 1));
      ribs.setMatrixAt(i * 2 + f, M);
      ribs.setColorAt(i * 2 + f, c.setScalar(0.72 + rnd() * 0.45));
    }
  }
  ribs.receiveShadow = true; group.add(ribs); own.push(rib, ribs);
  mesh(sweep(arcPath(wall + 0.05, -shell, shell, 72), [[0.3, ribTop - 0.05], [-0.25, ribTop - 0.05], [-0.32, ribTop + 0.05], [-0.32, ribTop + 0.16], [0.3, ribTop + 0.16]]), cream);

  // the organ, for halls large enough to have one
  let pipes: THREE.InstancedMesh | null = null, pipeGlow = new Float32Array(0);
  if (organ) {
    const count = size === 3 ? 75 : 57, half = (count - 1) / 2, base = ribTop + 0.2;
    const g = turned([[0.12, 0], [0.5, 0.13], [0.5, 1], [0.44, 1], [0.44, 0.9]], [0, 0, 0], [0, 1, 0], 14);
    const m = k.stuff({ color: 0xe8c07a, metalness: 1, roughness: 0.24, envMapIntensity: 1.25, side: THREE.DoubleSide });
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
    group.add(pipes); own.push(g, pipes);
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
  const lamps: THREE.Vector3[] = [], gallery: Person[] = [];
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
  discs.forEach(([x, z, big], i) => {
    const s = (big * wall) / 11, y = lampTop + 0.35 + (i % 3) * 0.16;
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
  const spots: Person[] = [];
  for (let z = 5.1; z < deep - 1.6; z += 1.05) {
    const zc = deep - xw * 0.75, half = z > zc ? xw * Math.sqrt(Math.max(0, 1 - ((z - zc) / (xw * 0.75)) ** 2)) : xw;
    for (let x = -half + 1.0; x <= half - 1.0; x += 0.62) if (Math.abs(x) > 0.75) spots.push({ x: x + ((z * 10) % 2 > 1 ? 0.2 : 0), y: floorY + (z - 3.4) * slope, z, turn: Math.atan2(x, z + 3) });
  }
  k.chairs(spots, 0x7a1524);

  // someone in most seats; the galleries fill first because the conductor can see them
  const crowd = k.crowd([...gallery.sort(() => rnd() - 0.5).slice(0, Math.round(people * 0.4)), ...spots.filter(() => rnd() < 0.9).sort((a, b) => a.z - b.z)].slice(0, people));
  ribs.frustumCulled = false;
  k.shadows(R, (wall + 1) * 2);
  void ONE;
  return {
    group, crowd, pipes, pipeGlow, radius: R, deep, high, lampTop,
    mood: { sky: 0x050304, key: 0xffd2a0, keyPower: 1, keyFrom: [R * 0.28, high * 1.05, 5.5], env: 1, hemi: [0x55638f, 0x3a1a0c, 0.16], beams: 1 },
    spots: {},
    way: { pos: [[-R * 0.18, high * 0.36, deep * 0.3], [-R * 0.66, 2.5, 0.4], [-R * 0.3, 1.95, 1.3]], look: [[0, 1.6, -R * 0.4], [-R * 0.1, 1.0, -R * 0.42], [R * 0.12, 1.05, -R * 0.45]] },
    dispose: k.dispose,
  };
}
