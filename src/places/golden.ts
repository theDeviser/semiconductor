import * as THREE from 'three';
import { block, merge, of, rod, STUFF, sweep, turned } from '../stage/geometry';
import { boards } from '../stage/light';
import { Kit, ONE, Q, timber, Y } from './kit';
import type { Ask, Hall, Person } from './kit';

/**
 * A golden, rectangular hall in the spirit of the Musikverein's Golden Hall in Vienna:
 * long, narrow and high like a shoebox, with gilded figures down both sides, a balcony
 * all the way round, high arched windows, a coffered ceiling and an organ behind the players.
 * The proportions are borrowed. Every ornament and the painted ceiling are our own.
 */
export default function golden(ask: Ask): Hall {
  const { size, steps, people } = ask, k = new Kit(ask, 1870), { rnd } = k, mesh = k.mesh.bind(k);
  const R = steps + 3.6, W = Math.max([7, 8.2, 9.6, 9.6][size], R * 0.94), H = W * 1.62, back = R + 0.9, deep = W * [2.3, 2.6, 2.9, 3.1][size], front = 2.6, sill = 3.75;
  const oak = timber('honey', () => boards(1024, 14, 21, [118, 76, 42]));
  const floorM = k.stuff({ map: k.tile(oak.map, 0.36), bumpMap: k.tile(oak.bump, 0.36), bumpScale: 0.5, roughness: 0.34, envMapIntensity: 0.7 }, { floor: true });
  const sideM = k.stuff({ map: k.tile(oak.map, 0.5), color: 0xb98a5c, roughness: 0.45, side: THREE.DoubleSide });
  const ivory = k.stuff({ color: 0x7d5526, roughness: 0.66, envMapIntensity: 0.6, side: THREE.DoubleSide });
  const pale = k.stuff({ color: 0xa47e48, roughness: 0.55, envMapIntensity: 0.7, side: THREE.DoubleSide });
  const gold = k.stuff({ color: 0xe0a038, roughness: 0.3, metalness: 1, envMapIntensity: 1.7, side: THREE.DoubleSide });
  const crimson = k.stuff({ color: 0x5a1212, roughness: 0.9, envMapIntensity: 0.3 });
  const candle = k.glow(0xffd08a, 3.4), dusk = k.glow(0x39507c, 0.24);
  const T = (x: number, y: number, z: number, turn = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, turn), ONE.clone().multiplyScalar(s));

  // platform and the floor of the house
  mesh(k.lay(new THREE.PlaneGeometry(W * 2, back + front).rotateX(-Math.PI / 2).translate(0, 0, (front - back) / 2)), floorM);
  mesh(block([0, -0.5, front - 0.05], [W * 2, 1.0, 0.1]), sideM);
  mesh(block([0, -0.03, front + 0.02], [W * 2, 0.07, 0.06]), gold, false);
  k.platform(floorM, sideM, gold, Math.hypot(W, back) + 1);
  const floorY = -1.0;
  mesh(new THREE.PlaneGeometry(W * 2, deep).rotateX(-Math.PI / 2).translate(0, floorY, front + deep / 2), crimson);

  // walls: a warm dado, a frieze, and tall panels between flat columns
  const wallPath: [number, number][] = [[W, -back], [W, deep], [-W, deep], [-W, -back], [W, -back]];
  mesh(sweep(wallPath.slice(0, 2), [[0, floorY], [0, H]]), ivory); mesh(sweep(wallPath.slice(1, 3), [[0, floorY], [0, H]]), ivory);
  mesh(sweep(wallPath.slice(2, 4), [[0, floorY], [0, H]]), ivory); mesh(sweep(wallPath.slice(3, 5), [[0, 0], [0, H]]), ivory);
  const upper = sill + 1.1, top = H - 1.0;
  for (const [y, out, h, m] of [[top, 0.42, 0.34, gold], [top - 0.5, 0.2, 0.42, pale], [H * 0.66, 0.24, 0.2, gold], [upper + 0.02, 0.1, 0.12, gold]] as [number, number, number, THREE.Material][])
    for (const s of [-1, 1]) mesh(block([s * (W - out / 2), y, (deep - back) / 2], [out, h, deep + back]), m, false);
  for (const z of [-back, deep]) { mesh(block([0, top, z + (z < 0 ? 0.2 : -0.2)], [W * 2, 0.34, 0.42]), gold, false); mesh(block([0, H * 0.66, z + (z < 0 ? 0.1 : -0.1)], [W * 2, 0.2, 0.24]), gold, false); }

  const bay = 2.75, bays: number[] = [];
  for (let z = -back + bay * 0.7; z < deep - 1; z += bay) bays.push(z);
  // flat columns, with leaves at the top
  const column = merge([block([0, 0.5, 0], [0.16, 1, 0.34]), ...[-0.1, 0, 0.1].map((x) => block([0.09, 0.5, x], [0.03, 0.96, 0.05]))]);
  const colH = top - 0.75 - upper, caps = turned([[0.17, 0], [0.2, 0.1], [0.3, 0.34], [0.34, 0.36], [0.34, 0.44], [0.2, 0.44]], [0, 0, 0], [0, 1, 0], 8);
  const at: THREE.Matrix4[] = [], capAt: THREE.Matrix4[] = [];
  for (const z of bays) for (const s of [-1, 1]) { const zz = z + bay / 2; at.push(new THREE.Matrix4().compose(new THREE.Vector3(s * (W - 0.08), upper, zz), Q.setFromAxisAngle(Y, s > 0 ? Math.PI : 0), new THREE.Vector3(1, colH, 1))); capAt.push(T(s * (W - 0.1), top - 0.98, zz)); }
  k.many(column, pale, at); k.many(caps, gold, capAt);
  // arched windows with the last of the evening behind them, and gilded panels under them
  const arch = new THREE.Shape(), aw = 0.72, ah = H * 0.17;
  arch.moveTo(-aw, 0); arch.lineTo(-aw, ah); arch.absarc(0, ah, aw, Math.PI, 0, true); arch.lineTo(aw, 0); arch.closePath();
  const pane = new THREE.ShapeGeometry(arch, 14).rotateY(-Math.PI / 2), frame = (() => {
    const pts = [new THREE.Vector3(-aw, 0, 0), new THREE.Vector3(-aw, ah * 0.5, 0), new THREE.Vector3(-aw, ah, 0)];
    for (let i = 1; i < 12; i++) { const a = Math.PI - (i / 12) * Math.PI; pts.push(new THREE.Vector3(Math.cos(a) * aw, ah + Math.sin(a) * aw, 0)); }
    pts.push(new THREE.Vector3(aw, ah, 0), new THREE.Vector3(aw, 0, 0));
    return merge([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.075, 6).rotateY(-Math.PI / 2).toNonIndexed(), block([0, 0, 0], [0.1, 0.1, aw * 2.3]).toNonIndexed(), block([0, ah * 0.55, 0], [0.05, ah * 1.1, 0.05]).toNonIndexed(), block([0, ah, 0], [0.05, 0.05, aw * 2]).toNonIndexed()]);
  })();
  const relief = merge([block([0, 0.62, 0], [0.06, 1.24, 1.5]).toNonIndexed(), new THREE.TorusGeometry(0.34, 0.05, 6, 20).rotateY(Math.PI / 2).translate(-0.05, 0.62, 0).toNonIndexed(), new THREE.SphereGeometry(0.17, 10, 8).scale(0.5, 1, 1).translate(-0.05, 0.62, 0).toNonIndexed(), ...[-1, 1].map((s) => new THREE.TorusGeometry(0.2, 0.035, 5, 14, 4).rotateY(Math.PI / 2).translate(-0.05, 0.62, s * 0.5).toNonIndexed())]);
  const wy = H * 0.66 + 0.45, wins: THREE.Matrix4[] = [], pans: THREE.Matrix4[] = [];
  for (const z of bays) for (const s of [-1, 1]) { wins.push(T(s * (W - 0.03), wy, z, s > 0 ? 0 : Math.PI)); pans.push(T(s * (W - 0.05), H * 0.66 - 1.75, z, s > 0 ? 0 : Math.PI)); }
  k.many(pane, dusk, wins); k.many(frame, gold, wins); k.many(relief, gold, pans);

  // the golden figures that stand along both sides: draped, calm, each a little different in height
  const drape = turned([[0.001, 0], [0.3, 0.0], [0.29, 0.12], [0.235, 0.7], [0.215, 1.05], [0.15, 1.34], [0.165, 1.5], [0.205, 1.68], [0.2, 1.8], [0.075, 1.93], [0.058, 2.02], [0.001, 2.03]], [0, 0, 0], [0, 1, 0], 40);
  { const p = drape.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), f = y < 1.3 ? 1 + 0.085 * Math.sin(a * 11 + y * 1.6) * Math.min(1, (1.35 - y) * 1.6) : 1 + 0.03 * Math.sin(a * 5); p.setX(i, x * f * 0.98); p.setZ(i, z * f * 0.78); } drape.computeVertexNormals(); }
  const figure = merge([drape.toNonIndexed(), new THREE.SphereGeometry(0.115, 14, 12).scale(0.9, 1.18, 0.95).translate(0, 2.13, 0.01).toNonIndexed(), new THREE.TorusGeometry(0.11, 0.035, 6, 16).rotateX(1.35).translate(0, 2.2, -0.01).toNonIndexed(), turned([[0.13, 0], [0.16, 0.05], [0.27, 0.18], [0.3, 0.24], [0.001, 0.24]], [0, 2.26, 0], [0, 1, 0], 12).toNonIndexed(), ...[-1, 1].map((s) => rod([s * 0.2, 1.76, 0], [s * 0.255, 1.2, 0.05], 0.052, 0.04, 8).toNonIndexed()), ...[-1, 1].map((s) => rod([s * 0.255, 1.2, 0.05], [s * 0.08, 1.12, 0.2], 0.04, 0.032, 8).toNonIndexed())]);
  const plinth = merge([block([0, 0.55, 0], [0.62, 1.1, 0.56]).toNonIndexed(), block([0, 1.13, 0], [0.74, 0.08, 0.68]).toNonIndexed(), block([0, 0.05, 0], [0.74, 0.1, 0.68]).toNonIndexed()]);
  const who: THREE.Matrix4[] = [], under: THREE.Matrix4[] = [];
  for (const z of bays) for (const s of [-1, 1]) if (z > -back * 0.55) { const y = z < front ? 0 : floorY, zz = z + bay / 2; who.push(T(s * (W - 0.42), y + 1.17, zz, s > 0 ? -Math.PI / 2 : Math.PI / 2, (sill - 0.4 - y - 1.17) / 2.5)); under.push(T(s * (W - 0.42), y, zz)); }
  k.many(figure, gold, who); k.many(plinth, pale, under);

  // one balcony, all the way round
  const inset = 1.75, x = W - inset, path: [number, number][] = [[x, -back + 1.4], [x, 0], [x, deep * 0.5], [x, deep - 3], [x - 0.01, deep - 3], [0, deep - 3], [-x + 0.01, deep - 3], [-x, deep - 3], [-x, deep * 0.5], [-x, 0], [-x, -back + 1.4]];
  const runs = [path.slice(0, 4), path.slice(4, 7), path.slice(7)];
  for (const r of runs) {
    mesh(sweep(r, [[0.2, sill - 0.42], [0.0, sill - 0.42], [-0.08, sill - 0.26], [-0.08, sill], [0, sill + 0.04], [0, sill + 0.72], [-0.09, sill + 0.76], [-0.09, sill + 0.86], [0.16, sill + 0.86], [0.16, sill], [r === runs[1] ? 3 : inset, sill]]), pale);
    mesh(sweep(r, [[inset, sill - 0.44], [0.2, sill - 0.42]]), ivory);
    for (const y of [sill + 0.1, sill + 0.66]) mesh(sweep(r, [[-0.015, y - 0.03], [-0.045, y], [-0.015, y + 0.03]]), gold, false);
  }
  const swag = merge([new THREE.TorusGeometry(0.3, 0.032, 6, 16, Math.PI).rotateZ(Math.PI).toNonIndexed(), new THREE.SphereGeometry(0.06, 8, 6).translate(-0.3, 0.02, 0).toNonIndexed(), new THREE.SphereGeometry(0.06, 8, 6).translate(0.3, 0.02, 0).toNonIndexed(), new THREE.SphereGeometry(0.075, 8, 6).scale(1, 1, 0.6).translate(0, -0.3, 0.02).toNonIndexed()]);
  const swags: THREE.Matrix4[] = [], sconces: THREE.Matrix4[] = [], gallery: Person[] = [];
  for (let z = -back + 2; z < deep - 3.4; z += 0.92) for (const s of [-1, 1]) { swags.push(T(s * (x - 0.04), sill + 0.52, z, s > 0 ? -Math.PI / 2 : Math.PI / 2)); if (z > -back + 3) gallery.push(...[0.35, 0.95].map((o, i) => ({ x: s * (x + 0.28 + o * 0.7), y: sill - 0.06 + i * 0.16, z: z + (i ? 0.3 : 0), turn: (s * Math.PI) / 2 * 0.72 })), ...[0.3].map((o) => ({ x: s * (x + 0.42), y: sill - 0.06, z: z + 0.46 + o * 0.1, turn: s * 1.15 }))); }
  for (let xx = -x + 0.5; xx < x; xx += 0.92) { swags.push(T(xx, sill + 0.52, deep - 3.04, Math.PI)); gallery.push({ x: xx, y: sill, z: deep - 2.4, turn: 0 }); }
  k.many(swag, gold, swags);
  for (const z of bays) for (const s of [-1, 1]) for (const o of [-0.16, 0.16]) sconces.push(T(s * (x - 0.12), sill + 0.98 + (o > 0 ? 0 : 0.0), z + bay / 2 + o));
  k.many(new THREE.SphereGeometry(0.045, 8, 6), candle, sconces);

  // the organ in its golden case, over a small gallery of its own
  const zo = -back + 0.75, base = 3.3, wide = Math.min(W * 0.62, 6.4), tall = H * 0.8 - base, n = size > 1 ? 45 : 33;
  mesh(block([0, base - 0.25, zo + 0.35], [wide * 2 + 1, 0.4, 1.5]), pale); mesh(block([0, base - 0.02, zo + 1.12], [wide * 2 + 1, 0.08, 0.1]), gold, false);
  mesh(block([0, base + 0.45, zo + 1.08], [wide * 2 + 1, 0.85, 0.05]), pale); mesh(block([0, base + 0.9, zo + 1.08], [wide * 2 + 1.1, 0.08, 0.14]), gold, false);
  const cases: THREE.BufferGeometry[] = [];
  const edges = [-1, -0.62, -0.24, 0.24, 0.62, 1], tops = [0.72, 0.56, 1, 0.56, 0.72];
  edges.forEach((e, i) => { const h = Math.max(tops[i] ?? 0, tops[i - 1] ?? 0) * tall; cases.push(block([e * wide, base + h / 2, zo + 0.2], [0.24, h, 0.5]), block([e * wide, base + h + 0.08, zo + 0.2], [0.42, 0.16, 0.62])); });
  tops.forEach((q, i) => { const a = edges[i] * wide, b = edges[i + 1] * wide; cases.push(block([(a + b) / 2, base + q * tall, zo + 0.2], [b - a, 0.22, 0.56])); });
  mesh(merge(cases), gold);
  const ped = new THREE.Shape(); ped.moveTo(-wide * 0.32, 0); ped.lineTo(0, wide * 0.17); ped.lineTo(wide * 0.32, 0); ped.closePath();
  mesh(new THREE.ExtrudeGeometry(ped, { depth: 0.5, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }).translate(0, base + tall + 0.12, zo - 0.05), gold);
  const lyre = merge([new THREE.TorusGeometry(0.34, 0.05, 8, 22, 4.4).rotateZ(Math.PI / 2 + 0.95 + Math.PI).toNonIndexed(), ...[-0.1, 0, 0.1].map((o) => rod([o, -0.32, 0], [o, 0.42, 0], 0.012).toNonIndexed()), rod([-0.32, 0.42, 0], [0.32, 0.42, 0], 0.035).toNonIndexed()]);
  mesh(lyre.translate(0, base + tall + 0.12 + wide * 0.17 + 0.45, zo + 0.2), gold);
  const pipes = k.many(turned([[0.12, 0], [0.5, 0.1], [0.5, 1], [0.44, 1], [0.44, 0.92]], [0, 0, 0], [0, 1, 0], 12), k.stuff({ color: 0xf0d08c, metalness: 1, roughness: 0.22, envMapIntensity: 1.5, side: THREE.DoubleSide }), Array.from({ length: n }, (_, i) => {
    const t = (i / (n - 1)) * 2 - 1, px = t * wide * 0.97, b = edges.findIndex((e, j) => t >= e && t <= (edges[j + 1] ?? 2)), a0 = edges[b], b0 = edges[b + 1] ?? 1, m = Math.abs(((t - a0) / (b0 - a0)) * 2 - 1);
    const h = tops[Math.min(4, b)] * tall * (0.94 - (b === 2 ? 0.26 * (1 - m) * 0 + 0.2 * m : 0.2 * (1 - m))) - 0.5;
    return new THREE.Matrix4().compose(new THREE.Vector3(px, base + 0.35, zo + 0.18), new THREE.Quaternion(), new THREE.Vector3((wide * 2) / n * 1.0, h, (wide * 2) / n));
  }), () => 0.9);

  const cloth = k.stuff({ color: 0x5c1016, roughness: 0.92, envMapIntensity: 0.3 });
  const folds = new THREE.PlaneGeometry(W * 1.94, base - 1.0, 160, 1); { const p = folds.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9) * 0.05 + Math.sin(p.getX(i) * 21) * 0.02); folds.computeVertexNormals(); }
  mesh(folds.translate(0, (base - 0.5) / 2 + 0.55, -back + 0.12), cloth);

  // coffered ceiling with painted panels: evening clouds and a gold star, painted by a few lines of code
  const [cv, g] = (() => { const e = document.createElement('canvas'); e.width = e.height = 512; return [e, e.getContext('2d')!] as const; })();
  const sky = g.createRadialGradient(256, 256, 20, 256, 256, 330); sky.addColorStop(0, '#f0c98a'); sky.addColorStop(0.3, '#c98a62'); sky.addColorStop(0.65, '#4c6a7e'); sky.addColorStop(1, '#22384c'); g.fillStyle = sky; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, d = 90 + rnd() * 170, r = 20 + rnd() * 46, px = 256 + Math.cos(a) * d, py = 256 + Math.sin(a) * d, q = g.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, `rgba(255,${200 + rnd() * 40},${150 + rnd() * 60},.17)`); q.addColorStop(1, 'rgba(255,220,180,0)'); g.fillStyle = q; g.fillRect(px - r, py - r, r * 2, r * 2); }
  g.strokeStyle = '#e8b858'; g.lineWidth = 9; g.beginPath(); g.arc(256, 256, 236, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(256, 256, 220, 0, 7); g.stroke();
  g.fillStyle = '#ffd98a'; g.beginPath(); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832, r = i % 2 ? 26 : i % 4 ? 52 : 78; g.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); } g.fill();
  const art = new THREE.CanvasTexture(cv); art.colorSpace = THREE.SRGBColorSpace; art.anisotropy = 4; k.own.push(art);
  const panel = k.stuff({ map: art, emissive: 0xffffff, emissiveMap: art, emissiveIntensity: 0.12, roughness: 0.8 });
  mesh(new THREE.PlaneGeometry(W * 2, deep + back).rotateX(Math.PI / 2).translate(0, H, (deep - back) / 2), ivory);
  const nx = 3, cell = (W * 2) / nx, nz = Math.round((deep + back) / cell), cz = (deep + back) / nz, sq: THREE.Matrix4[] = [], beams: THREE.BufferGeometry[] = [], studs: THREE.Matrix4[] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) sq.push(new THREE.Matrix4().compose(new THREE.Vector3(-W + cell * (i + 0.5), H - 0.06, -back + cz * (j + 0.5)), new THREE.Quaternion(), new THREE.Vector3(cell * 0.8, 1, cz * 0.8)));
  k.many(new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2), panel, sq);
  for (let i = 0; i <= nx; i++) beams.push(block([-W + cell * i, H - 0.25, (deep - back) / 2], [0.5, 0.5, deep + back]));
  for (let j = 0; j <= nz; j++) beams.push(block([0, H - 0.25, -back + cz * j], [W * 2, 0.5, 0.5]));
  mesh(merge(beams), pale);
  const lines: THREE.BufferGeometry[] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const X = -W + cell * (i + 0.5), Z = -back + cz * (j + 0.5), w = cell * 0.42, d = cz * 0.42; lines.push(block([X, H - 0.14, Z - d], [w * 2, 0.1, 0.09]), block([X, H - 0.14, Z + d], [w * 2, 0.1, 0.09]), block([X - w, H - 0.14, Z], [0.09, 0.1, d * 2]), block([X + w, H - 0.14, Z], [0.09, 0.1, d * 2])); }
  mesh(merge(lines), gold, false);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) studs.push(T(-W + cell * i, H - 0.52, -back + cz * j));
  k.many(turned([[0.001, -0.22], [0.06, -0.16], [0.2, -0.06], [0.3, 0.0]], [0, 0, 0], [0, 1, 0], 10), gold, studs);

  // chandeliers: rings of candles and falling crystal
  const cut = (y: number, r: number, m: number, s: number) => Array.from({ length: m }, (_, i) => { const a = (i / m) * Math.PI * 2; return new THREE.OctahedronGeometry(s).scale(0.6, 1.7, 0.6).translate(Math.cos(a) * r, y, Math.sin(a) * r); });
  const glass = merge([...cut(-0.12, 0.92, 26, 0.055), ...cut(-0.3, 0.74, 22, 0.055), ...cut(-0.5, 0.52, 16, 0.06), ...cut(-0.68, 0.28, 10, 0.06), ...cut(-0.86, 0.02, 1, 0.12), ...cut(0.45, 0.4, 14, 0.05)]);
  const arms = merge([new THREE.TorusGeometry(0.95, 0.03, 6, 36).rotateX(Math.PI / 2), new THREE.TorusGeometry(0.42, 0.025, 6, 24).rotateX(Math.PI / 2).translate(0, 0.52, 0), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.283; return rod([Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95], [0, 0.95, 0], 0.012, 0.012, 5); }), rod([0, 0.9, 0], [0, 5, 0], 0.018, 0.018, 6)]);
  const lights = merge([...Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 6.283; return new THREE.SphereGeometry(0.04, 6, 5).scale(1, 1.5, 1).translate(Math.cos(a) * 0.95, 0.13, Math.sin(a) * 0.95); }), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.283; return new THREE.SphereGeometry(0.036, 6, 5).scale(1, 1.5, 1).translate(Math.cos(a) * 0.42, 0.63, Math.sin(a) * 0.42); })]);
  const hang: THREE.Matrix4[] = [], cy = H - 3.6;
  for (let j = 0; j < 5; j++) for (const s of [-1, 1]) hang.push(T(s * W * 0.5, cy, -back * 0.45 + (j * (deep + back * 0.2)) / 4.6, j, W / 9.6));
  k.many(glass, k.stuff({ color: 0xfff2d8, roughness: 0.05, metalness: 0.35, emissive: 0xffc987, emissiveIntensity: 0.55, envMapIntensity: 2.4, flatShading: true }), hang);
  k.many(arms, gold, hang); k.many(lights, candle, hang);

  // the house
  const spots: Person[] = [];
  for (let z = front + 2.5; z < deep - 3.5; z += 1.0) for (let xx = -W + 2.3; xx <= W - 2.3; xx += 0.6) if (Math.abs(xx) > 0.7) spots.push({ x: xx, y: floorY, z, turn: Math.atan2(xx, z + 6) });
  k.chairs(spots, 0x7c1a1c);
  const crowd = k.crowd([...gallery.sort(() => rnd() - 0.5).slice(0, Math.round(people * 0.42)), ...spots.filter(() => rnd() < 0.92).sort((a, b) => a.z - b.z)].slice(0, people));
  k.shadows(R, (Math.max(W, back) + 2) * 2);
  void of; void STUFF;

  return {
    group: k.group, crowd, pipes, pipeGlow: new Float32Array(n), radius: R, deep, high: H, lampTop: H - 1.2,
    mood: { sky: 0x080503, key: 0xffdc9c, keyPower: 0.62, keyFrom: [W * 0.35, H * 0.92, 6.5], env: 1.9, hemi: [0xffcf94, 0x5a2a10, 0.42], beams: 0.5 },
    spots: { house: { pos: [0, 2.6, deep * 0.66], look: [0, H * 0.27, -R * 0.5], fov: 54 }, gallery: { pos: [x - 0.5, sill + 1.9, 5.5], look: [-1.2, 0.6, -R * 0.35], fov: 46 } },
    way: { pos: [[0, H * 0.5, deep * 0.42], [0.2, 2.2, 7.5], [-R * 0.42, 2.1, 2.0]], look: [[0, H * 0.4, -R * 0.4], [0, 1.6, -R * 0.4], [-R * 0.08, 1.05, -R * 0.4]] },
    dispose: k.dispose,
  };
}
