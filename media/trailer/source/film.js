import '@fontsource/instrument-serif/400.css'; import '@fontsource/instrument-serif/400-italic.css'; import '@fontsource-variable/instrument-sans/index.css';
import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Stage, TIERS } from '@app/stage/stage.ts';
import { seatPlan } from '@app/stage/players.ts';
import { loadScore } from '@app/score.ts';
import { PageView } from '@app/page/view.ts';
import { placeAt } from '@app/page/engrave.ts';
import * as C from './cut.js';
import { front, behind, SCREEN } from './hero.js';
import { T, OLD, LIFT, Q, FPS } from './cut.js';
import { cl, mix, sm, curve, frame, bowAt, levelAt, STROKES } from './move.js';
import * as W from './words.js';
import { stick } from './old.js';
import { paintOpen, paintCredits } from './open.js';

const q = new URLSearchParams(location.search), tall = q.get('f') === 'tall', scale = +(q.get('s') || 1);
const BW = tall ? 1080 : 1920, BH = tall ? 1920 : 1080, w = Math.round(BW * scale), h = Math.round(BH * scale);
const INSTS = 'vn1,vn2,va,vc,db,fl,ob,cl,bn,hn,tpt,timp'.split(',');
let seed = 1; const reseed = (n) => { seed = (n * 7919 + 13) % 2147483647; }; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const J = async (f) => (await fetch(`./data/${f}.json`)).json();
const [oldEv, newEv, LOUD] = await Promise.all(['old', 'fresh', 'loud'].map(J));
const loudAt = (t) => cl((LOUD[cl(Math.round(t * FPS), 0, LOUD.length - 1)] ?? 0) * 2.6);

if (q.get('msaa')) TIERS.full.msaa = +q.get('msaa');
const s = new Stage(document.getElementById('gl'), 'full'); s.locked = true; s.calm = false; s.film = [w, h]; s.resize(); s.setKey(0, true); window.s = s;
const comp = s.composer, draw = comp.render.bind(comp); let live = false; comp.render = (dt) => { if (live) draw(dt); };
// one stray glint can be thousands of times brighter than the rest and bloom into a white ball: cap it
comp.insertPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 v; void main(){ vec4 c=texture2D(tDiffuse,v); c.rgb=min(max(c.rgb,vec3(0.)),vec3(3.2)); if(!(c.r+c.g+c.b<20.)) c=vec4(0.,0.,0.,1.); gl_FragColor=c; }' }), 1);
let CAM = null; s.moveCamera = (dt) => { const c = CAM(s.t); s.camera.position.set(...c.pos); s.look.set(...c.look); s.setFov(c.fov); s.camera.up.set(Math.sin(c.roll ?? 0), Math.cos(c.roll ?? 0), 0); s.camera.lookAt(s.look); };

// a small kick of the lens on every stroke, which the eye feels more than sees
const kick = (t) => { let k = 0; for (const x of STROKES) { const d = t - x.t; if (d >= 0 && d < .6) k = Math.max(k, x.cr * Math.exp(-d / .11)); } return k; };
const L3 = (a, b, k) => a.map((x, i) => mix(x, b[i], k));
/** From one camera to another across a shot. e shapes the travel. */
const move = (a, b, wide, high, e = (x) => x) => { const [p, r] = tall ? high : wide; return (t) => { const k = e(cl((t - a) / (b - a), -.3, 1.3)); return { pos: L3(p.pos, r.pos, k), look: L3(p.look, r.look, k), fov: mix(p.fov, r.fov, k) * (1 - .035 * kick(t)), roll: mix(p.roll ?? 0, r.roll ?? 0, k) }; }; };
const out = (x) => 1 - (1 - cl(x)) ** 2.4, soft = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const V = (pos, look, fov, roll = 0) => ({ pos, look, fov, roll });

// the figure and its players, seen the same way in 2018 and now
const first = (t) => { const k = soft((t - 8.86667) / 6), z = mix(tall ? 7.2 : 5.3, tall ? 6.4 : 4.5, k); return V([0, 1.75, z], [0, tall ? 1.0 : .98, -2], tall ? 40 : 38); };
const wake = (t) => { const c = first(T.g), k = out((t - T.dum1 + .02) / (T.f - T.dum1 + .1)), d = tall ? V([0, 4.3, 10.5], [0, 1.9, -5], 58) : V([0, 3.35, 9.2], [0, 1.75, -4], 50); return { pos: L3(c.pos, d.pos, k), look: L3(c.look, d.look, k), fov: mix(c.fov, d.fov, k) * (1 - .035 * kick(t)) }; };

