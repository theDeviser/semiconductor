// 2018, in our own hand: a bright flat page inside somebody's laptop. No picture of Google's is used or copied.
import { OLD, LIFT, T } from './cut.js';
import { cl, mix, sm } from './move.js';
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), blend = (a, b, k) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(mix(v, y[i], k))).join(',')})`; };
const PAGE = '#efe3cc', NIGHT = '#020101', INK = '#2c241f', DIM = '#6a5546';
const TONE = { vn1: '#d29a35', vn2: '#c37f3a', va: '#8f9b62', vc: '#5f8a84', db: '#55708a' };
const line = (g, pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); };
const died = (t) => sm(OLD.stop + .25, OLD.dead + .1, t);

function bones(J) { const hipL = [mix(J.hip[0], J.k0[0], .35), J.hip[1]], hipR = [mix(J.hip[0], J.k1[0], .35), J.hip[1]]; return { spine: [J.neck, J.hip], armR: [J.neck, J.s1, J.e1, J.h1], armL: [J.neck, J.s0, J.e0, J.h0], legs: [[J.hip, J.k0, J.f0], [J.hip, J.k1, J.f1]], hipL, hipR }; }
function drawStick(g, J, w, c) { const b = bones(J); line(g, b.spine, w, c); line(g, b.armL, w, c); line(g, b.armR, w, c); b.legs.forEach((l) => line(g, l, w, c)); const r = Math.hypot(J.head[0] - J.neck[0], J.head[1] - J.neck[1]) * .62; g.beginPath(); g.arc(J.head[0], J.head[1] - r * .25, r, 0, 7); g.fillStyle = c; g.fill(); }

/** Which little player is sounding, and how freshly. The tape slows at the end, so their time does too. */
const film = (src) => { const s0 = OLD.stop - .8; if (src <= s0) return .8 + src; const L = OLD.dead - OLD.stop; let u = 0, t = 0; while (u < src - s0 && t < L) { t += .004; u += .004 * Math.max(0, 1 - t / L) ** 1.15; } return OLD.stop + t; };
let when = null; const sounding = (ev, inst, t) => { when ??= ev.map((e) => ({ ...e, at: film(e.at) })).filter((e) => e.at < OLD.dead - .05); let k = 0; for (const e of when) if (e.inst === inst && t >= e.at) k = Math.max(k, Math.exp(-(t - e.at) / .2)); return k; };

function scene(g, t, o) {
  const { BW, BH, J, seats, ev, tall } = o, k = died(t), page = blend(PAGE, NIGHT, k); g.fillStyle = page; g.fillRect(-BW, -BH, BW * 3, BH * 3);
  // a plain round stage
  const fy = (J.f0[1] + J.f1[1]) / 2, sc = (J.f0[1] - J.head[1]) / 480;
  g.fillStyle = blend('#e2d2b4', '#050302', k); g.beginPath(); g.ellipse(BW / 2, fy - 70 * sc, 900 * sc, 175 * sc, 0, 0, 7); g.fill();
  const order = ['db', 'va', 'vn2', 'vc', 'vn1'];
  for (const p of seats) {
    const out = sm(OLD.stop + .15 + order.indexOf(p.inst) * .17, OLD.stop + .5 + order.indexOf(p.inst) * .17, t), a = sounding(ev, p.inst, t) * (1 - out), in0 = sm(1.0 + Math.abs(p.x - BW / 2) / BW * .5, 1.35 + Math.abs(p.x - BW / 2) / BW * .5, t), u = p.h / 135;
    const spread = 1.0, x = BW / 2 + (p.x - BW / 2) * spread, y = p.y - a * 26 * u + (1 - in0) * 30 * u; g.save(); g.globalAlpha = in0 * (1 - out * .93); g.translate(x, y); g.scale(u, u);
    const c = blend(TONE[p.inst], '#1d140e', out), d = blend(INK, '#1a110c', out), side = p.x < BW / 2 ? 1 : -1;
    g.fillStyle = c; g.beginPath(); g.roundRect(-27, -92, 54, 92, [27, 27, 8, 8]); g.fill(); g.beginPath(); g.arc(0, -117, 20, 0, 7); g.fill();
    const sw = Math.sin(t * 7 + p.x) * 9 * Math.min(1, a * 2);
    if (p.inst === 'vc' || p.inst === 'db') { const z = p.inst === 'db' ? 1.25 : 1; g.fillStyle = d; g.beginPath(); g.ellipse(side * 12, -30 * z, 19 * z, 28 * z, 0, 0, 7); g.fill(); line(g, [[side * 12, -50 * z], [side * 6, -100 * z]], 6, d); line(g, [[side * 12 - 36 + sw, -34], [side * 12 + 36 + sw, -40]], 4, d); }
    else { g.save(); g.translate(side * 16, -88); g.rotate(side * -.32); g.fillStyle = d; g.beginPath(); g.ellipse(side * 16, 0, 20, 9, 0, 0, 7); g.fill(); line(g, [[side * 34, 0], [side * 56, 0]], 5, d); g.restore(); line(g, [[side * 40 + sw, -128], [side * 16 + sw, -62]], 4, d); }
    if (a > .06) { g.globalAlpha *= a; for (let i = 0; i < 3; i++) { const an = -Math.PI / 2 + (i - 1) * .55, r0 = 34, r1 = 34 + 16 * a; line(g, [[Math.cos(an) * r0, -117 + Math.sin(an) * r0], [Math.cos(an) * r1, -117 + Math.sin(an) * r1]], 5, c); } }
    g.restore();
  }
  // circles that ask for your hands, and close when they find them
  const ask = sm(.45, .7, t) * (1 - sm(1.35, 1.75, t)), got = sm(.8, 1.0, t);
  if (ask > 0) for (const p of [J.h0, J.h1]) { g.save(); g.globalAlpha = ask; g.strokeStyle = blend('#9b8a74', '#c37f3a', got); g.lineWidth = 6 * sc; g.setLineDash(got > .9 ? [] : [15 * sc, 13 * sc]); g.beginPath(); g.arc(p[0], p[1], (44 + 26 * sm(.95, 1.5, t)) * sc, t, t + 6.284); g.stroke(); g.restore(); }
  drawStick(g, J, 21 * sc, blend(INK, DIM, k));
}

export function paintOld(g, t, o) {
  const { BW, BH, tall } = o, k = sm(.95, 2.15, t) ** 1.15; // into the screen
  if (k >= .999) { scene(g, t, o); return; }
  g.fillStyle = '#120b08'; g.fillRect(0, 0, BW, BH);
  // the laptop: its screen is this very picture, made small
  const W0 = tall ? 850 : 820, H0 = W0 * .6, cx = BW / 2, cy = tall ? BH * .5 : BH * .545, z0 = 1, cover = Math.max(BW / W0, BH / H0), z = Math.exp(mix(0, Math.log(cover * 1.02), k)), yy = mix(cy, BH / 2, k);
  g.save(); g.translate(cx, yy); g.scale(z, z);
  const gl = g.createRadialGradient(0, 0, 80, 0, 0, 900); gl.addColorStop(0, 'rgba(239,214,170,.26)'); gl.addColorStop(1, 'rgba(239,214,170,0)'); g.fillStyle = gl; g.fillRect(-1400, -1400, 2800, 2800);
  const x = -W0 / 2, y = -H0 / 2; g.fillStyle = '#3b2f29'; g.beginPath(); g.roundRect(x - 22, y - 34, W0 + 44, H0 + 56, 24); g.fill();
  g.fillStyle = '#54453c'; g.beginPath(); g.moveTo(x - 22, y + H0 + 22); g.lineTo(x + W0 + 22, y + H0 + 22); g.lineTo(x + W0 + 96, y + H0 + 62); g.lineTo(x - 96, y + H0 + 62); g.closePath(); g.fill(); g.fillStyle = '#6a584c'; g.beginPath(); g.roundRect(x - 96, y + H0 + 60, W0 + 192, 13, [0, 0, 12, 12]); g.fill();
  const on = sm(.42, .5, t); g.fillStyle = blend('#241a15', '#9be08c', on); if (on > 0) { g.shadowColor = `rgba(150,235,130,${on})`; g.shadowBlur = 16; } g.beginPath(); g.arc(0, y - 17, 5.5, 0, 7); g.fill(); g.shadowBlur = 0;
  g.beginPath(); g.roundRect(x, y, W0, H0, mix(6, 0, k)); g.clip();
  const inner = 1 / z * mix(z / cover, z, 1), sIn = mix(Math.max(W0 / BW, H0 / BH) * (tall ? 1 : 1), 1 / z, k); void inner;
  g.scale(sIn, sIn); g.translate(-BW / 2, -BH / 2 + (tall ? 0 : 0)); scene(g, t, o); g.restore();
}

/** The same lines in the dark, until light runs through them from the raised hand. */
export function stick(g, t, J, o) {
  const b = bones(J), sc = (J.f0[1] - J.head[1]) / 480, gone = sm(LIFT + .95, T.g - .1, t); if (gone >= 1) return;
  g.save(); g.globalAlpha = 1 - gone; drawStick(g, J, 21 * sc, DIM);
  // distance the light has travelled, from the baton hand inward
  const run = (path, from, to) => { let L = 0; const seg = path.slice(1).map((p, i) => { const l = Math.hypot(p[0] - path[i][0], p[1] - path[i][1]); L += l; return l; }); let left = L * cl((t - from) / (to - from)); if (left <= 0) return; const pts = [path[0]]; for (let i = 0; i < seg.length && left > 0; i++) { const f = Math.min(1, left / seg[i]); pts.push([mix(path[i][0], path[i + 1][0], f), mix(path[i][1], path[i + 1][1], f)]); left -= seg[i]; }
    g.globalCompositeOperation = 'lighter'; g.shadowColor = '#ff9a3c'; g.shadowBlur = 46 * sc; line(g, pts, 20 * sc, '#ffb65c'); g.shadowBlur = 0; line(g, pts, 9 * sc, '#fff0cf'); const e = pts[pts.length - 1]; g.shadowColor = '#ffb65c'; g.shadowBlur = 60 * sc; g.fillStyle = '#fff6df'; g.beginPath(); g.arc(e[0], e[1], 9 * sc, 0, 7); g.fill(); g.shadowBlur = 0; g.globalCompositeOperation = 'source-over'; };
  const a = LIFT; run([...b.armR].reverse(), a + .02, a + .62); run([J.neck, J.head], a + .58, a + .78); run(b.armL, a + .58, a + .98); run(b.spine, a + .58, a + .85); b.legs.forEach((l) => run(l, a + .82, a + 1.15)); g.restore();
}
