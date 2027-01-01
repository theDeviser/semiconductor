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
  private grip = el('button', 'grip'); private guideBack: HTMLButtonElement; readonly tools: [HTMLElement, string][] = [];
  /** Where your picture is, as a share of the free room from the left and from the top, its width as a share of the window, and whether the figure shows. The figure finds its own place beside it. */
  private at = { x: 0, y: 0, w: 0, guide: true };
  private g = this.over.getContext('2d')!; private f = this.figure.getContext('2d')!; private lost = [0, 0]; private none = 0; private said = '';
  constructor(private camera: Camera, public open: boolean, private change: (open: boolean) => void, was = '', private moved: (at: string) => void = () => {}) {
    const old = was.split(',').map(Number); if (old.length === 4 && old.every((n) => n >= 0 && n <= 1)) this.at = { x: old[0], y: old[1], w: old[2], guide: old[3] === 1 };
    camera.video.setAttribute('aria-hidden', 'true');
    const small = (text: string, label: string, help: string, go: () => void) => { const b = el('button', 'x', text); b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = go; this.tools.push([b, help]); return b; };
    const move = small('Move', 'Move the camera window to the next corner', 'Goes to the next corner. You can also drag the window anywhere.', () => this.corner()); move.classList.add('mv');
    this.guideBack = small('Guide', 'Show the guide again', 'Brings back the figure that shows the move.', () => this.guideTo(true));
    const hide = small('Hide', 'Hide your camera picture', 'Hides the whole window. Show camera, at the top, brings it back.', () => this.set(false)), noGuide = small('Hide', 'Hide the guide', 'Hides the guide and leaves you with your own picture.', () => this.guideTo(false));
    this.grip.type = 'button'; this.grip.setAttribute('aria-label', 'Size of the camera window. Drag, or use the arrow keys.');
    const bar = el('div', 'bar-x'), bar2 = el('div', 'bar-x'); bar.append(move, this.guideBack, hide); bar2.append(noGuide);
    this.see.append(camera.video, this.over, this.word, bar, this.grip); this.show.append(this.figure, this.tip, bar2); this.box.append(this.show, this.see);
    this.handle(); addEventListener('resize', () => this.lay()); new ResizeObserver(() => this.lay()).observe(this.box);
    this.word.setAttribute('role', 'status');
    this.toggle = el('button', 'tool text', 'Show camera'); this.toggle.type = 'button'; this.toggle.onclick = () => this.set(true);
  }
  set(open: boolean): void { this.open = open; this.change(open); }
  get guide(): boolean { return this.at.guide; }
  private guideTo(on: boolean): void { this.at.guide = on; this.keep(); this.box.classList.toggle('alone', !on); this.lay(); }
  private keep(): void { const { x, y, w, guide } = this.at; this.moved([x, y, w].map((n) => n.toFixed(3)).join() + (guide ? ',1' : ',0')); }
  /** Top left, top right, bottom right, bottom left. */
  private corner(): void { const a = this.at, right = a.x > 0.5, low = a.y > 0.5; [a.x, a.y] = !right && !low ? [1, 0] : right && !low ? [1, 1] : right ? [0, 1] : [0, 0]; this.keep(); this.lay(); }
  /** The side and height it counts as. They wait while it's being sized, so that the corner in your hand stays the same one. */
  private right = false; private low = false; private sizing = false;
  /** The widest your picture may be. */
  private most(): number { return Math.min(innerWidth * (this.at.guide ? 0.58 : 0.9), (innerHeight - 60) * 1.25); }
  /** The margin, and the free room around your picture. */
  private room(): { m: number; w: number; h: number } { const m = innerWidth < 860 ? 14 : 22; return { m, w: Math.max(1, innerWidth - this.see.offsetWidth - 2 * m), h: Math.max(1, innerHeight - this.see.offsetHeight - 2 * m) }; }
  /** Buttons that it never lies on, if they're on screen. */
  clear: () => DOMRect | null = () => null;
  lay(): void {
    const { x, y, w, guide } = this.at, b = this.box, c = document.body.classList;
    if (w) b.style.setProperty('--w', `${Math.max(130, Math.min(w * innerWidth, this.most()))}px`); else b.style.removeProperty('--w');
    if (!this.sizing) { this.right = x > 0.5; this.low = y > 0.5; }
    const { right, low } = this, r = this.room(), beside = b.offsetWidth - this.see.offsetWidth; // the figure and the gap
    const left = Math.max(r.m, Math.min(innerWidth - r.m - b.offsetWidth, r.m + x * r.w - (right ? beside : 0)));
    let top = r.m + y * r.h; const t = this.clear(), tall = b.offsetHeight;
    if (t && left < t.right + 8 && left + b.offsetWidth > t.left - 8 && top < t.bottom + 8 && top + tall > t.top - 8) top = t.top < innerHeight / 2 ? Math.min(t.bottom + 10, innerHeight - r.m - tall) : Math.max(r.m, t.top - 10 - tall);
    b.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`; b.classList.toggle('right', right); b.classList.toggle('low', low); b.classList.toggle('small', this.see.offsetWidth < 210);
    c.toggle('eyeright', right); c.toggle('eyelow', low); this.guideBack.hidden = guide;
  }
  /** Sizes your picture. The corner opposite the grip stays where it is, and nothing grows out of the window. */
  private resize(w: number, from: { left: number; top: number; right: number; bottom: number }): void {
    const { m } = this.room(), { right, low } = this, k = this.at.guide ? 1.56 : 1, gap = this.at.guide ? 8 : 0;
    const wide = ((right ? from.right : innerWidth - from.left) - m - gap) / k, high = ((low ? from.bottom : innerHeight - from.top) - m) / 0.75;
    w = Math.max(130, Math.min(w, wide, high, this.most())); this.at.w = Math.min(1, w / innerWidth);
    const to = (at: number, free: number) => Math.max(0, Math.min(1, (at - m) / Math.max(1, free - 2 * m)));
    this.at.x = to(right ? from.right - w : from.left, innerWidth - w); this.at.y = to(low ? from.bottom - w * 0.75 : from.top, innerHeight - w * 0.75);
    this.lay();
  }
  private handle(): void {
    const b = this.box, hold = (e: PointerEvent, go: (dx: number, dy: number) => void) => {
      e.preventDefault(); e.stopPropagation(); const t = e.target as HTMLElement, x = e.clientX, y = e.clientY; t.setPointerCapture(e.pointerId); b.classList.add('held');
      const on = (m: PointerEvent) => { m.stopPropagation(); go(m.clientX - x, m.clientY - y); }, off = () => { t.removeEventListener('pointermove', on); b.classList.remove('held'); this.sizing = false; this.keep(); this.lay(); };
      t.addEventListener('pointermove', on); t.addEventListener('pointerup', off, { once: true }); t.addEventListener('pointercancel', off, { once: true });
    };
    const to = (n: number) => Math.max(0, Math.min(1, n));
    b.addEventListener('pointerdown', (e) => { if ((e.target as Element).closest('button') || e.button) return; const r = this.room(), was = this.see.getBoundingClientRect(), x = (was.left - r.m) / r.w, y = (was.top - r.m) / r.h; hold(e, (dx, dy) => { this.at.x = to(x + dx / r.w); this.at.y = to(y + dy / r.h); this.lay(); }); });
    // whichever way you pull further decides
    this.grip.addEventListener('pointerdown', (e) => { const from = this.see.getBoundingClientRect(), a = this.right ? -1 : 1, d = this.low ? -1 : 1; this.sizing = true; hold(e, (dx, dy) => { const h = dx * a, v = (dy * d) / 0.75; this.resize(from.width + (Math.abs(h) > Math.abs(v) ? h : v), from); }); });
    this.grip.addEventListener('keydown', (e) => { const d = { ArrowUp: 24, ArrowRight: 24, ArrowDown: -24, ArrowLeft: -24 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const from = this.see.getBoundingClientRect(); this.resize(from.width + d, from); this.keep(); this.lay(); });
  }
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
    this.draw(dt); const show = !!want && this.at.guide; if (this.box.classList.contains('alone') === show) { this.box.classList.toggle('alone', !show); this.lay(); } if (show) this.teach(want.frame, want.text);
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