const SHOTS = [
  { id: 'old', a: 0, b: LIFT, flat: true, place: 'wooden', size: 3, cam: first },
  { id: 'lift', a: LIFT, b: T.f, place: 'wooden', size: 3, cam: (t) => t < T.dum1 - .05 ? first(t) : wake(t), gather: T.dum1 - 1.35,
    light: (t) => t < T.g ? 0 : curve([[T.g, .05], [T.g + .04, .16], [T.g + .13, .07], [T.g + .18, .24], [T.g + .27, .1], [T.g + .32, .34], [T.g + .4, .16], [T.dum1 + .03, 1.15], [T.dum1 + .9, 1]], t), glow: (t) => curve([[LIFT, 0], [LIFT + .45, 0], [LIFT + 1.25, 1.25], [T.g, .95], [T.dum1 + .05, 1.35], [T.dum1 + .8, 1]], t) },
  { id: 'golden', a: T.f, b: T.run, place: 'golden', size: 3, you: 2.4, cam: move(T.f, T.run, [V([0, 6.6, 25], [0, 5.2, -4], 56), V([0, 3.9, 12.6], [0, 3.1, -4], 48)], [V([0, 7.6, 27], [0, 5.6, -4], 70), V([0, 4.6, 15], [0, 3.6, -4], 62)], (x) => .15 * x + .85 * out(x)) },
  { id: 'eyes', a: T.run, b: T.runB, place: 'golden', size: 3, eyes: 'own', view: 'podium', cam: move(T.run, T.runB, [V([-.03, 1.98, .28], [-.1, .95, -5.2], 64), V([.02, 1.94, .08], [.05, 1.0, -5.2], 60)], [V([-.03, 2.06, .34], [-.1, .8, -5.2], 80), V([.02, 2.0, .12], [.05, .86, -5.2], 77)], soft) },
  { id: 'wing', a: T.runB, b: T.runB + 1.11, place: 'golden', size: 3, favour: 'vn1', ex: .8, cam: move(T.runB, T.runB + 1.11, [V([-4.9, 1.85, 1.15], [-.2, 1.15, -1.7], 38), V([-4.45, 1.75, 1.3], [.15, 1.2, -1.2], 36)], [V([-5.0, 1.95, 1.4], [-.7, 1.1, -1.2], 60), V([-4.5, 1.85, 1.5], [-.35, 1.15, -.9], 57)], soft) },
  { id: 'score', a: T.runB + 1.11, b: T.swell, place: 'wooden', size: 3, sheet: true, view: 'podium', eyes: 'own', shelf: .77, cam: move(T.runB + 1.11, T.swell, [V([0, 2.05, .3], [0, .2, -4], 62), V([0, 2.05, .2], [0, .2, -4], 59)], [V([0, 2.05, .3], [0, .35, -4], 82), V([0, 2.05, .2], [0, .35, -4], 79)], soft) },
  { id: 'stone', a: T.swell, b: T.hit2, place: 'stone', size: 3, you: 2.3, cam: move(T.swell, T.hit2, [V([2.6, 7.4, 17.5], [0, 2.6, -4], 48, .02), V([.6, 4.4, 11.5], [0, 2.2, -4], 46)], [V([1.6, 8.4, 19], [0, 3.6, -4], 64, .02), V([.3, 5.4, 12.5], [0, 2.7, -4], 62)], out) },
  { id: 'gold2', a: T.hit2, b: T.hit3, place: 'golden', size: 3, cam: move(T.hit2, T.hit3, [V([5.6, 3.1, 3.2], [-.6, 1.2, -2.2], 44, -.03), V([5.1, 2.6, 2.6], [-.4, 1.3, -2.0], 40)], [V([4.6, 3.3, 4.4], [-.3, 1.2, -1.4], 62, -.03), V([4.2, 2.8, 3.8], [-.2, 1.3, -1.2], 58)], out) },
  { id: 'breath', a: T.hit3, b: T.last, place: 'wooden', size: 3, ex: .86, cam: move(T.hit3, T.last, [V([-.62, 1.62, -3.1], [.05, 1.78, 1], 47), V([-.3, 1.52, -2.4], [.02, 2.02, 1], 46)], [V([-.5, 1.62, -3.2], [.03, 1.72, 1], 58), V([-.25, 1.55, -2.45], [.01, 1.88, 1], 56)], soft) },
  ...[[0, T.last, T.c[1], 0], [1, T.c[1], T.c[3], 1], [2, T.c[3], T.c[5], 2], [3, T.c[5], T.c[7], 3]].map(([k, a, b, size]) => ({ id: 'grow' + k, a, b, place: ['wooden', 'stone', 'golden', 'wooden'][k], size, you: 1.7, cam: (t) => { const x = out((t - T.last) / (T.c[7] - T.last)) , p = tall ? [V([0, 3.4, 5.6], [0, 1.0, -2.2], 54), V([0, 5.2, 9.2], [0, 1.1, -4], 60)] : [V([0, 2.7, 4.5], [0, 1.1, -2.2], 46), V([0, 4.0, 7.2], [0, 1.15, -4], 52)]; return { pos: L3(p[0].pos, p[1].pos, x), look: L3(p[0].look, p[1].look, x), fov: mix(p[0].fov, p[1].fov, x) * (1 - .04 * kick(t)) }; } })),
  { id: 'dance', a: T.c[7], b: T.pen - .06, place: 'stone', size: 3, ex: .82, cam: move(T.c[7], T.pen, [V([1.5, 1.25, -2.7], [-.1, 1.7, 2], 48, .045), V([.95, 1.3, -2.35], [0, 1.7, 2], 46, -.02)], [V([.75, 1.24, -1.95], [-.05, 1.66, 1.4], 74, .045), V([.45, 1.28, -1.7], [0, 1.7, 1.4], 74, -.02)], soft) },
  { id: 'pen', a: T.pen - .06, b: T.fin - .2, place: 'golden', size: 3, cam: move(T.pen, T.fin, [V([-6.2, 5.4, 3.6], [.2, .9, -2.6], 48, .02), V([-5.4, 4.6, 3.4], [.2, 1.0, -2.6], 45)], [V([-4.6, 5.8, 6.0], [.1, .9, -2], 62, .02), V([-4.0, 5.0, 5.4], [.1, 1.0, -2], 59)], out) },
  { id: 'fin', a: T.fin - .2, b: T.fin + .4, place: 'golden', size: 3, you: 1.35, cam: move(T.fin - .2, T.fin + .5, [V([0, 1.45, 4.0], [0, 1.95, -3], 54), V([0, 1.55, 4.6], [0, 2.05, -3], 56)], [V([0, 1.5, 5.6], [0, 1.9, -3], 60), V([0, 1.75, 7.0], [0, 2.05, -3], 60)], out) },
  { id: 'fling', a: T.fin + .4, b: T.cheer, place: 'golden', size: 3, you: 1.1, crowd: true, ex: 1.25, warm: .55, cam: move(T.fin + .4, T.cheer, [V([-.24, 1.16, -1.55], [.03, 2.1, .9], 68, .02), V([-.1, 1.18, -1.86], [.02, 2.06, .9], 67)], [V([-.18, 1.14, -1.6], [.03, 1.98, .9], 84, .02), V([-.08, 1.16, -1.92], [.01, 1.98, .9], 82)], out) },
  { id: 'cheer', a: T.cheer, b: T.bow, place: 'golden', size: 3, you: 1.3, crowd: true, ex: 1.35, warm: .8, cam: move(T.cheer, T.bow, [V([-.3, 1.3, -1.6], [.05, 1.98, 1], 70, .015), V([-.16, 1.3, -1.68], [.03, 2.1, 1], 73)], [V([-.22, 1.3, -1.65], [.03, 2.3, 1], 88, .015), V([-.12, 1.3, -1.72], [.02, 2.4, 1], 90)], soft) },
  { id: 'bow', a: T.bow, b: T.over, place: 'golden', size: 3, ex: 1.5, you: 1.05, warm: 2.6, bow: true, facing: -1, cam: move(T.bow, C.END, [V([0, 1.7, 4.7], [0, 2.05, -3], 46), V([0, 2.3, 7.6], [0, 2.75, -3], 46)], [V([0, 1.9, 7.2], [0, 2.35, -3], 54), V([0, 2.5, 10.2], [0, 3.0, -3], 54)], (x) => 1 - (1 - cl(x)) ** 1.7) },
  { id: 'credits', a: T.over, b: C.END, flat: true, place: 'wooden', size: 3, cam: first },
];
window.shots = SHOTS.map((x) => [x.id, x.a, x.b]);

