import * as THREE from 'three';
import { arcPath, block, merge, rod, sweep, turned } from '../stage/geometry';
import { boards, dice } from '../stage/light';
import { FLAME_F, FLAME_V, HILL_F, SKY_F, SKY_V, STAR_F, STAR_V } from './sky';
import { Kit, ONE, Q, timber, Y } from './kit';
import type { Ask, Hall, Person } from './kit';

/**
 * An open-air stone theatre at night, in the spirit of Epidaurus in Greece: a round floor of
 * beaten earth ringed with white limestone, 34 rows below a walkway and 21 above it in the
 * original (fewer here), gateways at both sides, a low ruined stage building, and hills beyond.
 * The idea is borrowed. The stones, the hills and the sky are our own.
 */
export default function stone(ask: Ask): Hall {
  const { size, steps, people, u, rich } = ask, k = new Kit(ask, 340), { rnd } = k, mesh = k.mesh.bind(k);
  const R = steps + 3.7, rim = R + 0.5, first = R + 2.3, tread = 0.76, rise = 0.37, low = [11, 14, 17, 20][size], up = [6, 8, 10, 12][size], span = 104;
  const deep = first + (low + up) * tread + 2;

  // textures: earth, and limestone with a little weather in it
  const speckle = (n: number, base: [number, number, number], spread: number, seed: number, blots: number) => {
    const e = document.createElement('canvas'); e.width = e.height = n; const g = e.getContext('2d')!, im = g.createImageData(n, n), r = dice(seed);
    for (let i = 0; i < n * n; i++) { const v = (r() - 0.5) * spread; for (let q = 0; q < 3; q++) im.data[i * 4 + q] = base[q] + v * (1 - q * 0.12); im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < blots; i++) { const x = r() * n, y = r() * n, s = 6 + r() * 60, q = g.createRadialGradient(x, y, 0, x, y, s), d = r() > 0.5; q.addColorStop(0, d ? 'rgba(40,30,20,.16)' : 'rgba(255,240,215,.12)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.setTransform(1, 0, 0, 1, ox, oy); g.fillRect(x - s, y - s, s * 2, s * 2); } g.setTransform(1, 0, 0, 1, 0, 0); }
    const t = new THREE.CanvasTexture(e); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };
  const both = timber('ground', () => ({ map: speckle(512, [118, 98, 74], 34, 4, 90), bump: speckle(512, [172, 163, 146], 26, 8, 140) }));
  const earth = k.tile(both.map, 0.22), lime = k.tile(both.bump, 0.35), old = timber('pine', () => boards(512, 7, 31, [104, 78, 52]));
  const floorM = k.stuff({ map: earth, bumpMap: earth, bumpScale: 1.2, roughness: 0.92, envMapIntensity: 0.3 }, { floor: true });
  const deckM = k.stuff({ map: k.tile(old.map, 0.5), bumpMap: k.tile(old.bump, 0.5), bumpScale: 0.8, roughness: 0.6, envMapIntensity: 0.4 }, { floor: true });
  const sideM = k.stuff({ map: k.tile(old.map, 0.6), roughness: 0.65, side: THREE.DoubleSide });
  const stoneM = k.stuff({ map: lime, bumpMap: lime, bumpScale: 1.4, roughness: 0.88, envMapIntensity: 0.35, side: THREE.DoubleSide });
  const white = k.stuff({ map: lime, color: 0xffffff, roughness: 0.75, envMapIntensity: 0.4, side: THREE.DoubleSide });
  const bronze = k.stuff({ color: 0x8a5a2c, metalness: 0.9, roughness: 0.45, side: THREE.DoubleSide });
  const T = (x: number, y: number, z: number, turn = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, turn), ONE);
  const polar = (r: number, deg: number): [number, number] => { const a = (deg * Math.PI) / 180; return [Math.sin(a) * r, -Math.cos(a) * r]; };

  // the round floor, its white ring and the channel that carries the rain away
  mesh(k.lay(new THREE.CircleGeometry(rim, 72).rotateX(-Math.PI / 2)), floorM);
  const all = arcPath(rim, 0, 360, 96);
  mesh(sweep(all, [[-0.18, 0], [-0.18, 0.05], [0.24, 0.05], [0.24, -0.16], [1.5, -0.16], [1.5, 0.02]], 0.4), white);
  mesh(k.lay(new THREE.RingGeometry(rim + 1.45, 95, 80, 1).rotateX(-Math.PI / 2).translate(0, -0.02, 0)), k.stuff({ map: earth, color: 0x8a8f7a, roughness: 1, envMapIntensity: 0.2 }));
  k.platform(deckM, sideM, bronze, R);

  // rows of seats, wrapped a little past the half circle
  const rows = (r0: number, y0: number, n: number): [number, number][] => { const p: [number, number][] = [[0, -0.2], [0, y0 + rise]]; for (let i = 0; i < n; i++) { const o = i * tread, y = y0 + (i + 1) * rise; if (i) p.push([o, y - 0.09], [o - 0.05, y - 0.05], [o - 0.05, y]); p.push([o + tread, y]); } p.push([n * tread, y0 + (n + 1) * rise]); void r0; return p; };
  const h1 = 0.02, wide = 1.85, second = first + low * tread + wide, h2 = h1 + low * rise + 0.55;
  mesh(sweep(arcPath(first, 180 - span, 180 + span, 88), rows(first, h1, low), 0.5), stoneM);
  mesh(sweep(arcPath(first + low * tread, 180 - span, 180 + span, 88), [[0, h1 + low * rise], [wide, h1 + low * rise], [wide, h2]], 0.5), stoneM);
  mesh(sweep(arcPath(second, 180 - span + 4, 180 + span - 4, 88), rows(second, h2 - rise, up), 0.5), stoneM);
  mesh(sweep(arcPath(second + up * tread, 180 - span + 4, 180 + span - 4, 88), [[0, h2 + up * rise], [1.3, h2 + up * rise], [6, h2 + up * rise - 1.2], [22, -0.5]], 0.4), k.stuff({ color: 0x20261c, roughness: 1, envMapIntensity: 0.15, side: THREE.DoubleSide }));
  // walls that hold the ends of the hillside
  for (const s of [-1, 1]) {
    const e = (r: number) => polar(r, 180 + s * span), pts = [[first, 0, h1 + rise], [first + low * tread, 0, h1 + (low + 1) * rise], [second, 0, h2], [second + up * tread, 0, h2 + up * rise + 0.4]], g = new THREE.BufferGeometry(), v: number[] = [], id: number[] = [], uv: number[] = [];
    pts.forEach(([r, a, b]) => { const [x, z] = e(r); v.push(x, a - 0.1, z, x, b, z); uv.push(r, 0, r, b); }); for (let i = 0; i < 3; i++) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); mesh(g, stoneM);
  }
  // thirteen stairways below, and one between each pair above
  const stair: THREE.Matrix4[] = [], ways: number[] = [];
  for (let i = 0; i < 13; i++) ways.push(180 - span + 1.6 + (i * (span * 2 - 3.2)) / 12);
  const climb = (degs: number[], r0: number, y0: number, n: number) => { for (const d of degs) for (let i = 0; i < n; i++) { const [x, z] = polar(r0 + i * tread + tread * 0.76, d); stair.push(T(x, y0 + (i + 1) * rise + rise * 0.25, z, (-d * Math.PI) / 180)); } };
  climb(ways, first, h1, low - 1); climb([...ways, ...ways.slice(1).map((d, i) => (d + ways[i]) / 2)].filter((d) => Math.abs(d - 180) < span - 5), second, h2 - rise, up - 1);
  k.many(block([0, 0, 0], [0.72, rise * 0.5, tread * 0.48]), white, stair, () => 0.86 + rnd() * 0.25);
  // seats of honour in the front row
  const [fr, seatsH] = [first + 0.5, [] as THREE.Matrix4[]];
  for (let d = 180 - span + 4; d < 180 + span - 4; d += 4.6) if (ways.every((w) => Math.abs(w - d) > 2.4)) { const [x, z] = polar(fr, d); seatsH.push(T(x, h1 + rise, z, (-d * Math.PI) / 180)); }
  k.many(merge([block([0, 0.3, -0.16], [0.86, 0.58, 0.09]).toNonIndexed(), ...[-1, 1].map((s) => block([s * 0.4, 0.13, 0.06], [0.07, 0.26, 0.42]).toNonIndexed())]).rotateY(Math.PI), white, seatsH);

  // gateways, and what is left of the stage building behind the players
  const gate = merge([...[-1.25, 0, 1.25].map((x) => block([x, 1.75, 0], [0.42, 3.5, 0.5]).toNonIndexed()), ...[-1.25, 0, 1.25].map((x) => block([x, 3.42, 0], [0.58, 0.16, 0.62]).toNonIndexed()), block([0, 3.72, 0], [3.2, 0.44, 0.56]).toNonIndexed(), block([0, 4.0, 0], [3.5, 0.14, 0.76]).toNonIndexed()]);
  k.many(gate, white, [-1, 1].map((s) => { const [x, z] = polar(rim + 2.6, s * 72.5); return T(x, 0, z, (-s * 62 * Math.PI) / 180); }));
  const zb = -(rim + 2.4), cols: THREE.Matrix4[] = [], n = 16, gap = (rim * 1.72) / (n - 1), shaft = turned([[0.3, 0], [0.3, 0.08], [0.215, 0.13], [0.21, 0.5], [0.172, 1]], [0, 0, 0], [0, 1, 0], 16), heights: number[] = [];
  { const p = shaft.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.12) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 - 0.05 * (0.5 + 0.5 * Math.cos(a * 16)); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } shaft.computeVertexNormals(); }
  const fallen = [1, 1, 1, 0.62, 1, 1, 0.34, 0.2, 0.46, 1, 1, 1, 0.75, 1, 1, 0.5], tops: THREE.Matrix4[] = [], lintels: THREE.Matrix4[] = [];
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * gap, h = 2.9 * fallen[i]; heights.push(h); cols.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0.5, zb), Q.setFromAxisAngle(Y, i), new THREE.Vector3(1, h, 1))); if (fallen[i] === 1) tops.push(T(x, 0.5 + h, zb)); if (i && fallen[i] === 1 && fallen[i - 1] === 1) lintels.push(new THREE.Matrix4().compose(new THREE.Vector3(x - gap / 2, 0.5 + h + 0.36, zb), Q.identity(), new THREE.Vector3(gap, 1, 1))); }
  k.many(shaft, white, cols, () => 0.8 + rnd() * 0.3); k.many(merge([turned([[0.17, 0], [0.29, 0.1], [0.29, 0.12]], [0, 0, 0], [0, 1, 0], 16).toNonIndexed(), block([0, 0.16, 0], [0.62, 0.1, 0.62]).toNonIndexed()]), white, tops);
  k.many(merge([block([0, 0, 0], [1, 0.3, 0.5]), block([0, 0.21, 0], [1, 0.12, 0.66])]), white, lintels);
  mesh(block([0, 0.24, zb - 0.6], [rim * 1.86, 0.52, 3.2]), stoneM);
  const rubble: THREE.Matrix4[] = []; for (let i = 0; i < 46; i++) rubble.push(new THREE.Matrix4().compose(new THREE.Vector3((rnd() - 0.5) * rim * 1.9, 0.6 + rnd() * 0.1, zb - 0.4 - rnd() * 1.6), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(), rnd() * 6, rnd() * 0.6)), new THREE.Vector3(0.25 + rnd() * 0.6, 0.18 + rnd() * 0.3, 0.25 + rnd() * 0.4)));
  k.many(block([0, 0, 0], [1, 1, 1]), stoneM, rubble, () => 0.6 + rnd() * 0.4);

  // hills, pines and cypresses
  const hills = [[62, 5.5, 0x0b1210, 3], [84, 11, 0x0c1420, 7], [108, 19, 0x111c30, 12]] as const;
  for (const [r, h, color, seed] of hills) {
    const v: number[] = [], id: number[] = [], m = 120;
    for (let i = 0; i <= m; i++) { const a = -2.4 + (4.8 * i) / m, y = h * (0.55 + 0.26 * Math.sin(a * 2.3 + seed) + 0.15 * Math.sin(a * 5.7 + seed * 2) + 0.05 * Math.sin(a * 17 + seed)); v.push(Math.sin(a) * r, -3, -Math.cos(a) * r, Math.sin(a) * r, y, -Math.cos(a) * r); if (i) id.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(id);
    const mt = new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(color) }, uDim: u.uDim }, vertexShader: 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: HILL_F, side: THREE.DoubleSide }); k.own.push(mt);
    mesh(g, mt, false).renderOrder = -1;
  }
  const leaf = k.stuff({ color: 0x0d1a12, roughness: 1, envMapIntensity: 0.2 }), cyp: THREE.Matrix4[] = [], pine: THREE.Matrix4[] = [];
  const near = (sx: number, sy: number) => { const a = (rnd() - 0.5) * 2.7, r = rim + 9 + rnd() * 30, s = 0.8 + rnd() * 0.6; return new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(a) * r, -0.1, -Math.cos(a) * r), Q.setFromAxisAngle(Y, rnd() * 6), new THREE.Vector3(sx * s, sy * s, sx * s)); };
  for (let i = 0; i < 46; i++) cyp.push(near(1, 1)); for (let i = 0; i < 60; i++) pine.push(near(1.1, 1));
  const lump = (r: number, at: [number, number, number], sy: number, seed: number) => { const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + 0.14 * Math.sin(p.getX(i) * 7 + seed) * Math.cos(p.getY(i) * 6 + p.getZ(i) * 8); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * sy, p.getZ(i) * f); } g.computeVertexNormals(); return g.translate(...at); };
  k.many(merge([lump(0.75, [0, 3.2, 0], 4.2, 1), rod([0, 0, 0], [0, 0.8, 0], 0.12, 0.1, 6).toNonIndexed()]), leaf, cyp); k.many(merge([lump(1.7, [0, 4.1, 0], 0.55, 2), lump(1.2, [1.1, 3.6, 0.5], 0.55, 4), lump(1.1, [-1, 3.5, -0.4], 0.6, 6), rod([0, 0, 0], [0.2, 3.8, 0], 0.16, 0.1, 7).toNonIndexed()]), leaf, pine);

  // sky: a dome, a moon, the Milky Way and a few thousand stars
  const dome = new THREE.ShaderMaterial({ uniforms: { uDim: u.uDim, uTime: u.uTime, uJoy: u.uJoy }, vertexShader: SKY_V, fragmentShader: SKY_F, defines: rich ? { RICH: 1 } : {}, side: THREE.BackSide, depthWrite: false }); k.own.push(dome);
  mesh(new THREE.SphereGeometry(115, 40, 24), dome, false).renderOrder = -3;
  const count = rich ? 2600 : 1300, sp: number[] = [], sc: number[] = [], si: number[] = [], c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    let v = new THREE.Vector3(rnd() * 2 - 1, rnd() * 1.02 - 0.02, rnd() * 2 - 1); if (v.length() > 1 || v.length() < 0.1) { i--; continue; }
    if (i % 3 === 0) { const a = rnd() * 6.283, w = (rnd() + rnd() + rnd() - 1.5) * 0.3; v = new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.9 + 0.25, -0.35 + w).normalize(); if (v.y < 0) { i--; continue; } }
    v.normalize().multiplyScalar(112); sp.push(v.x, v.y, v.z); c.setHSL(rnd() > 0.7 ? 0.07 : 0.6, 0.5, 0.78 + rnd() * 0.2); sc.push(c.r, c.g, c.b); si.push(rnd(), rnd() ** 7);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('aColor', new THREE.Float32BufferAttribute(sc, 3)); sg.setAttribute('aInfo', new THREE.Float32BufferAttribute(si, 2));
  const sm = new THREE.ShaderMaterial({ uniforms: { uTime: u.uTime, uDim: u.uDim, uPix: u.uPix }, vertexShader: STAR_V, fragmentShader: STAR_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), stars = new THREE.Points(sg, sm);
  stars.frustumCulled = false; stars.renderOrder = -2; k.group.add(stars); k.own.push(sg, sm);

  // fires in bronze bowls around the floor
  const fires: [number, number, number][] = [];
  for (const d of [96, 118, 146, 214, 242, 264, 40, -40]) { const r = Math.abs(d) < 60 ? rim + 0.9 : rim + 0.85, [x, z] = polar(r, d); fires.push([x, 0, z]); }
  k.many(merge([turned([[0.02, 0.9], [0.16, 0.93], [0.3, 1.06], [0.33, 1.16], [0.3, 1.15], [0.15, 1.0], [0.001, 0.98]], [0, 0, 0], [0, 1, 0], 18), ...[0, 2.09, 4.19].map((a) => rod([Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3], [Math.sin(a) * 0.13, 0.98, Math.cos(a) * 0.13], 0.018, 0.018, 6))]), bronze, fires.map((p) => T(...p)));
  const fg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(0.85, 1.25, 1, 1).translate(0, 0.52, 0); fg.index = pl.index; fg.setAttribute('position', pl.attributes.position); fg.setAttribute('uv', pl.attributes.uv);
  fg.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(fires.flatMap(([x, , z], i) => [x, 1.08, z, i * 1.7])), 4)); fg.instanceCount = fires.length;
  const fm = new THREE.ShaderMaterial({ uniforms: { uTime: u.uTime, uDim: u.uDim }, vertexShader: FLAME_V, fragmentShader: FLAME_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), flames = new THREE.Mesh(fg, fm);
  flames.frustumCulled = false; flames.renderOrder = 3; k.group.add(flames); k.own.push(fg, fm);
  const warm = (rich ? [[-1, 0.35], [1, 0.35], [0, -1.05]] : [[0, -1.0]]).map(([x, z]) => { const l = new THREE.PointLight(0xff9440, 60, 0, 1.9); l.position.set(x * rim * 1.02, 1.9, z * rim * 0.98); k.group.add(l); return l; });

  // people on the warm stone, thicker toward the front
  const folk: Person[] = [];
  const sit = (r0: number, y0: number, n: number, full: number) => { for (let i = 1; i < n; i++) { const r = r0 + i * tread + 0.42, step = (0.66 / r) * 57.3; for (let d = 180 - span + 3; d < 180 + span - 3; d += step) if (rnd() < full - i * 0.02 && ways.every((w) => Math.abs(w - d) * r > 32)) { const [x, z] = polar(r, d); folk.push({ x, y: y0 + (i + 1) * rise - 0.42, z, turn: Math.atan2(x, z) }); } } };
  sit(first, h1, low, 0.95); sit(second, h2 - rise, up, 0.6);
  const crowd = k.crowd(folk.map((p) => ({ p, o: rnd() + Math.hypot(p.x, p.z) * 0.03 })).sort((a, b) => a.o - b.o).slice(0, Math.round(people * 1.25)).map((q) => q.p));
  k.shadows(R * 1.25, (rim + 2) * 2);

  const row = Math.round(low * 0.72), hr = first + row * tread, hy = h1 + row * rise;
  return {
    group: k.group, crowd, pipes: null, pipeGlow: new Float32Array(0), radius: R, deep, high: 14, lampTop: 11,
    mood: { sky: 0x04070f, key: 0xa9c2ff, keyPower: 0.62, keyFrom: [-R * 0.9, 13, -R * 0.2], env: 0.5, hemi: [0x5878c0, 0x3a2414, 0.55], beams: 0.4 },
    spots: { house: { pos: [0, hy + 2.6, hr], look: [0, 2.0, -R * 0.62], fov: 52 }, curtain: { pos: [0, 2.9, first + 2.2], look: [0, 1.75, -R * 0.4], fov: 42 }, gallery: { pos: [R * 0.85, 6.2, R * 0.62], look: [-1.0, 0.8, -R * 0.35], fov: 46 } },
    way: { pos: [[-R * 0.5, hy + 3.4, hr * 0.72], [-R * 0.86, 2.6, 1.6], [-R * 0.36, 1.9, 1.6]], look: [[0, 5.5, -R * 1.2], [R * 0.1, 1.5, -R * 0.55], [R * 0.05, 1.1, -R * 0.45]] },
    tick(t) { warm.forEach((l, i) => { l.intensity = 58 * (0.86 + 0.1 * Math.sin(t * 9 + i * 2) + 0.08 * Math.sin(t * 23 + i * 5)) * u.uDim.value; }); },
    dispose: k.dispose,
  };
}
