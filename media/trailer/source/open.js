// The opening, upright: a laptop beside a cup of coffee in 2018, the page, and how it closed. All drawn here.
import * as THREE from 'three';
import { OLD, LIFT } from './cut.js';
import { cl, mix, sm } from './move.js';
import { scene as players } from './old.js';
const SER = "'Instrument Serif'", SAN = "'Instrument Sans Variable'", W = 1080, H = 1920, INK = '#2b231d';
const ease = (x) => { x = cl(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), blend = (a, b, k) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(mix(v, y[i], k))).join(',')})`; };
const say = (g, s, x, y, font, c, al = 1) => { g.globalAlpha = al; g.font = font; g.fillStyle = c; g.fillText(s, x, y); g.globalAlpha = 1; };
const box = (g, x, y, a, b, r) => { g.beginPath(); g.roundRect(x, y, a, b, r); };
const PX = 70, PW = 940, PH = 700, SY = 985;                       // the picture on the page, and where its middle sits in the full scene
const PUSH = [4.02, 4.58], BACK = [8.25, 8.98];                    // into the picture, and out again
const inside = (t) => ease((t - PUSH[0]) / (PUSH[1] - PUSH[0])) * (1 - ease((t - BACK[0]) / (BACK[1] - BACK[0])));
const dead = (t) => sm(OLD.stop + .2, OLD.dead - .1, t);

function bar(g, x0, a, url, k) { g.fillStyle = blend('#ddd2bd', '#bdb6a5', k); g.fillRect(x0, 0, a, 84); ['#c9765a', '#d3a24e', '#7f9a66'].forEach((c, i) => { g.fillStyle = blend(c, '#8f8878', k * .6); g.beginPath(); g.arc(46 + i * 34, 42, 10, 0, 7); g.fill(); }); g.fillStyle = blend('#f7f0e1', '#d6cfbe', k); box(g, 165, 17, 860, 50, 25); g.fill(); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; say(g, url, 196, 52, `500 29px ${SAN}`, '#4a4036'); }
function cursor(g, x, y) { g.save(); g.translate(x, y); g.scale(2.3, 2.3); g.beginPath(); [[0, 0], [0, 19], [4.6, 14.9], [7.6, 21.8], [10.6, 20.5], [7.7, 13.8], [13.8, 13.4]].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 2.4; g.strokeStyle = '#f7f0e1'; g.stroke(); g.fillStyle = '#15100c'; g.fill(); g.restore(); }
const ring = (g, x, y, k) => { if (k <= 0 || k >= 1) return; g.save(); g.globalAlpha = 1 - k; g.strokeStyle = '#c4551c'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 20 + 95 * k, 0, 7); g.stroke(); g.restore(); };
const along = (rows, t) => { let i = 0; while (i < rows.length - 2 && t > rows[i + 1][0]) i++; const [t0, x0, y0] = rows[i], [t1, x1, y1] = rows[i + 1], k = ease((t - t0) / (t1 - t0)); return [mix(x0, x1, k), mix(y0, y1, k)]; };
const wordsIn = (g, lines, y, lh, font, c, t, a, each, b) => { g.font = font; let k = 0; const sp = g.measureText(' ').width; lines.forEach((ln, r) => { let x = (W - g.measureText(ln).width) / 2; for (const wd of ln.split(' ')) { const s = a + k++ * each; say(g, wd, x, y + r * lh + 10 * (1 - sm(s, s + .3, t)), font, c, sm(s, s + .25, t) * (1 - sm(b - .2, b, t))); x += g.measureText(wd).width + sp; } }); };

/** The page itself. o.thumb draws the little orchestra in its picture. */
function page(g, t, o, wide = 0) {
  const k = dead(t), low = t > 6, by = low ? 745 : 600, py = low ? 905 : 760, bg = blend('#efe6d3', '#cdc6b4', k); g.fillStyle = bg; g.fillRect(-wide, 0, W + wide * 2, H + 400); bar(g, -wide, W + wide * 2, 'experiments.withgoogle.com/semi-conductor', k);
  g.fillStyle = blend('#1d1611', '#15110d', k); g.fillRect(-wide, 84, W + wide * 2, 96); say(g, 'Experiments with Google', PX, 144, `500 36px ${SAN}`, blend('#f3ead8', '#bdb5a3', k));
  const ink = blend(INK, '#332c25', k); say(g, 'Semi-Conductor', PX - 4, 345, `400 158px ${SER}`, ink); say(g, 'December 2018  |  By Google Creative Lab', PX, 412, `500 33px ${SAN}`, blend('#7a6c5c', '#6f6759', k));
  say(g, 'Conduct your own orchestra in the browser', PX, 487, `500 41px ${SAN}`, ink); say(g, 'by moving your arms', PX, 541, `500 41px ${SAN}`, ink);
  if (low) { const n = sm(9.12, 9.5, t), a = 800 * n; if (n > 0) { g.save(); g.beginPath(); g.rect(PX - 12, 575, a, 140); g.clip(); g.fillStyle = '#dcc062'; g.fillRect(PX - 12, 578, 800, 132); say(g, 'This experiment is no longer active, but', PX + 8, 634, `700 38px ${SAN}`, '#2b2316'); say(g, 'you can still learn about it on this page.', PX + 8, 684, `700 38px ${SAN}`, '#2b2316'); g.restore(); } }
  // two buttons: the first goes grey when the experiment closes
  g.textAlign = 'center'; const off = low ? 1 : 0; box(g, PX, by, 450, 108, 8); if (off) { g.strokeStyle = '#aaa290'; g.lineWidth = 3; g.stroke(); } else { g.fillStyle = blend('#2b231d', '#54463a', sm(3.84, 3.9, t) * (1 - sm(4, 4.1, t))); g.fill(); }
  g.letterSpacing = '2.5px'; say(g, 'LAUNCH EXPERIMENT', PX + 226, by + 66, `600 34px ${SAN}`, off ? '#a39b89' : '#f6eddb');
  const hit = sm(10.98, 11.04, t); box(g, PX + 480, by, 370, 108, 8); g.fillStyle = `rgba(43,35,29,${.75 * hit})`; g.fill(); g.strokeStyle = ink; g.lineWidth = 3.5; g.stroke(); say(g, 'GET THE CODE', PX + 666, by + 66, `600 34px ${SAN}`, blend(INK, '#f6eddb', hit)); g.letterSpacing = '0px'; g.textAlign = 'left';
  // the picture, which opens up to the whole frame
  const e = inside(t), full = (H / (W / PW) - PH) / 2 + 60, grow = e * full, side = e * 40; g.save(); g.shadowColor = `rgba(50,30,10,${.45 * (1 - e)})`; g.shadowBlur = 34; g.shadowOffsetY = 12; g.fillStyle = '#efe3cc'; g.fillRect(PX - side, py - grow, PW + side * 2, PH + grow * 2); g.restore();
  g.save(); g.beginPath(); g.rect(PX - side, py - grow, PW + side * 2, PH + grow * 2); g.clip(); const z = PW / W; g.translate(PX, py + PH / 2 - SY * z); g.scale(z, z); o.thumb(g); g.restore();
  if (!low) wordsIn(g, ['Built by Rupert Parry, Melissa Lu,', 'Haylie Craig and Samantha Cordingley', 'from Google Creative Lab, Sydney.'], 1590, 78, `400 74px ${SER}`, INK, t, 2.02, .045, 4.1);
  return { by, py };
}
function repo(g, t) {
  g.fillStyle = '#cdc6b4'; g.fillRect(-60, -60, W + 120, H + 120); bar(g, -60, W + 120, 'github.com/googlecreativelab/semi-conductor', 1); const n = sm(11.2, 11.62, t); g.save(); g.beginPath(); g.rect(-60, 84, (W + 120) * n, 300); g.clip(); g.fillStyle = '#dcc062'; g.fillRect(-60, 84, W + 120, 268);
  g.textAlign = 'left'; ['This repository was archived by', 'the owner on Aug 23, 2026.', 'It is now read-only.'].forEach((s, i) => say(g, s, PX, 158 + i * 70, `700 55px ${SAN}`, '#2b2316')); g.restore();
  g.font = `500 49px ${SAN}`; say(g, 'googlecreativelab /', PX, 455, `500 49px ${SAN}`, '#75695a'); say(g, 'semi-conductor', PX, 522, `700 58px ${SAN}`, '#2b231d'); g.strokeStyle = '#a8662a'; g.lineWidth = 3; box(g, 560, 472, 290, 66, 33); g.stroke(); say(g, 'Public archive', 594, 517, `600 33px ${SAN}`, '#99581f');
  const rows = [['src', '7 years ago', 1], ['static', '7 years ago', 1], ['CONTRIBUTING.md', '7 years ago'], ['LICENSE', '7 years ago'], ['README.md', 'last year'], ['package.json', '7 years ago']], y0 = 595, rh = 142; g.strokeStyle = '#aaa18d'; g.lineWidth = 2.5; box(g, PX, y0, PW, rh * rows.length, 14); g.stroke();
  rows.forEach(([a, b, dir], i) => { const y = y0 + i * rh; if (i) { g.beginPath(); g.moveTo(PX, y); g.lineTo(PX + PW, y); g.stroke(); } g.fillStyle = dir ? '#a8712a' : '#a39a86'; if (dir) { box(g, PX + 34, y + 50, 44, 40, 5); g.fill(); } else { box(g, PX + 40, y + 46, 32, 46, 4); g.fill(); } g.textAlign = 'left'; say(g, a, PX + 112, y + 85, `500 42px ${SAN}`, '#332b23'); g.textAlign = 'right'; say(g, b, PX + PW - 34, y + 84, `500 34px ${SAN}`, '#8a8170'); }); g.textAlign = 'left';
}

// ---- the desk, in three dimensions ----
const r3 = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r3.toneMapping = THREE.ACESFilmicToneMapping; r3.toneMappingExposure = 1.15; r3.shadowMap.enabled = true; r3.shadowMap.type = THREE.PCFSoftShadowMap;
const sc = new THREE.Scene(); sc.background = new THREE.Color('#0c0705'); const cam = new THREE.PerspectiveCamera(40, W / H, .05, 60);
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const tex2 = (a, b, f) => { const c = document.createElement('canvas'); c.width = a; c.height = b; f(c.getContext('2d'), a, b); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; };
const wood = tex2(2048, 2048, (g, a, b) => { g.fillStyle = '#54351f'; g.fillRect(0, 0, a, b); for (let i = 0; i < 1500; i++) { const y = rnd() * b, L = 200 + rnd() * 1400, x = rnd() * a - 200; g.strokeStyle = rnd() < .6 ? `rgba(28,11,5,${.08 + rnd() * .2})` : `rgba(150,84,46,${.05 + rnd() * .12})`; g.lineWidth = .6 + rnd() * 2.6; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + L * .3, y + rnd() * 16 - 8, x + L * .7, y + rnd() * 16 - 8, x + L, y + rnd() * 10 - 5); g.stroke(); } for (let i = 1; i < 5; i++) { g.fillStyle = 'rgba(12,5,2,.8)'; g.fillRect(0, i * b / 5, a, 4); } });
const M = (c, r, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, ...o });
const desk = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), M('#ffffff', .78, { map: wood, specularIntensity: .35 })); desk.rotation.x = -Math.PI / 2; desk.position.set(0, 0, 1); desk.receiveShadow = true; sc.add(desk);
const slab = (a, b, c, r, m, par) => { const s = new THREE.Shape(), x = a / 2, y = b / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); const g = new THREE.ExtrudeGeometry(s, { depth: c, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 3, curveSegments: 10 }); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
const LW = 3.2, LD = 2.16, top = new THREE.Group(); top.rotation.y = -.2; top.position.set(.12, 0, -.2); sc.add(top); const metal = M('#6f6a66', .34, { metalness: .85 }), black = M('#0b0a0a', .42);
{ const b = slab(LW, LD, .07, .1, metal, top); b.rotation.x = -Math.PI / 2; b.position.set(0, .012, 0); const well = slab(LW * .88, LD * .46, .002, .04, M('#161413', .6), top); well.rotation.x = -Math.PI / 2; well.position.set(0, .088, -LD * .17);
  const key = new THREE.BoxGeometry(.165, .022, .145), keys = new THREE.InstancedMesh(key, M('#242120', .5), 70), m4 = new THREE.Matrix4(); let n = 0; for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) { m4.makeTranslation(-LW * .41 + c * .2015, .108, -LD * .345 + r * .185); keys.setMatrixAt(n++, m4); } keys.castShadow = true; top.add(keys); const pad = slab(LW * .36, LD * .3, .002, .04, M('#625d59', .25, { metalness: .8 }), top); pad.rotation.x = -Math.PI / 2; pad.position.set(0, .088, LD * .29); }
const lid = new THREE.Group(); lid.position.set(0, .1, -LD / 2 + .02); lid.rotation.x = -.2; top.add(lid); slab(LW, LD, .04, .1, black, lid).position.set(0, LD / 2, -.04);
const SH = LD - .16, SW = SH * 1.6 > LW - .1 ? LW - .1 : SH * 1.6, pic = document.createElement('canvas'); pic.height = 1920; pic.width = Math.round(1920 * SW / SH); const pg = pic.getContext('2d'), ptex = new THREE.CanvasTexture(pic); ptex.colorSpace = THREE.SRGBColorSpace; ptex.anisotropy = 16; ptex.generateMipmaps = true; ptex.minFilter = THREE.LinearMipmapLinearFilter;
const glass = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: ptex, toneMapped: false })); glass.position.set(0, LD / 2, .012); lid.add(glass);
// the cup of coffee
{ const c = M('#2a2421', .22, { clearcoat: .8, clearcoatRoughness: .2 }), cup = new THREE.Group(), pts = [[0, 0], [.3, 0], [.36, .03], [.385, .12], [.385, .8], [.375, .83], [.355, .82], [.35, .7], [.35, .1], [0, .08]].map(([x, y]) => new THREE.Vector2(x, y)), m = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), c); m.castShadow = true; cup.add(m); const ear = new THREE.Mesh(new THREE.TorusGeometry(.22, .05, 18, 40), c); ear.position.set(-.42, .43, 0); ear.castShadow = true; cup.add(ear); const tea = new THREE.Mesh(new THREE.CircleGeometry(.35, 48), M('#2a1208', .08, { clearcoat: 1 })); tea.rotation.x = -Math.PI / 2; tea.position.y = .72; cup.add(tea); cup.position.set(-.92, 0, 2.15); cup.rotation.y = -.5; cup.scale.setScalar(.95); sc.add(cup); }
// sheet music beside it
const paper = tex2(700, 960, (g, a, b) => { g.fillStyle = '#e9d9b8'; g.fillRect(0, 0, a, b); g.strokeStyle = g.fillStyle = '#4a3524'; g.lineWidth = 2; for (let r = 0; r < 8; r++) { const y = 90 + r * 105; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(50, y + i * 11); g.lineTo(a - 50, y + i * 11); g.stroke(); } for (let i = 0; i < 13; i++) { const x = 90 + i * 43 + rnd() * 12, q = y + rnd() * 44; g.beginPath(); g.ellipse(x, q, 8, 6, -.4, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + 7, q); g.lineTo(x + 7, q - 36); g.stroke(); } } });
[[1.35, .012, 2.0, -.5], [1.05, .02, 2.35, -.28]].forEach(([x, y, z, a]) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.72), M('#ffffff', .9, { map: paper })); p.rotation.set(-Math.PI / 2, 0, a); p.position.set(x, y, z); p.receiveShadow = true; sc.add(p); });
// lights of a room, far behind and out of focus
const spot = tex2(256, 256, (g) => { const q = g.createRadialGradient(128, 128, 0, 128, 128, 126); q.addColorStop(0, 'rgba(255,255,255,.62)'); q.addColorStop(.86, 'rgba(255,255,255,.78)'); q.addColorStop(.95, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); });
for (let i = 0; i < 46; i++) { const c = ['#d98a3a', '#b8573a', '#7c8f5e', '#4b6da8', '#c9a05a', '#8e6a4a'][i % 6], o = new THREE.Sprite(new THREE.SpriteMaterial({ map: spot, color: c, transparent: true, opacity: .2 + rnd() * .4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); const z = .5 + rnd() * .85; o.scale.set(z, z, 1); o.position.set(-5.5 + rnd() * 11, .6 + rnd() * 7.5, -8 - rnd() * 2); sc.add(o); }
const warm = new THREE.SpotLight('#ff9a52', 135, 20, .62, .9); warm.position.set(4.4, 4.6, 2.6); warm.target.position.set(0, 0, .4); warm.castShadow = true; warm.shadow.mapSize.set(2048, 2048); warm.shadow.radius = 9; warm.shadow.bias = -.0006; sc.add(warm, warm.target); const rim = new THREE.SpotLight('#ffa866', 62, 20, .7, .9); rim.position.set(-4.6, 2.6, -3.4); rim.target.position.set(-.4, .3, .8); sc.add(rim, rim.target); sc.add(new THREE.AmbientLight('#8a7264', 1.1)); const shine = new THREE.PointLight('#fff0d2', 0, 7, 1.7); shine.position.set(0, 1.15, .1); top.add(shine);
const c0 = { p: new THREE.Vector3(.75, 4.5, 9.3), l: new THREE.Vector3(.02, 1.12, .2) }, mid = new THREE.Vector3(), nor = new THREE.Vector3(), FOV = 40; sc.updateMatrixWorld(true); glass.getWorldPosition(mid); nor.set(0, 0, 1).transformDirection(glass.matrixWorld); const end = mid.clone().addScaledVector(nor, SH / 2 / Math.tan(FOV * Math.PI / 360));
const look = new THREE.Vector3(), IN = [.95, 2.0];
function room(g, t, o) {
  const wd = o.w, ht = o.h; if (r3.domElement.width !== wd) { r3.setPixelRatio(1); r3.setSize(wd, ht, false); } const side = (pic.width - W) / 2, on = sm(.1, .38, t); pg.setTransform(1, 0, 0, 1, side, 0); page(pg, t, o, side); pg.setTransform(1, 0, 0, 1, 0, 0); cursor(pg, side + 760, 1560); pg.fillStyle = `rgba(6,4,3,${.86 * (1 - on)})`; pg.fillRect(0, 0, pic.width, pic.height); ptex.needsUpdate = true;
  const k = ease((t - IN[0]) / (IN[1] - IN[0])), d = .035 * t; shine.intensity = 5 * on; cam.fov = FOV; cam.position.copy(c0.p).lerp(mid, d * .5).lerp(end, k); look.copy(c0.l).lerp(mid, Math.min(1, k * 1.5)); cam.lookAt(look); cam.updateProjectionMatrix(); r3.render(sc, cam); g.drawImage(r3.domElement, 0, 0, W, H);
  const v = g.createRadialGradient(W / 2, H * .5, 500, W / 2, H * .5, 1250); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${.6 * (1 - k)})`); g.fillStyle = v; g.fillRect(0, 0, W, H);
  const y = sm(.42, .62, t) * (1 - sm(1.2, 1.42, t)); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 30; say(g, '2018.', W / 2, 470, `italic 400 230px ${SER}`, '#fbeed8', y); g.restore(); g.textAlign = 'left';
  const b = 1 - sm(0, .3, t); if (b > 0) { g.fillStyle = `rgba(0,0,0,${b})`; g.fillRect(0, 0, W, H); }
}
export function paintOpen(g, t, o) {
  o.thumb = (q) => players(q, t, o); g.save();
  if (t < IN[1]) { room(g, t, o); g.restore(); return; }
  if (t < 11.22) {
    const e = inside(t), low = t > 6, py = low ? 905 : 760, zf = W / PW, drift = low ? 1 + .035 * sm(8.9, 11.2, t) : 1 + .03 * sm(2, 4, t), z = mix(drift, zf, e), fx = mix(0, -PX * zf, e), fy = mix(low ? -20 * sm(9, 11.2, t) : 0, SY - (py + PH / 2) * zf, e); g.translate(fx, fy); g.scale(z, z); page(g, t, o, 200);
    if (!low) { const [x, y] = along([[2, 760, 1560], [2.5, 560, 1240], [3.45, 400, 668], [9, 400, 668]], t); ring(g, x, y, (t - 3.84) / .5); if (e < .4) cursor(g, x, y); } else if (t > 8.9) { const [x, y] = along([[8.9, 820, 1700], [9.9, 380, 812], [10.45, 380, 812], [10.9, 790, 812], [12, 790, 812]], t); ring(g, x, y, (t - 11) / .5); cursor(g, x, y); }
  } else if (t < 13.02) { const z = 1 + .03 * (t - 11.2), k = sm(12.72, 13.0, t); g.scale(z, z); repo(g, t); cursor(g, 790, 1010 + 40 * sm(11.3, 12.6, t)); g.fillStyle = `rgba(2,1,1,${k})`; g.fillRect(-50, -50, W + 100, H + 100); }
  else { players(g, t, o); const k = 1 - sm(13.02, 13.2, t); g.fillStyle = `rgba(2,1,1,${k})`; g.fillRect(0, 0, W, H); }
  g.restore();
}

