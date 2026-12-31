import type { Camera } from '../conduct/camera';
import type { Frame } from '../types';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
type P = [number, number];
const BRASS = '#ffc26e', CREAM = '#fff3dc', LOST = '#ff8f6b';
/** The angle at the elbow, in degrees. 180 is a straight arm. */
export const bend = (a: P, b: P, c: P): number => { const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], n = Math.hypot(...(u as P)) * Math.hypot(...(v as P)) || 1; return (Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / n))) * 180) / Math.PI; };
/** Where the elbow goes when the hand is at `h`: outward and a little down. Lengths in shoulder widths. */
export function elbow(s: P, h: P, side: number, up = 0.58, low = 0.54): P {
  let dx = h[0] - s[0], dy = h[1] - s[1]; const d = Math.min(Math.hypot(dx, dy) || 0.01, (up + low) * 0.985), k = d / (Math.hypot(dx, dy) || 0.01); dx *= k; dy *= k;
  const a = (up * up - low * low + d * d) / (2 * d), t = Math.sqrt(Math.max(0, up * up - a * a)), m: P = [s[0] + (dx * a) / d, s[1] + (dy * a) / d];
  const one: P = [m[0] - (dy * t) / d, m[1] + (dx * t) / d], two: P = [m[0] + (dy * t) / d, m[1] - (dx * t) / d];
  return one[0] * side - one[1] * 0.6 > two[0] * side - two[1] * 0.6 ? one : two;
}

/** What the camera sees, with your arms as the app follows them, and next to it a figure that shows the move. Nothing here is kept or filmed. */
export class Eye {
  readonly box = el('div', 'eye'); readonly toggle: HTMLButtonElement;
  private see = el('div', 'see'); private over = el('canvas'); private word = el('p', 'word'); private show = el('div', 'show'); private figure = el('canvas'); private tip = el('p', 'word');
  private g = this.over.getContext('2d')!; private f = this.figure.getContext('2d')!; private lost = [0, 0]; private none = 0; private said = '';
  constructor(private camera: Camera, public open: boolean, private change: (open: boolean) => void) {
    camera.video.setAttribute('aria-hidden', 'true');
    const hide = el('button', 'x', 'Hide'); hide.type = 'button'; hide.setAttribute('aria-label', 'Hide your camera picture'); hide.onclick = () => this.set(false);
    this.see.append(camera.video, this.over, this.word, hide); this.show.append(this.figure, this.tip); this.box.append(this.show, this.see);
    this.word.setAttribute('role', 'status');
    this.toggle = el('button', 'tool text', 'Show camera'); this.toggle.type = 'button'; this.toggle.onclick = () => this.set(true);
  }
  set(open: boolean): void { this.open = open; this.change(open); }
  /** Shown only while the camera is running. */
  place(on: boolean): void { this.box.classList.toggle('on', on && this.open); document.body.classList.toggle('eyed', on && this.open); this.toggle.hidden = !on || this.open; }

