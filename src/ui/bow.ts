const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
interface Fall { x: number; y: number; vx: number; vy: number; a: number; va: number; r: number; art: number; rose: boolean; floor: number; sway: number; down: boolean }

/** One rose seen from a little above, or a loose petal, drawn once and then only moved about. */
function art(rose: boolean, hue: number): HTMLCanvasElement {
  const c = el('canvas'), S = 150; c.width = c.height = S; const g = c.getContext('2d')!; g.translate(S / 2, S / 2);
  const petal = (r: number, l: number) => { const p = g.createRadialGradient(0, -r * 0.3, r * 0.1, 0, 0, r * 1.1); p.addColorStop(0, `hsl(${hue} 78% ${l + 12}%)`); p.addColorStop(1, `hsl(${hue} 82% ${l - 9}%)`); g.fillStyle = p; g.beginPath(); g.moveTo(0, r * 0.9); g.bezierCurveTo(-r * 1.1, r * 0.5, -r * 0.9, -r * 0.9, 0, -r * 0.72); g.bezierCurveTo(r * 0.9, -r * 0.9, r * 1.1, r * 0.5, 0, r * 0.9); g.fill(); };
  if (!rose) { g.scale(0.62, 1); petal(58, 42); return c; }
  // a stem with two leaves, then rings of petals, smaller and darker toward the heart of the flower
  g.strokeStyle = '#3f6b36'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 8); g.quadraticCurveTo(10, 46, -2, 72); g.stroke();
  g.fillStyle = '#4b7d3f'; for (const s of [-1, 1]) { g.save(); g.translate(4, 50); g.rotate(s * 1.05); g.beginPath(); g.ellipse(0, -15, 7, 16, 0, 0, 7); g.fill(); g.restore(); }
  g.translate(0, -18); g.shadowColor = 'rgba(40,0,6,.45)'; g.shadowBlur = 5;
  for (const [n, far, r, l] of [[6, 21, 22, 40], [5, 13, 18, 35], [4, 7, 14, 30], [3, 3, 9, 25]] as const) for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * Math.PI * 2 + n); g.translate(0, -far); petal(r, l); g.restore(); }
  return c;
}

/** The end of the evening seen from the hall: whoever conducted, as large as the screen, under falling roses. The camera picture is only shown, never kept. */
export class Bow {
  readonly box = el('section', 'bow'); private video = el('video'); private c = el('canvas'); private g = this.c.getContext('2d')!; private over = el('p', 'over'); private who = el('h2'); private as = el('p', 'as'); private hint = el('p', 'hint');
  private falls: Fall[] = []; private arts: HTMLCanvasElement[] = []; private next = 0; private more = 0; private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(skip: () => void) {
    this.video.muted = true; this.video.playsInline = true; this.video.setAttribute('aria-hidden', 'true'); this.c.setAttribute('aria-hidden', 'true'); this.hint.setAttribute('role', 'status');
    const go = el('button', 'pill', 'Go on'); go.type = 'button'; go.onclick = skip;
    this.box.append(this.video, this.c, el('div', 'shade'), Object.assign(el('div', 'name'), {}), go); this.box.querySelector('.name')!.append(this.over, this.who, this.as, this.hint);
  }
  open(o: { stream: MediaStream | null; name: string; as: string; hint: string }): void {
    this.box.classList.toggle('seen', !!o.stream); this.video.srcObject = o.stream; if (o.stream) void this.video.play().catch(() => undefined);
    this.over.textContent = 'Ladies and gentlemen'; this.who.textContent = o.name || 'Our conductor'; this.who.dir = 'auto'; this.as.textContent = o.as; this.hint.textContent = o.hint;
    if (!this.arts.length) this.arts = [art(true, 352), art(true, 345), art(true, 4), art(false, 350), art(false, 340)];
    this.falls = []; this.next = this.more = 0;
  }
  close(): void { this.video.srcObject = null; this.falls = []; }
  /** What the arms ask for: more cheering brings more roses. */
  cheer(k: number): void { this.more = k; }
  say(text: string): void { if (this.hint.textContent !== text) this.hint.textContent = text; }
  /** They bowed: the hall throws everything it still has. */
  thank(text: string): void { this.hint.textContent = text; if (!this.calm) for (let i = 0; i < 16; i++) this.drop(i < 11, -Math.random() * 0.5); }

  private drop(rose: boolean, y = -0.12): void {
    const r = (rose ? 0.055 : 0.03) * (0.7 + Math.random() * 0.9);
    this.falls.push({ x: Math.random() * 1.1 - 0.05, y, vx: (Math.random() - 0.5) * 0.09, vy: rose ? 0.25 + Math.random() * 0.2 : 0.1, a: Math.random() * 7, va: (Math.random() - 0.5) * (rose ? 3 : 2), r, art: rose ? Math.floor(Math.random() * 3) : 3 + Math.floor(Math.random() * 2), rose, floor: 0.9 + Math.random() * 0.1, sway: Math.random() * 7, down: false });
  }
  step(dt: number): void {
    const { c, g } = this, k = Math.min(1.5, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w) return;
    if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    this.next -= dt; if (this.next < 0 && this.falls.length < (this.calm ? 10 : 90 + 60 * this.more)) { this.next = this.calm ? 0.9 : 0.13 / (1 + 2 * this.more); this.drop(Math.random() < 0.55); }
    const S = Math.max(w, h) * k;
    for (const f of this.falls) {
      if (!f.down) { f.vy = f.rose ? f.vy + 0.42 * dt : Math.min(0.16, f.vy + 0.1 * dt); f.sway += dt * 1.7; f.x += (f.vx + (f.rose ? 0 : Math.sin(f.sway) * 0.05)) * dt; f.y += f.vy * dt; f.a += f.va * dt; if (f.y > f.floor) { f.y = f.floor; f.down = true; } }
      const a = this.arts[f.art], r = f.r * S; g.setTransform(Math.cos(f.a) * r / 75, Math.sin(f.a) * r / 75, (-Math.sin(f.a) * r) / 75, (Math.cos(f.a) * r) / 75, f.x * w * k, f.y * h * k); g.drawImage(a, -75, -75);
    }
  }
}