// ---- thank you ----
const C0 = 39.6;
export function paintCredits(g, t) {
  g.fillStyle = '#030101'; g.fillRect(0, 0, W, H); const u = t - C0, on = sm(.15, .7, u), out = 1 - sm(6.2, 6.72, u), gl = g.createRadialGradient(W / 2, H * .44, 0, W / 2, H * .44, 1150); gl.addColorStop(0, `rgba(66,28,9,${on * out})`); gl.addColorStop(1, 'rgba(8,3,1,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) { const a = Math.sin(i * 127.1) * 43758.5, b = Math.sin(i * 311.7) * 24634.6, p = a - Math.floor(a), q = b - Math.floor(b), y = ((q + u * (.035 + .03 * p)) % 1) * H, x = p * W + 30 * Math.sin(u * 1.3 + i); g.save(); g.translate(x, y); g.rotate(u * (p - .5) * 4 + i); g.globalAlpha = .5 * on * out; g.fillStyle = ['#a8332a', '#d9c9b4', '#8e4a3c'][i % 3]; g.beginPath(); g.ellipse(0, 0, 7, 3.4, 0, 0, 7); g.fill(); g.restore(); }
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const put = (s, y, font, c, at) => say(g, s, W / 2, y + 10 * (1 - sm(at, at + .35, u)), font, c, sm(at, at + .35, u) * out), name = `400 104px ${SER}`, small = `500 37px ${SAN}`;
  put('The original Semi-Conductor, 2018', 300, `500 42px ${SAN}`, '#f3e6d0', .3); put('Starring', 395, `italic 400 88px ${SER}`, '#f0b763', .46);
  [['Rupert Parry', '@rupertmanfredi on X', .62], ['Melissa Lu', 'melissaludesigns.com', .8], ['Haylie Craig', '@haylie_craig on Instagram', .98], ['Samantha Cordingley', '', 1.16]].forEach(([a, b, at], i) => { put(a, 540 + i * 168, name, '#fdf3e0', at); if (b) put(b, 590 + i * 168, small, '#e3a95a', at + .1); });
  put('Google Creative Lab, Sydney', 1135, `500 42px ${SAN}`, '#f3e6d0', 1.36); g.globalAlpha = sm(1.8, 2.1, u) * out; g.fillStyle = '#8a5526'; g.fillRect(W / 2 - 130, 1190, 260, 2.5); g.globalAlpha = 1;
  put('Thank you. I’m grateful I got', 1275, `italic 400 72px ${SER}`, '#f5c888', 1.92); put('to build on your work,', 1350, `italic 400 72px ${SER}`, '#f5c888', 2.02); put('and I hope you like it.', 1425, `italic 400 72px ${SER}`, '#f5c888', 2.14); put('Vedansh', 1502, `700 46px ${SAN}`, '#fdf3e0', 2.34);
  put('An independent revival, not made or endorsed', 1580, `500 32px ${SAN}`, '#a8937a', 2.56); put('by Google or the original team.', 1622, `500 32px ${SAN}`, '#a8937a', 2.56); g.textAlign = 'left';
}