let now = null, evAt = 0, pages = null, full = null, placed = '';
async function enter(shot) {
  const warm = shot.warm ?? 1.3, t0 = shot.a - warm; now = shot; reseed(Math.round(shot.a * 1000) + 5);
  if (s.place !== shot.place) await s.setPlace(shot.place);
  s.view = shot.view ?? 'wing'; s.eyes = shot.eyes ?? 'behind'; s.replaying = !shot.eyes; s.t = t0; CAM = shot.cam;
  s.reset(); s.setOrchestra(INSTS, shot.size); s.gatherAt = shot.gather ?? -99; s.queue = []; s.houseLight = s.houseGoal = shot.bow || shot.crowd ? 1.6 : .55; s.stand = s.joy = 0; s.spark.from.array.fill(-99); s.spark.from.needsUpdate = true;
  s.u.uBeats.value.set(-99, -99, -99, -99); s.u.uIdle.value = 0; s.u.uTint.value.copy(s.tint); s.attentive = true; s.u.uChat.value = 0; s.you.pose.clear(); s.you.trails.forEach((x) => (x.pts = [])); s.you.facing = shot.facing ?? 1; s.you.bow = 0; s.u.uLoud.value = loudAt(t0);
  s.shelf = shot.shelf ?? 0;
  if ((shot.sheet || shot.eyes) && !pages) { full = await loadScore('beethoven5'); const el = document.getElementById('sheet'); el.style.width = (tall ? 1080 : 1500) + 'px'; el.style.height = (tall ? 1040 : 830) + 'px'; pages = await PageView.open(el); pages.set(full, 0); }
  evAt = newEv.findIndex((e) => e.at >= t0 - .4); if (evAt < 0) evAt = newEv.length;
  if (shot.crowd) { s.joy = .75; s.stand = .4; }
  if (shot.bow) { shower(); s.stand = 1; s.joy = 1; }
  thrown = !!shot.bow; if (!shot.bow) { s.rose = []; s.petals.visible = false; }
  live = false; const n = Math.round(warm * FPS); for (let i = n; i > 0; i--) step(shot.a - i / FPS);
}
/** Roses and petals, a little sooner than in the app because the film is short. */
function shower() { s.curtain(1); const at = now.bow ? T.title - 1.5 : T.fin + .1; for (const r of s.rose) r.when = at + .12 + (r.when - s.t - 1.8) * .55; s.petals.material.uniforms.uFall.value = at - 4.4; thrown = true; }
let thrown = false;
const SUB = 3;
function step(t) { const draw = live; live = false; for (let i = SUB - 1; i > 0; i--) tick(t - i / FPS / SUB); live = draw; tick(t); }
const inOf = (e) => (e.whole || e.desk === 9);
function tick(t) {
  const m = frame(t + .035); let next = 0;
  while (evAt < newEv.length && newEv[evAt].at <= t + .25 / FPS) { const e = newEv[evAt++]; s.strike({ inst: e.inst, note: { t: 0, d: e.d, pitch: e.pitch, v: .8, art: e.art, slur: e.slur, desk: e.desk }, whole: inOf(e), at: 0, loud: e.loud, seconds: e.seconds > .5 && e.at < T.run ? 1.1 : Math.max(e.seconds, .1) }, 0); }
  for (const x of STROKES) if (x.t > t - 1 / FPS / SUB && x.t <= t) s.beat(.25 + x.cr);
  if (now.favour) { if (t >= T.runB && t < T.runB + 1 / FPS / SUB) s.greet(['vn1']); }
  if (now.eyes && !now.sheet) { const pos = t < T.runB ? 10.5 + (t - T.run) * Q : 26.5; const d = pages.onStand(s.desk.page, Math.max(6, pos)); if (d.drawn) s.desk.refresh(false); }
  if (now.bow) s.you.bow = bowAt(t);
  s.light = now.light ? now.light(t) : 1; s.you.glow = now.glow ? now.glow(t) : (now.you ?? 1) * (1 + .4 * kick(t));
  if ((now.id === 'fling' || now.id === 'cheer') && t >= T.fin + .08 && !thrown) shower();
  const dt = Math.max(1e-4, t - s.t); s.renderer.toneMappingExposure = 1.22 * (now.ex ?? 1) * (1 + .1 * kick(t));
  s.update(dt, { level: m.level, aim: now.favour ? -.8 : m.lean, pull: now.favour ? .9 : 0, next, guide: 0, loud: loudAt(t), frame: m }, (i) => (now.favour ? (i === 'vn1' || i === 'vn2' ? .9 : -.5) : 0));
}

