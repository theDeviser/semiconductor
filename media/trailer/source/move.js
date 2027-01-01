// How our conductor moves. Hands in shoulder widths from the chest, like the app reads them.
import { T, OLD, LIFT, Q } from './cut.js';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, sm = (a, b, t) => { const x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); };
export { cl, mix, sm };
/** Smooth curve through [time, value] rows, flat at the ends and never overshooting. */
export function curve(rows, t) {
  if (t <= rows[0][0]) return rows[0][1]; const n = rows.length; if (t >= rows[n - 1][0]) return rows[n - 1][1];
  let i = 0; while (rows[i + 1][0] < t) i++;
  const sl = (j) => { if (j <= 0 || j >= n - 1) return 0; const a = (rows[j][1] - rows[j - 1][1]) / (rows[j][0] - rows[j - 1][0]), b = (rows[j + 1][1] - rows[j][1]) / (rows[j + 1][0] - rows[j][0]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const [t0, a] = rows[i], [t1, b] = rows[i + 1], h = t1 - t0, x = (t - t0) / h, m0 = sl(i) * h, m1 = sl(i + 1) * h, x2 = x * x, x3 = x2 * x;
  return a * (2 * x3 - 3 * x2 + 1) + m0 * (x3 - 2 * x2 + x) + b * (-2 * x3 + 3 * x2) + m1 * (x3 - x2);
}
// strokes: [when it lands, how low, how high it comes back before the next, right hand x, left hand x, left hand share, crouch, lean]
const S = [], put = (t, lo, hi, xr, xl, ls, cr, le) => S.push({ t, lo, hi, xr, xl, ls, cr, le });
const bar = 2 / Q, c0 = T.dum2 + 1.8;
put(T.g, 0.3, 0.62, 0.62, -0.62, 1, 0.05, 0);
put(T.dum1, -0.42, 0, 0.72, -0.72, 1, 0.34, 0);
put(T.f, 0.35, 0.7, 0.6, -0.6, 1, 0.1, 0.05);
put(T.dum2, -0.55, 0, 0.8, -0.8, 1, 0.5, 0.18);
const b0 = T.run + 1.5 / Q;
[[0, -.28, .12], [1, -.26, .14], [2, -.26, .16], [3, -.24, .2]].forEach(([k, lo, hi]) => put(b0 + k * bar, lo, hi, 0.55 + (k % 2) * .16, -0.62, .55, 0.12, -0.04 + (k % 2) * .08));
const b1 = T.runB + 1.5 / Q;
[[0, -.2, .34], [1, -.2, .42], [2, -.2, .55], [3, -.16, .85]].forEach(([k, lo, hi]) => put(b1 + k * bar, lo, hi, 0.6 + (k % 2) * .2, -0.75, .8, 0.1, -0.12));
put(T.hit1, -0.42, 1.02, 0.8, -0.8, 1, 0.38, 0.34);
put(T.hit2, -0.46, 1.08, 0.85, -0.85, 1, 0.42, -0.36);
put(T.hit3, -0.4, 0, 0.8, -0.8, 1, 0.3, 0);
put(T.last, 0.25, 0.8, 0.62, -0.62, 1, 0.1, 0);
[0, 2, 4, 6, 8].forEach((k, i) => put(T.c[k], -0.5, i === 4 ? 1.25 : 1.0, 0.72 + (i % 2) * .25, -0.95 + (i % 2) * .25, 1, 0.42 + i * .03, (i % 2 ? -1 : 1) * (.3 + i * .05)));
put(T.pen, -0.5, 1.4, 0.8, -0.8, 1, 0.5, 0);
put(T.fin, -0.62, 0, 0.9, -0.9, 1, 0.75, 0);
export const STROKES = S;
// what the hands do where nobody beats time. Rows of [time, rx, ry, lx, ly]
const f = T.fin, o = T.title - 1.9;
const HOLDS = [
  { a: LIFT - 2, b: T.g - 0.14, rows: [[LIFT, .42, -1.45, -.42, -1.45], [LIFT + .75, .78, .35, -.42, -1.42], [LIFT + 1.02, .72, .86, -.6, -.55], [LIFT + 1.2, .7, .95, -.7, .75], [T.g - .14, .68, 1.08, -.68, 1.02]] },
  { a: T.dum1, b: T.f - .1, rows: [[T.dum1, .72, -.42, -.72, -.42], [T.dum1 + .3, 1.12, -.1, -1.12, -.1], [T.f - .42, 1.2, .38, -1.2, .38], [T.f - .1, .66, 1.1, -.66, 1.06]] },
  { a: T.dum2, b: T.run + .02, rows: [[T.dum2, .8, -.55, -.8, -.55], [T.dum2 + .3, 1.25, -.05, -1.25, -.05], [T.run - .42, 1.3, .62, -1.3, .62], [T.run - .14, .75, .2, -.75, .15], [T.run + .02, .6, .2, -.62, .05]] },
  { a: T.hit3, b: T.last - .13, rows: [[T.hit3, .8, -.4, -.8, -.4], [T.hit3 + .34, .98, 1.02, -.98, 1.0], [T.last - .5, .92, 1.22, -.92, 1.2], [T.last - .13, .7, 1.42, -.7, 1.38]] },
  { a: f, b: 99, rows: [[f, .9, -.62, -.9, -.62], [f + .34, .92, 1.2, -.92, 1.18], [f + .8, 1.0, 1.3, -1.0, 1.28], [f + 1.3, 1.1, .05, -1.1, .05], [f + 2.0, 1.0, 1.3, -1.0, 1.28], [T.bow, 1.05, 1.36, -1.05, 1.34], [T.bow + 1.3, 1.1, .5, -1.1, .5], [o + 1.45, 1.05, .1, -1.05, .1], [o + 1.95, .27, -.3, -1.36, -.42], [o + 3.3, .27, -.3, -1.4, -.5], [o + 4.1, 1.15, -.35, -1.15, -.3], [o + 6.5, 1.2, -.2, -1.2, -.15]] },
];
const BODY = { crouch: [[LIFT, .06], [T.g - .14, -.12]], };
/** The old, flat one: careful, a little stiff, and then it stops. */
export function oldHands(t) {
  const beat = 2 / OLD.q, at = OLD.from + 0.0, k = Math.floor((t - at) / beat), p = ((t - at) / beat) - k;
  const y = p < .5 ? -.12 + .5 * Math.sin(p * Math.PI) : .38 - .5 * ((p - .5) * 2) ** 2, x = .16 * Math.sin(p * Math.PI) * (k % 2 ? 1 : -1);
  const on = sm(4.45, 4.85, t), off = sm(OLD.stop + .05, OLD.dead + .15, t), jerk = 1 - .5 * sm(OLD.stop, OLD.dead, t);
  const rx = mix(1.25, .78 + x, on), ry = mix(.12, y * jerk, on), lx = -mix(1.25, .78 - x * .6, on), ly = mix(.12, y * .85 * jerk + .02, on);
  return { rx: mix(rx, .42, off), ry: mix(ry, -1.45, off), lx: mix(lx, -.42, off), ly: mix(ly, -1.45, off), crouch: .06 * off, lean: 0, nod: .1 * off, level: .35 };
}
export function hands(t) {
  if (t < LIFT) return oldHands(t);
  let i = -1; while (i + 1 < S.length && S[i + 1].t <= t) i++;
  const h = HOLDS.find((x) => t >= x.a && t < x.b); let rx, ry, lx, ly;
  const a = S[i], b = S[i + 1];
  if (h) { [rx, ry, lx, ly] = [1, 2, 3, 4].map((c) => curve(h.rows.map((r) => [r[0], r[c]]), t)); }
  else {
    // coming out of a held gesture the stroke falls from wherever the hands are
    const from = HOLDS.find((x) => x.b > (a?.t ?? -9) && x.b <= t && (!b || x.b < b.t)), n = b ?? a;
    if (from) { const r = from.rows[from.rows.length - 1], p = cl((t - from.b) / (n.t - from.b)); const e = p * p; rx = mix(r[1], n.xr, p); lx = mix(r[3], n.xl, p); ry = mix(r[2], n.lo, e); ly = mix(r[4], n.lo * n.ls, e); }
    else {
      const p = cl((t - a.t) / (n.t - a.t)), up = .54, top = n.hi, y = p < up ? mix(a.lo, top, Math.sin((p / up) * Math.PI / 2) ** .92) : mix(top, n.lo, ((p - up) / (1 - up)) ** 2.1), side = Math.sin(p * Math.PI);
      rx = mix(a.xr, n.xr, p) + side * .2 * (i % 2 ? 1 : -.7); lx = mix(a.xl, n.xl, p) - side * .16 * (i % 2 ? 1 : -.7); ry = y; ly = mix(a.lo * a.ls, n.lo * n.ls, p) + (y - mix(a.lo, n.lo, p)) * mix(a.ls, n.ls, p);
    }
  }
  // pointing: the left hand goes out to the violins and stays there
  const cue = sm(T.runB - .1, T.runB + .3, t) * (1 - sm(T.swell - .25, T.swell + .1, t));
  lx = mix(lx, -1.38, cue); ly = mix(ly, .42 + .1 * Math.sin((t - T.runB) * 5.6), cue);
  // body: every stroke bends the knees and lets them spring back
  let crouch = -.02, lean = 0, nod = 0;
  for (const s of S) { const d = t - s.t, w = d < 0 ? Math.exp(-(d * d) / .012) : Math.exp(-d / .24); crouch += s.cr * w; nod += .1 * s.cr * 2 * w; const l = Math.exp(-(d * d) / .07); lean += s.le * l; }
  const reach = (a0, a1, b0, b1) => sm(a0, a1, t) * (1 - sm(b0, b1, t));
  crouch -= .2 * reach(T.hit3 + .1, T.hit3 + .6, T.last - .1, T.last + .1) + .22 * reach(f + .15, f + .5, f + 1.1, f + 1.6) + .12 * reach(LIFT + .8, LIFT + 1.3, T.g - .1, T.g);
  nod -= .1 * reach(T.hit3 + .1, T.hit3 + .6, T.last - .1, T.last + .1) + .12 * reach(f + .15, f + .5, f + 1.1, f + 1.5);
  if (h && h.a !== LIFT - 2 && t < f + 1) { const e = Math.min(1, (t - h.a) * 3) * (1 - sm(h.b - .35, h.b, t)); rx += .018 * Math.sin(t * 41) * e; lx -= .018 * Math.sin(t * 43 + 1) * e; }
  return { rx, ry, lx, ly, crouch, lean, nod, level: levelAt(t) };
}
export const levelAt = (t) => curve([[LIFT, .3], [T.g, .8], [T.run - .2, .85], [T.run, .42], [T.runB, .45], [T.swell, .62], [T.hit1, .95], [T.last, 1], [f, 1], [f + 2, .6]], t);
export const bowAt = (t) => { const a = o + 1.75; return sm(a, a + .75, t) * (1 - sm(a + 1.35, a + 2.15, t)); };
/** The app's own frame, with elbows worked out from the hands. */
export function frame(t) {
  const m = hands(t); m.rx = .5 + (m.rx - .5) * 1.6; m.lx = -.5 + (m.lx + .5) * 1.6; m.ry *= 1.22; m.ly *= 1.22; const J = new Float32Array(45), set = (i, x, y) => { J[i * 3] = x; J[i * 3 + 1] = y; J[i * 3 + 2] = 1; };
  const elbow = (sx, hx, hy, s) => { const dx = hx - sx, dy = hy, d = Math.hypot(dx, dy) || 1e-3, L = .83, h = Math.sqrt(Math.max(0, L * L - (Math.min(d, 2 * L) / 2) ** 2)) * .72; let nx = dy / d * -1, ny = dx / d; const out = s * .75, down = -1; if (nx * out + ny * down < 0) { nx = -nx; ny = -ny; } return [sx + dx * .5 + nx * h, hy * .5 + ny * h]; };
  set(0, m.lean * .06, .62 - m.nod); set(3, -.5, 0); set(4, .5, 0);
  set(5, ...elbow(-.5, m.lx, m.ly, -1)); set(6, ...elbow(.5, m.rx, m.ry, 1));
  return { t, right: { x: m.rx, y: m.ry, seen: true }, left: { x: m.lx, y: m.ly, seen: true }, crouch: m.crouch, lean: m.lean, joints: J, level: m.level };
}