  private size(c: HTMLCanvasElement, g: CanvasRenderingContext2D): [number, number] {
    const w = c.clientWidth, h = c.clientHeight, r = Math.min(2, devicePixelRatio || 1);
    if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round'; return [w, h];
  }
  private angle(g: CanvasRenderingContext2D, a: P, b: P, c: P, r: number, color: string): void {
    const t0 = Math.atan2(a[1] - b[1], a[0] - b[0]), t1 = Math.atan2(c[1] - b[1], c[0] - b[0]); let d = t1 - t0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    g.beginPath(); g.arc(b[0], b[1], r, t0, t0 + d, d < 0); g.lineWidth = 2; g.strokeStyle = color; g.stroke();
    const m = t0 + d / 2 + Math.PI, x = b[0] + Math.cos(m) * (r + 12), y = b[1] + Math.sin(m) * (r + 12);
    g.font = "600 13px 'Instrument Sans Variable', system-ui, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(10,5,3,.85)'; const s = `${Math.round(bend(a, b, c) / 5) * 5}°`; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y);
  }
  private arm(g: CanvasRenderingContext2D, pts: P[], wide: number, color: string): void {
    for (const [w, c, a] of [[wide * 2.6, color, 0.22], [wide, color, 1], [wide * 0.35, CREAM, 1]] as const) { g.globalAlpha = a; g.lineWidth = w; g.strokeStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
    g.globalAlpha = 1;
  }

  /** @param want the move to show, and a few words about it */
  update(dt: number, want: { frame: Frame; text: string } | null): void {
    if (!this.box.classList.contains('on')) return;
    this.draw(dt); this.box.classList.toggle('alone', !want); if (want) this.teach(want.frame, want.text);
  }

  private draw(dt: number): void {
    const v = this.camera.video, m = this.camera.marks, g = this.g; if (v.videoWidth) this.see.style.aspectRatio = `${v.videoWidth} / ${v.videoHeight}`;
    const [w, h] = this.size(this.over, g), at = (i: number): P => [m![i * 3] * w, m![i * 3 + 1] * h], ok = (i: number) => m![i * 3 + 2] > 0.4 && m![i * 3 + 1] < 1.04 && m![i * 3] > -0.04 && m![i * 3] < 1.04;
    this.none = m ? 0 : this.none + dt;
    if (m) {
      const wide = Math.max(3, w * 0.014);
      if (ok(3) && ok(4)) this.arm(g, [at(3), at(4)], wide * 0.8, BRASS);
      for (const s of [0, 1]) {
        // joints: shoulder 3,4  elbow 5,6  wrist 7,8  finger 9,10
        const S = 3 + s, E = 5 + s, W = 7 + s, F = 9 + s, seen = ok(W); this.lost[s] = seen ? 0 : this.lost[s] + dt;
        const pts = [S, E, W].filter(ok).map(at); if (pts.length > 1) this.arm(g, pts, wide, seen ? BRASS : LOST);
        if (seen) { const a = at(W), b = at(F), x = a[0] * 0.5 + b[0] * 0.5, y = a[1] * 0.5 + b[1] * 0.5; g.beginPath(); g.arc(x, y, wide * 2.4, 0, 7); g.fillStyle = 'rgba(255,194,110,.28)'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = CREAM; g.stroke(); }
        if (h > 170 && ok(S) && ok(E) && seen) this.angle(g, at(S), at(E), at(W), wide * 4, CREAM);
      }
    }
    const [l, r] = this.lost.map((x) => x > 0.6), text = this.none > 0.8 ? 'I can’t see you' : l && r ? 'Bring both hands into the picture' : l ? 'Left hand is out of view' : r ? 'Right hand is out of view' : 'I see both hands';
    if (text !== this.said) { this.said = text; this.word.textContent = text; this.see.classList.toggle('lost', text !== 'I see both hands'); }
  }

  /** A figure as in a mirror, so that its left is your left. */
  private teach(p: Frame, text: string): void {
    const g = this.f, [w, h] = this.size(this.figure, g), k = Math.min(w / 4.2, h / 4.1), X = w / 2 + p.lean * k, Y = h * 0.42, at = (q: P): P => [X + q[0] * k, Y - q[1] * k];
    g.strokeStyle = 'rgba(255,226,180,.55)'; g.lineWidth = k * 0.13; g.beginPath(); g.moveTo(...at([-0.5, 0])); g.lineTo(...at([0.5, 0])); g.lineTo(...at([0.3, -1.25])); g.lineTo(...at([-0.3, -1.25])); g.closePath(); g.stroke(); g.beginPath(); g.arc(...at([0, 0.62]), k * 0.3, 0, 7); g.stroke();
    // the path of a stroke, with a mark where the beat lands
    for (const s of [-1, 1]) { const x = (s < 0 ? p.left.x : p.right.x), a = at([x, 0.45]), b = at([x, -0.45]); g.setLineDash([3, 6]); g.lineWidth = 2; g.strokeStyle = 'rgba(255,226,180,.35)'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(b[0] - k * 0.2, b[1]); g.lineTo(b[0] + k * 0.2, b[1]); g.strokeStyle = BRASS; g.stroke(); }
    for (const s of [-1, 1]) { const H = s < 0 ? p.left : p.right, S: P = [s * 0.5, 0], hand: P = [H.x, H.y], E = elbow(S, hand, s); this.arm(g, [at(S), at(E), at(hand)], k * 0.1, BRASS); g.beginPath(); g.arc(...at(hand), k * 0.14, 0, 7); g.fillStyle = CREAM; g.fill(); if (h > 170) this.angle(g, at(S), at(E), at(hand), k * 0.27, CREAM); }
    if (this.tip.textContent !== text) this.tip.textContent = text;
  }
}