const el = document.getElementById('out'); el.width = w; el.height = h; const g = el.getContext('2d', { alpha: false });
const SER = "'Instrument Serif'";
for (const [n, k] of [['SemiBold', 600]]) document.fonts.add(await new FontFace('Google Sans Film', `url(./fonts/GoogleSans-${n}.ttf)`, { weight: String(k) }).load());
await Promise.all([document.fonts.load(`80px ${SER}`), document.fonts.load(`italic 80px ${SER}`), document.fonts.load(`400 39px 'Instrument Sans Variable'`)]);

/** Joints of the figure on the screen, taken from the same body the light is grown on. */
function joints() { const o = {}, v = new THREE.Vector3(); for (const [k, p] of s.you.pose) { v.copy(p).project(s.camera); o[k] = [(v.x * .5 + .5) * BW, (.5 - v.y * .5) * BH]; } return o; }
const plan = seatPlan(['vn1', 'vn2', 'va', 'vc', 'db'], 0).seats;
function flatSeats() { const v = new THREE.Vector3(), up = new THREE.Vector3(); return plan.map((p) => { v.set(p.x * 1.0, p.y, p.z).project(s.camera); up.set(p.x, p.y + 1.35, p.z).project(s.camera); return { inst: p.inst, x: BW / 2 + (tall ? { vn1: -.405, vn2: -.255, va: .215, vc: .325, db: .43 } : { vn1: -.32, vn2: -.18, va: .15, vc: .262, db: .37 })[p.inst] * BW, y: (.5 - v.y * .5) * BH, h: (up.y - v.y) * .5 * BH * (tall ? .6 : 1) }; }).sort((a, b) => a.y - b.y); }

