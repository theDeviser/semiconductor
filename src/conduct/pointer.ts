import type { Frame } from '../types';

/** Conducting with a mouse, a trackpad, one finger or two. */
export class PointerBaton {
  onFrame: (f: Frame) => void = () => {};
  onTap: (t: number) => void = () => {};
  private touches = new Map<number, { x: number; y: number }>();
  private mouse: { x: number; y: number } | null = null;
  private off: (() => void)[] = [];
  private timer = 0;

  constructor(private el: HTMLElement, private clock: () => number) {}

  open(): void {
    const at = (e: PointerEvent) => {
      const r = this.el.getBoundingClientRect(), s = Math.min(r.height, r.width * 1.1) * 0.36;
      return { x: (e.clientX - r.left - r.width / 2) / s, y: (r.top + r.height * 0.52 - e.clientY) / s };
    };
    const on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void) => {
      this.el.addEventListener(k, f, { passive: false });
      this.off.push(() => this.el.removeEventListener(k, f));
    };
    on('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.mouse = at(e);
      else if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, at(e));
    });
    on('pointerdown', (e) => { if (e.pointerType !== 'mouse') { this.touches.set(e.pointerId, at(e)); e.preventDefault(); } });
    const up = (e: PointerEvent) => { this.touches.delete(e.pointerId); };
    on('pointerup', up);
    on('pointercancel', up);
    on('pointerleave', (e) => { if (e.pointerType === 'mouse') this.mouse = null; });
    // a steady clock, so that a hand that stops is seen to stop
    this.timer = window.setInterval(() => this.tick(), 16);
  }

  close(): void { this.off.forEach((f) => f()); this.off = []; clearInterval(this.timer); this.touches.clear(); this.mouse = null; }

  private tick(): void {
    const t = this.clock(), none = { x: 0, y: 0, seen: false };
    const pts = [...this.touches.values()].sort((a, b) => a.x - b.x);
    if (this.mouse && !pts.length) pts.push(this.mouse);
    if (!pts.length) return this.onFrame({ t, left: none, right: none, crouch: 0, lean: 0 });
    if (pts.length > 1) return this.onFrame({ t, left: { ...pts[0], seen: true }, right: { ...pts[pts.length - 1], seen: true }, crouch: 0, lean: 0 });
    // one pointer moves both arms, like a mirror
    const p = pts[0];
    this.onFrame({ t, right: { x: p.x + 0.55, y: p.y, seen: true }, left: { x: p.x - 0.55, y: p.y * 0.8 - 0.05, seen: true }, crouch: 0, lean: 0 });
  }
}

/** Conducting with keys: tap the beat, and use the arrows for the rest. */
export class Keys {
  level = 0.5;
  aim = 0;
  onBeat: (t: number) => void = () => {};
  onChange: () => void = () => {};
  private down = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'Space') { if (!e.repeat) this.onBeat(this.clock()); }
    else if (e.code === 'ArrowUp') this.level = Math.min(1, this.level + 0.08);
    else if (e.code === 'ArrowDown') this.level = Math.max(0, this.level - 0.08);
    else if (e.code === 'ArrowLeft') this.aim = Math.max(-1, this.aim - 0.5);
    else if (e.code === 'ArrowRight') this.aim = Math.min(1, this.aim + 0.5);
    else return;
    e.preventDefault();
    this.onChange();
  };
  constructor(private clock: () => number) {}
  open(): void { addEventListener('keydown', this.down); }
  close(): void { removeEventListener('keydown', this.down); }
}
