import type { Score } from '../types';
import { asset, marking, writtenRate } from '../score';
import { drawLeaf, loadNotes, paginate, placeAt } from './engrave';
import type { Leaf, Look, Placed } from './engrave';
import { write } from './notation';
import type { Sheet } from './notation';

const PAPER: Look = { ink: '#1c120b', soft: '#8a6d54', serif: "'Instrument Serif', Georgia, serif" };

/** The conductor's score: every player on one page, following the music and turning by itself. */
export class PageView {
  private sheet: Sheet | null = null; private leaves: Leaf[] = []; private at = -1; private placed: Placed[] = [];
  private front = document.createElement('canvas'); private light = document.createElement('div'); private line = document.createElement('div'); private foot = document.createElement('div'); private count = document.createElement('div');
  private ready: { i: number; canvas: HTMLCanvasElement; placed: Placed[] } | null = null;
  private stand: { leaves: Leaf[]; at: number; bar: number } = { leaves: [], at: -1, bar: -1 };
  private score: Score | null = null; private size = '';

  static async open(root: HTMLElement): Promise<PageView> { await loadNotes(asset('notes/semiconductor-notes.woff')); return new PageView(root); }
  private constructor(private root: HTMLElement) {
    this.light.className = 'bar-light'; this.line.className = 'now-line'; this.foot.className = 'foot'; this.count.className = 'foot left';
    root.replaceChildren(this.front, this.light, this.line, this.foot, this.count); root.setAttribute('aria-hidden', 'true');
    addEventListener('resize', () => { this.size = ''; });
  }

  /** Writes the score out, in the key it is played in. */
  set(score: Score, shift: number): void {
    const guessed = !/OpenScore/.test(score.credit) && !score.printed;
    this.score = score; this.sheet = write(score, shift, guessed); this.size = ''; this.at = -1; this.ready = null; this.stand = { leaves: [], at: -1, bar: -1 };
    this.foot.textContent = guessed ? 'Score in C, worked out from MIDI, so details are a close guess' : 'Score in C, all parts as they sound';
  }

  private look(): Look {
    const s = this.score!;
    return { ...PAPER, tempo: (b) => {
      const t = s.bars[b]?.t ?? 0, now = writtenRate(s, t), was = b ? writtenRate(s, s.bars[b - 1].t) : 0; if (b && Math.abs(now / was - 1) < 0.04) return null;
      const bpm = Math.round((now * 60) / s.pulse); return b === 0 ? `${marking(s)}, ${bpm} beats a minute` : now > was ? 'Faster' : 'Slower';
    } };
  }

  private paint(leaves: Leaf[], i: number, w: number, h: number, scale: number): { canvas: HTMLCanvasElement; placed: Placed[] } {
    const canvas = document.createElement('canvas'); canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
    const g = canvas.getContext('2d')!; g.scale(scale, scale); return { canvas, placed: drawLeaf(g, this.sheet!, leaves[i], w, h, this.look()) };
  }

  /** Follows the music. Cheap enough for every frame: the page is drawn once and only a light moves. */
  follow(pos: number, rate: number): void {
    if (!this.sheet) return;
    const w = this.root.clientWidth, h = this.root.clientHeight - 14; if (w < 50 || h < 50) return;
    const scale = Math.min(2, (this.root.ownerDocument.defaultView ?? window).devicePixelRatio || 1);
    if (this.size !== `${w}/${h}`) { this.size = `${w}/${h}`; this.leaves = paginate(this.sheet, w - 16, h, w < 600 ? 5 : 4); this.at = -1; this.ready = null; }
    const spot = (t: number) => { const i = this.leaves.findIndex((l) => { const last = this.sheet!.bars[l.to - 1]; return t * 24 < last.t + last.len - 1e-3; }); return i < 0 ? this.leaves.length - 1 : i; };
    // the page turns a moment before the last note on it is over, as it does on a real stand
    const want = Math.max(spot(pos), spot(pos + Math.max(0, rate) * 0.28));
    if (want !== this.at) {
      const next = this.ready?.i === want ? this.ready : { i: want, ...this.paint(this.leaves, want, w - 16, h, scale) }, old = this.front;
      next.canvas.style.width = `${w - 16}px`; next.canvas.style.height = `${h}px`; next.canvas.style.left = '8px';
      if (this.at >= 0) { old.className = 'old'; setTimeout(() => old.remove(), 330); } else old.remove();
      this.root.prepend((this.front = next.canvas)); this.placed = next.placed; this.at = want; this.ready = null; this.count.textContent = `${want + 1} of ${this.leaves.length}`;
    } else if (!this.ready && want + 1 < this.leaves.length) this.ready = { i: want + 1, ...this.paint(this.leaves, want + 1, w - 16, h, scale) };
    const p = placeAt(this.sheet, this.placed, pos); this.light.style.opacity = this.line.style.opacity = p ? '' : '0'; if (!p) return;
    const b = p.bar; Object.assign(this.light.style, { transform: `translate(${b.x + 8}px, ${b.y}px)`, width: `${b.w}px`, height: `${b.h}px` }); Object.assign(this.line.style, { transform: `translate(${p.x + 8 + 3}px, ${b.y}px)`, height: `${b.h}px` });
  }

  /** The same music on the little stand in the hall: two pages, redrawn when the bar changes. @returns whether it changed, and whether a page turned */
  onStand(c: HTMLCanvasElement, pos: number): { drawn: boolean; turned: boolean } {
    if (!this.sheet) return { drawn: false, turned: false };
    const W = c.width / 2, H = c.height, pad = W * 0.05, s = this.stand; if (!s.leaves.length) s.leaves = paginate(this.sheet, W - pad * 2, H - pad * 2, 2.6);
    const t = pos * 24, bar = Math.max(0, this.sheet.bars.findIndex((b) => t < b.t + b.len - 1e-3)), i = Math.max(0, s.leaves.findIndex((l) => bar < l.to)), left = i - (i % 2);
    if (bar === s.bar && left === s.at) return { drawn: false, turned: false };
    const turned = s.at >= 0 && left !== s.at, g = c.getContext('2d')!; s.at = left; s.bar = bar;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#f3e4c6'; g.fillRect(0, 0, c.width, c.height);
    for (const k of [0, 1]) { const l = s.leaves[left + k]; if (!l) continue; g.setTransform(1, 0, 0, 1, k * W + pad, pad); const placed = drawLeaf(g, this.sheet, l, W - pad * 2, H - pad * 2, this.look()), p = placed.find((x) => x.bar === bar); if (p) { g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ffcf87'; g.fillRect(p.x, p.y, p.w, p.h); g.globalCompositeOperation = 'source-over'; } }
    g.setTransform(1, 0, 0, 1, 0, 0); const fold = g.createLinearGradient(W - 40, 0, W + 40, 0); fold.addColorStop(0, 'rgba(60,30,10,0)'); fold.addColorStop(0.5, 'rgba(60,30,10,.35)'); fold.addColorStop(1, 'rgba(60,30,10,0)'); g.fillStyle = fold; g.fillRect(W - 40, 0, 80, H);
    return { drawn: true, turned };
  }
}