function words(t) {
  const fade = (a, b, i, o) => sm(a, a + i, t) * (1 - sm(b - o, b, t));
  for (const [a, b, text, o] of W.LINES) {
    if (t < a || t > b) continue;
    const size = (o.big ? (tall ? 210 : 190) : tall ? 92 : 84), quick = o.quick, ink = o.paper ? '#2a1a10' : o.old === 1 ? mixc('#f6e9d2', '#2a211b', o.big ? 0 : 1) : '#fdf0dc';
    g.save(); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    let z = size; const set = () => (g.font = `${o.big ? 'italic ' : ''}400 ${z}px ${SER}`); set();
    const lines = wrap(text, BW * (tall ? .86 : .9)), lh = z * 1.04, Y = o.big ? (tall ? BH * .245 : BH * .2) : (tall ? BH * .745 : BH * .935) - (lines.length - 1) * lh * (tall ? .5 : 1);
    let k = 0; const all = text.split(' ').length;
    if (!o.old || o.old === 2) { const f = fade(a, b, .2, .15), y0 = Y - lh * 1.5, gr = g.createLinearGradient(0, y0, 0, Y + lh * (lines.length - .2)), C0 = o.paper ? '247,235,211' : '10,4,2', kk = o.paper ? 1.55 : 1; gr.addColorStop(0, `rgba(${C0},0)`); gr.addColorStop(.5, `rgba(${C0},${.6 * kk * f})`); gr.addColorStop(.78, `rgba(${C0},${.6 * kk * f})`); gr.addColorStop(1, `rgba(${C0},${tall ? 0 : .7 * kk * f})`); if (o.old !== 2) { g.fillStyle = gr; g.fillRect(0, y0, BW, tall ? lh * (lines.length + 1.5) : BH - y0); } }
    lines.forEach((ln, r) => { const ws = ln.split(' '), sp = g.measureText(' ').width, wide = g.measureText(ln).width; let x = (BW - wide) / 2;
      for (const wd of ws) { const d = quick ? .035 : .09, i = quick ? .16 : .42, al = sm(a + k * d, a + k * d + i, t) * (1 - sm(b - (quick ? .1 : .25), b, t)), dy = (1 - sm(a + k * d, a + k * d + i * 1.3, t)) * (quick ? 16 : 12);
        g.globalAlpha = al; if (!(o.old === 1 && !o.big) && !o.paper) { g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 22; } g.fillStyle = ink; g.fillText(wd, x, Y + r * lh + dy); x += g.measureText(wd).width + sp; k++; } });
    g.restore();
  }
  title(t);
}
const mixc = (a, b, k) => { const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(mix(v, y[i], k))).join(',')})`; };
function wrap(text, room) { const ls = []; let cur = ''; for (const wd of text.split(' ')) { const n = cur ? cur + ' ' + wd : wd; if (g.measureText(n).width > room && cur) { ls.push(cur); cur = wd; } else cur = n; } ls.push(cur);
  if (ls.length === 2) { const ws = text.split(' '); let best = ls, w0 = 1e9; for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' '), m = Math.max(g.measureText(a).width, g.measureText(b).width); if (m < w0) { w0 = m; best = [a, b]; } } return best; } return ls; }
/** The address in a rounded box with a link sign. It comes in right after the name, and stays still and full for more than three seconds. */
function address(t, cy) {
  const k = sm(TITLE + .3, TITLE + .7, t); if (k <= 0) return; const dark = new URLSearchParams(location.search).get('box') === 'dark';
  const ask = new URLSearchParams(location.search), z = (tall ? 54 : 60) * +(ask.get('big') || 1), sign = z * .86, gap = z * .34, pad = z * .62, b = z * 1.72; g.save(); g.globalAlpha = k; g.letterSpacing = '.5px'; g.font = `${ask.get('wt') || 600} ${z}px 'Google Sans Film'`;
  const wide = g.measureText(W.LINK).width, a = wide + sign + gap + pad * 2, x = (BW - a) / 2, y = cy - b / 2, ink = dark ? '#fff6e2' : '#2a1208';
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 44; g.shadowOffsetY = 10; g.fillStyle = dark ? 'rgba(18,8,4,.82)' : '#fff3dc'; rr(x, y, a, b, b * .34); g.fill(); g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetY = 0;
  if (dark) { g.strokeStyle = '#ffc878'; g.lineWidth = 3; g.stroke(); }
  // two links of a chain
  g.save(); g.translate(x + pad + sign / 2, cy); g.rotate(-Math.PI / 4); g.strokeStyle = dark ? '#ffc26e' : '#b4501c'; g.lineWidth = z * .085; for (const s1 of [-1, 1]) { rr(s1 * sign * .24 - sign * .32, -sign * .18, sign * .64, sign * .36, sign * .18); g.stroke(); } g.restore();
  g.fillStyle = ink; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(W.LINK, x + pad + sign + gap, cy + z * .25); g.restore();
}
const TITLE = T.title;
/** The tip of a baton, drawing light around the name. */
function spark(t, y) {
  const a = TITLE + .55, on = sm(a, a + .3, t); if (on <= 0) return; const at = (u) => { const q = -.5 + (u - a) * 1.75; return [BW / 2 + 500 * Math.sin(q), y - 62 + 128 * Math.sin(q * 2 + .5)]; }; g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.shadowColor = '#ff9a3c';
  for (let i = 0; i < 26; i++) { const u0 = t - i * .018, u1 = u0 - .018; if (u1 < a) break; const k = 1 - i / 26; g.globalAlpha = on * k * k * .75; g.strokeStyle = '#ffc06a'; g.lineWidth = 1.5 + 6 * k; g.beginPath(); g.moveTo(...at(u0)); g.lineTo(...at(u1)); g.stroke(); }
  const [x, v] = at(t), r = g.createRadialGradient(x, v, 0, x, v, 46); g.globalAlpha = on; r.addColorStop(0, 'rgba(255,246,220,1)'); r.addColorStop(.18, 'rgba(255,205,120,.75)'); r.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = r; g.fillRect(x - 46, v - 46, 92, 92); g.restore();
}
function title(t) {
  if (t < TITLE - .5) return;
  const k = sm(TITLE - .5, TITLE + .5, t); g.save();
  const gr = g.createLinearGradient(0, 0, 0, BH); gr.addColorStop(0, `rgba(9,4,2,${.8 * k})`); gr.addColorStop(tall ? .34 : .44, `rgba(9,4,2,${.52 * k})`); gr.addColorStop(tall ? .5 : .62, `rgba(9,4,2,${.04 * k})`); gr.addColorStop(.78, `rgba(9,4,2,${.08 * k})`); gr.addColorStop(1, `rgba(9,4,2,${.88 * k})`); g.fillStyle = gr; g.fillRect(0, 0, BW, BH);
  g.textBaseline = 'alphabetic'; g.textAlign = 'left'; const z = tall ? 190 : 310, y = tall ? BH * .235 : BH * .335, f = (it, n) => `${it ? 'italic ' : ''}400 ${n}px ${SER}`;
  g.letterSpacing = `${-z * .02}px`; g.font = f(1, z); const a = g.measureText(W.NAME[0]).width; g.font = f(0, z); const b = g.measureText(W.NAME[1]).width, gap = 0, x0 = (BW - a - b - gap) / 2;
  const sweep = cl((t - TITLE) / 1.05), edge = x0 - 200 + (a + b + 600) * soft(sweep), rev = g.createLinearGradient(edge - 260, 0, edge, 0);
  const paint = (c, txt, x, it) => { const G = g.createLinearGradient(edge - 320, 0, edge, 0), [r0, g0, b0] = c; G.addColorStop(0, `rgba(${r0},${g0},${b0},1)`); G.addColorStop(.72, 'rgba(255,246,226,1)'); G.addColorStop(1, 'rgba(255,240,205,0)'); g.font = f(it, z); g.fillStyle = G; g.shadowColor = `rgba(255,170,80,${.55 * (1 - soft(sweep)) + .16})`; g.shadowBlur = 46; g.fillText(txt, x, y); };
  paint([255, 194, 110], W.NAME[0], x0, 1); paint([250, 240, 224], W.NAME[1], x0 + a + gap, 0); g.letterSpacing = '0px';
  g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 24; g.textAlign = 'center';
  const k2 = sm(TITLE + .75, TITLE + 1.35, t); g.globalAlpha = k2; g.fillStyle = '#ffd596'; g.font = f(1, tall ? 58 : 78); if (tall) { g.font = f(1, 61); const i = W.TAGLINE.indexOf('.') + 2; g.fillText(W.TAGLINE.slice(0, i), BW / 2, y + 108 + (1 - k2) * 10); g.fillText(W.TAGLINE.slice(i), BW / 2, y + 182 + (1 - k2) * 10); } else g.fillText(W.TAGLINE, BW / 2, y + 118 + (1 - k2) * 10);
  address(t, tall ? y + 310 : BH * .85); spark(t, y);
  const k3 = sm(TITLE + 1.3, TITLE + 1.9, t); g.globalAlpha = k3; g.fillStyle = '#fbeeda'; g.font = `500 ${tall ? 32 : 40}px 'Instrument Sans Variable'`; g.fillText(W.CREDIT, BW / 2, tall ? BH * .79 : BH * .95);
  g.restore();
}

// ---- the score, laid over the players as the app does ----
function score(t) {
  const pos = 26.5 + (t - T.runB) * Q; pages.follow(pos, Q); const c = pages.front, p = placeAt(pages.sheet, pages.placed, pos), W0 = tall ? 1080 : 1500, sw = c.width, sh = c.height, a = now.a;
  const k = out((t - a) / .26), dive = soft((t - a - .16) / .95), zoom = mix(1, tall ? 2.0 : 1.62, dive), pw = (tall ? 1040 : 1500), ph = pw * sh / sw, x = (BW - pw) / 2, y = mix(BH + 20, tall ? BH * .36 : BH * .235, k);
  g.save(); const rr0 = pw / (W0 - 16), px = p ? x + (p.bar.x + p.bar.w * .5) * rr0 : BW / 2, py = y + ph * (tall ? .62 : .66), tx = mix(px, Math.max(BW * .56, BW + 26 - (x + pw + 8 - px) * (tall ? 2.0 : 1.62)), dive), ty = mix(py, BH * (tall ? .47 : .47), dive); g.translate(tx, ty); g.scale(zoom, zoom); g.translate(-px, -py);
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 60; g.fillStyle = '#f7ebd3'; rr(x - 8, y, pw + 16, ph + 400, 14); g.fill(); g.shadowBlur = 0;
  g.save(); rr(x - 8, y, pw + 16, ph + 400, 14); g.clip(); g.drawImage(c, x, y, pw, ph);
  if (p) { const r = pw / (W0 - 16), b = p.bar; g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(255,186,84,.55)'; rr(x + b.x * r, y + b.y * r, b.w * r, b.h * r, 6); g.fill(); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#c4551c'; g.fillRect(x + (p.x + 3) * r, y + b.y * r, 4, b.h * r); }
  g.restore(); g.restore();
}
const rr = (x, y, a, b, r) => { g.beginPath(); g.roundRect(x, y, a, b, r); };

// ---- you, in front of your webcam. A drawn stand-in until there is a real shot ----
function person(t, x, y, a, b, back = 0) { const k = w / BW * (a < BW * .4 ? 2 : 1), p = front(frame(t + .035), a * k, b * k, back); g.drawImage(p.im, x, y, a, b); lastAt = p.at.map((o) => Object.fromEntries(Object.entries(o).map(([n, q]) => [n, [x + q[0] / k, y + q[1] / k]]))); }
let lastAt = null;
/** What the app draws on your camera picture: both arms, a ring round each hand, the bend of each elbow. k: how far it has been drawn. */
function track(t, x, y, a, b, k, g1 = g) {
  if (k <= 0 || !lastAt) return; const g = g1, BR = '#ffc26e', CR = '#fff3dc', u = b * .2, wd = Math.max(4, u * .06); g.save(); g.beginPath(); g.rect(x, y, a, b); g.clip(); g.lineCap = g.lineJoin = 'round';
  const arm = (pts, z) => { for (const [ww, c, al] of [[z * 2.6, BR, .28], [z, BR, 1], [z * .35, CR, 1]]) { g.globalAlpha = al; g.lineWidth = ww; g.strokeStyle = c; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); } g.globalAlpha = 1; }, lerp = (p, q, v) => [p[0] + (q[0] - p[0]) * v, p[1] + (q[1] - p[1]) * v];
  const [l, rt] = lastAt, mid = lerp(l.S, rt.S, .5), k1 = cl(k * 3), k2 = cl(k * 3 - 1), k3 = cl(k * 3 - 2); arm([lerp(mid, l.S, k1), lerp(mid, rt.S, k1)], wd * .8);
  for (const { S, E, H } of lastAt) { if (k2 > 0) arm(k2 < .5 ? [S, lerp(S, E, k2 * 2)] : [S, E, lerp(E, H, k2 * 2 - 1)], wd); if (k2 > .5) for (const q of [S, E]) { g.fillStyle = CR; g.beginPath(); g.arc(...q, wd * .9, 0, 7); g.fill(); }
    if (k3 > 0) { g.globalAlpha = k3; g.beginPath(); g.arc(...H, wd * (4 + 2 * (1 - k3)), 0, 7); g.fillStyle = 'rgba(255,194,110,.22)'; g.fill(); g.lineWidth = wd * .4; g.strokeStyle = CR; g.stroke(); g.globalAlpha = 1; } }
  g.restore();
}
/** You from behind, in front of a laptop, with the hall and your own tracked picture on its screen. */
function desk(t, bg) {
  const W0 = SCREEN.width, H0 = SCREEN.height, sg = SCREEN.getContext('2d'), z = Math.max(W0 / bg.width, H0 / bg.height), sw = W0 / z, sh = H0 / z; sg.drawImage(bg, (bg.width - sw) / 2, (bg.height - sh) / 2, sw, sh, 0, 0, W0, H0);
  const ca = W0 * .36, cb = ca * .75, cx = W0 - ca - 30, cy = 30, p = front(frame(t + .035), 640, 480), q = ca / 640; sg.save(); sg.beginPath(); sg.roundRect(cx, cy, ca, cb, 20); sg.clip(); sg.drawImage(p.im, cx, cy, ca, cb); lastAt = p.at.map((o) => Object.fromEntries(Object.entries(o).map(([n, v]) => [n, [cx + v[0] * q, cy + v[1] * q]]))); track(t, cx, cy, ca, cb, 1, sg); sg.restore(); sg.strokeStyle = 'rgba(255,243,220,.75)'; sg.lineWidth = 3; sg.beginPath(); sg.roundRect(cx, cy, ca, cb, 20); sg.stroke();
  g.drawImage(behind(frame(t + .035), w, h, cl((t - T.f - .3) / (T.run - T.f - .3)), tall), 0, 0, BW, BH);
}
// Your real shot: tools/you.sh turns the video into out/you/0001.jpg and on, 30 a second. Without it the stand-in is drawn.
const shotOfYou = new Map();
async function real(t) {
  const c = C.YOU.find((c) => t >= c.at - .1 && t < c.to); if (!c) return null;
  const n = Math.max(1, Math.round((c.clip + t - c.at) * FPS) + 1); if (shotOfYou.has(n)) return shotOfYou.get(n);
  const im = new Image(); im.src = `/@fs${__OUT__}/you/${String(n).padStart(4, '0')}.jpg`; const ok = await im.decode().then(() => im, () => null); if (!ok && new URLSearchParams(location.search).has('real')) throw new Error('no picture of you, number ' + n); shotOfYou.clear(); shotOfYou.set(n, ok); return ok;
}
let mine = null;
/** Your picture, mirrored as on your own screen, or the stand-in. */
function self(t, x, y, a, b) { if (!mine) return person(t, x, y, a, b); g.save(); g.beginPath(); g.rect(x, y, a, b); g.clip(); g.translate(2 * x + a, 0); g.scale(-1, 1); fit(mine, x, y, a, b); g.restore(); }
const fit = (im, x, y, a, b) => { const k = Math.max(a / im.width, b / im.height), sw = a / k, sh = b / k; g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, a, b); };
/** Your camera picture in a small box, with your arms drawn over it, as the app shows it. */
function inset(t, from) {
  const a = tall ? 560 : 500, b = a * .75, k = out((t - from) / .25), x = tall ? (BW - a) / 2 : BW - a - 64, y = (tall ? 150 : 60) - (1 - k) * 40; g.save(); g.globalAlpha = k;
  g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 50; g.fillStyle = '#120b08'; rr(x, y, a, b, 24); g.fill(); g.shadowBlur = 0; rr(x, y, a, b, 24); g.save(); g.clip(); person(t, x, y, a, b, 2.1); track(t, x, y, a, b, k * 2 - 1); g.restore();
  g.globalAlpha = k; g.strokeStyle = 'rgba(255,243,220,.8)'; g.lineWidth = 3; rr(x, y, a, b, 24); g.stroke(); g.restore();
}
function you(t, bg) {
  if (t >= T.f + .3 && t < T.run) desk(t, bg);
  if (t >= T.run && t < T.runB && tall) { fit(bg, 0, BH / 2, BW, BH / 2); self(t, 0, 0, BW, BH / 2 - 3); track(t, 0, 0, BW, BH / 2 - 3, (t - T.run - .25) / .55); g.fillStyle = '#050201'; g.fillRect(0, BH / 2 - 3, BW, 6); }
  else if (t >= T.run && t < T.runB) { fit(bg, BW / 2, 0, BW / 2, BH); self(t, 0, 0, BW / 2 - 3, BH); track(t, 0, 0, BW / 2 - 3, BH, (t - T.run - .25) / .55); g.fillStyle = '#050201'; g.fillRect(BW / 2 - 3, 0, 6, BH); }
  if (t >= T.cheer && t < T.bow) inset(t, T.cheer);
  if (t >= T.bow && t < T.bow + 1.9) {
    const k = out((t - T.bow) / .3), off = 1 - sm(T.bow + 1.5, T.bow + 1.9, t), b = BH * (tall ? .58 : .76), a = b * 9 / 16, x = (BW - a) / 2, y = BH * (tall ? .09 : .05) + (1 - k) * 60;
    g.save(); g.globalAlpha = off; g.filter = `blur(${26 * w / BW}px) brightness(.45)`; g.drawImage(bg, -40, -40, BW + 80, BH + 80); g.filter = 'none';
    g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 70; g.fillStyle = '#000'; rr(x, y, a, b, 26); g.fill(); g.shadowBlur = 0; rr(x, y, a, b, 26); g.clip();
    fit(bg, x, y, a, b / 2); self(t, x, y + b / 2, a, b / 2); g.restore();
  }
}

const mode = q.get('mode') || 'all'; // 'plate' films the hall alone, 'comp' lays words and drawings over what was filmed
const plate = async (i) => { const im = new Image(); im.src = `/@fs${__OUT__}/plates/${tall ? 'tall' : 'wide'}/${String(i).padStart(4, '0')}.jpg`; await im.decode(); return im; };
async function show(t) {
  const shot = SHOTS.find((x) => t >= x.a - 1e-6 && t < x.b - 1e-6) ?? SHOTS[SHOTS.length - 1];
  const f = Math.round((t - shot.a) * FPS);
  if (shot !== now || t <= s.t || t - s.t > 1.6 / FPS) { await enter(shot); live = false; for (let x = Math.ceil(shot.a * FPS - 1e-6) / FPS; x < t - .5 / FPS; x += 1 / FPS) step(x); }
  live = !shot.flat && mode !== 'comp'; step(t); const bg = !shot.flat && mode === 'comp' ? await plate(Math.round(t * FPS)) : s.renderer.domElement; g.setTransform(1, 0, 0, 1, 0, 0);
  if (!shot.flat) g.drawImage(bg, 0, 0, w, h); if (mode === 'plate') return; g.setTransform(w / BW, 0, 0, h / BH, 0, 0);
  if (shot.id === 'old') paintOpen(g, t, { BW, BH, tall, w, h, J: joints(), seats: flatSeats(), ev: oldEv });
  if (shot.id === 'credits') { paintCredits(g, t); return; }
  if (shot.id === 'lift' && t < T.g + .3) stick(g, t, joints(), { BW, BH, tall });
  if (shot.sheet) score(t);
  mine = await real(t); you(t, bg);
  // out of black, a breath of light on the cuts that matter, and back into black
  const flash = (at, k) => { const d = t - at; if (d >= 0 && d < .3) { g.globalCompositeOperation = 'screen'; g.fillStyle = `rgba(255,196,120,${k * Math.exp(-d / .06)})`; g.fillRect(0, 0, BW, BH); g.globalCompositeOperation = 'source-over'; } };
  flash(T.dum1, .4); flash(T.dum2, .22); flash(T.fin, .34);
  words(t);
  const dark = sm(39.05, 39.55, t); if (dark > 0) { g.fillStyle = `rgba(5,2,1,${dark})`; g.fillRect(0, 0, BW, BH); }
}
window.flat = (i) => !!SHOTS.find((x) => i / FPS >= x.a - 1e-6 && i / FPS < x.b - 1e-6)?.flat;
window.shoot = async (i, qual = .97) => { await show(i / FPS); const b = await new Promise((r) => el.toBlob(r, 'image/jpeg', qual)), u = new Uint8Array(await b.arrayBuffer()); let x = ''; for (let k = 0; k < u.length; k += 32768) x += String.fromCharCode(...u.subarray(k, k + 32768)); return btoa(x); };
window.ready = 1;
