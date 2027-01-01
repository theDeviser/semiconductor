import { wordmark } from './brand';
import type { Cut, Layout, Style } from './edit';
import type { Moment, Take } from './take';

export type Shape = 'tall' | 'wide';
/** What somebody asked for: its style, its shape, the whole piece or the best of it, and whether their own picture is in it. */
export interface Want { style: Style; shape: Shape; whole: boolean; me: boolean }
export const FRAME: Record<Shape, [number, number]> = { tall: [720, 1280], wide: [1280, 720] };
/** Seconds of music in a short one, then seconds of bow and roses. */
export const MUSIC = 13, BOW = 6.2;

// what phones and chat apps can all play comes first
const KINDS = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4D0028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
const kind = (): string | undefined => (typeof MediaRecorder === 'undefined' ? undefined : KINDS.find((k) => MediaRecorder.isTypeSupported(k)));
export const canFilm = (): boolean => !!kind() && 'captureStream' in HTMLCanvasElement.prototype;

/** Finds the stretch worth keeping: big, alive, varied, and without long waits. Returns the moment it starts at. */
export function highlight(take: Take, secs = MUSIC): number {
  const m = take.moments, end = m[m.length - 1].t;
  if (end - m[0].t <= secs + 1) return Math.max(m[0].t, (take.beats[0]?.t ?? m[0].t) - 0.2);
  // one sample every tenth of a second is plenty
  const s: Moment[] = []; for (const x of m) if (!s.length || x.t - s[s.length - 1].t >= 0.1) s.push(x);
  const worth = s.map((x, i) => {
    const p = s[Math.max(0, i - 1)], a = x.frame, b = p.frame, on = x.state === 'playing' && x.waitingAt === null;
    const moved = a && b ? Math.min(1, Math.hypot(a.right.x - b.right.x, a.right.y - b.right.y) * 3 + Math.hypot(a.left.x - b.left.x, a.left.y - b.left.y) * 1.5) : 0.3;
    return (on ? 0 : -1.5) + x.level * 1.2 + moved * 0.7 + Math.min(0.5, Math.abs(x.level - p.level) * 6) + x.pull * 0.2;
  });
  let sum = 0, best = -1e9, at = m[0].t;
  for (let i = 0, j = 0; i < s.length; i++) {
    while (j < s.length && s[j].t < s[i].t + secs) sum += worth[j++];
    if (j >= s.length && s[s.length - 1].t < s[i].t + secs) break;
    if (sum > best) { best = sum; at = s[i].t; }
    sum -= worth[i];
  }
  // begin just before a beat, so that the first thing you see is a stroke landing
  const beat = take.beats.find((b) => b.t >= at);
  return beat && beat.t - at < 2 ? beat.t - 0.12 : at;
}

/** Whether the finished file really holds moving pictures, and not only the sound. */
export function hasPicture(file: File): Promise<boolean> {
  return new Promise((done) => {
    const v = document.createElement('video'), url = URL.createObjectURL(file);
    const end = (ok: boolean) => { clearTimeout(late); v.removeAttribute('src'); URL.revokeObjectURL(url); done(ok); };
    const late = setTimeout(() => end(true), 4000); // a slow browser is no reason to throw a clip away
    v.muted = true; v.preload = 'auto';
    v.onloadeddata = () => end(v.videoWidth > 0); v.onerror = () => end(false);
    v.src = url;
  });
}

/** The size the stage is drawn at. Where a tall film shows both, the orchestra has the upper half. */
export const stageSize = (shape: Shape, layout: Layout): [number, number] => (layout === 'both' && shape === 'tall' ? [720, 640] : FRAME[shape]);
type Box = [number, number, number, number];
function cover(g: CanvasRenderingContext2D, s: CanvasImageSource, sw: number, sh: number, [x, y, w, h]: Box, mirror = false, zoom = 1, high = 0.5): void {
  if (!sw || !sh) return;
  const k = Math.max(w / sw, h / sh) * zoom, cw = w / k, ch = h / k;
  g.save(); if (mirror) { g.translate(2 * x + w, 0); g.scale(-1, 1); }
  g.drawImage(s, (sw - cw) / 2, (sh - ch) * high, cw, ch, x, y, w, h); g.restore();
}
/** The orchestra, you, or both: you below it in a tall film, in the corner of a wide one. Mirrored, so that you and the figure move alike. */
export function compose(g: CanvasRenderingContext2D, stage: HTMLCanvasElement, me: HTMLVideoElement | null, shape: Shape, layout: Layout, zoom = 1, shade: () => void = () => {}): void {
  const [w, h] = FRAME[shape]; if (layout === 'stage') me = null; const half = !!me && shape === 'tall';
  if (me && layout === 'me') { cover(g, me, me.videoWidth, me.videoHeight, [0, 0, w, h], true, zoom, 0.18); warm(g, w, h); return shade(); }
  cover(g, stage, stage.width, stage.height, [0, 0, w, half ? h / 2 : h]);
  if (!me) return shade();
  if (half) { cover(g, me, me.videoWidth, me.videoHeight, [0, h / 2, w, h / 2], true); g.fillStyle = '#ffc26e'; g.fillRect(0, h / 2 - 1, w, 2); return shade(); }
  shade(); // it darkens the hall for the words, never your face
  const b: Box = [w - 428, h - 328, 400, 300];
  g.save(); g.beginPath(); g.roundRect(...b, 18); g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 30; g.fillStyle = '#0a0503'; g.fill(); g.restore();
  g.save(); g.clip(); cover(g, me, me.videoWidth, me.videoHeight, b, true); g.restore(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,194,110,.8)'; g.stroke(); g.restore();
}

/** Lights your own picture like the hall, so that the two belong to one film. */
function warm(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f2c795'; g.fillRect(0, 0, w, h); g.restore();
  const v = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.56); v.addColorStop(0, 'rgba(10,4,2,0)'); v.addColorStop(1, 'rgba(10,4,2,.72)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
}
/** The black bars of a cinema film, as a share of its height. */
const BARS: Record<Shape, number> = { wide: 0.115, tall: 0.07 };
export function bars(g: CanvasRenderingContext2D, shape: Shape, k = 1): void { const [w, h] = FRAME[shape], b = h * BARS[shape] * k; if (b < 1) return; g.fillStyle = '#000'; g.fillRect(0, 0, w, b); g.fillRect(0, h - b, w, b); }

/** Films the stage, with the names on it, into a file that stays on this device. */
export class Reel {
  readonly canvas = document.createElement('canvas');
  private g: CanvasRenderingContext2D;
  private rec: MediaRecorder;
  private bits: Blob[] = [];
  private ear: MediaStreamAudioDestinationNode;
  private type = kind()!;
  private stream: MediaStream;
  private cut: Cut = { at: 0, secs: 1, layout: 'both', zoom: [1, 1], fade: 0 };
  private last = document.createElement('canvas'); private was: Layout = 'both';

  constructor(private source: HTMLCanvasElement, private sound: AudioNode, readonly want: Want, private words: { app: string; piece: string; by: string; name: string }, readonly music = MUSIC, private me: HTMLVideoElement | null = null) {
    [this.canvas.width, this.canvas.height] = FRAME[want.shape];
    this.g = this.canvas.getContext('2d', { alpha: false })!;
    this.ear = (sound.context as AudioContext).createMediaStreamDestination();
    sound.connect(this.ear);
    this.stream = this.canvas.captureStream(30);
    this.rec = new MediaRecorder(new MediaStream([...this.stream.getVideoTracks(), ...this.ear.stream.getAudioTracks()]), { mimeType: this.type, videoBitsPerSecond: want.whole ? 4_500_000 : 6_000_000, audioBitsPerSecond: 160_000 });
    this.rec.ondataavailable = (e) => { if (e.data.size) this.bits.push(e.data); };
  }

  start(): void { this.rec.start(1000); }
  /** Goes on to the next shot. Call before the stage moves. */
  turn(cut: Cut): void {
    this.was = this.cut.layout; this.cut = cut;
    if (cut.fade) { [this.last.width, this.last.height] = FRAME[this.want.shape]; this.last.getContext('2d')!.drawImage(this.canvas, 0, 0); }
  }

  /** Call right after the stage has drawn. `t` is seconds since the clip began. */
  frame(t: number): void {
    const { g, canvas: { width: w, height: h }, words, music: M, cut, want: { shape, style } } = this, tall = shape === 'tall', both = !!this.me && cut.layout === 'both', high = h * (tall ? (both ? 0.16 : 0.2) : 0.27);
    const u = Math.min(w, h) / 720, ease = (a: number, b: number) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
    const serif = "'Instrument Serif', 'Noto Serif Devanagari', 'Kohinoor Devanagari', 'Nirmala UI', serif";
    const write = (text: string, x: number, y: number, size: number, color: string, alpha: number, italic = false, room = w * 0.88) => {
      if (alpha <= 0.01 || !text) return;
      g.save(); g.globalAlpha = alpha; g.fillStyle = color; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 18 * u;
      const set = (z: number) => { g.font = `${italic ? 'italic ' : ''}400 ${z}px ${serif}`; };
      set(size); const wide = g.measureText(text).width; if (wide > room) set((size * room) / wide);
      g.fillText(text, x, y); g.restore();
    };
    const bow = ease(M + 1.4, M + 2.4), gone = this.want.whole ? Math.min(9, M - 1) : M, music = ease(0.3, 1.2) * (1 - ease(gone - 0.4, gone + 0.4));
    const into = Math.max(0, Math.min(1, (t - cut.at) / cut.secs)), left = cut.fade ? 1 - ease(cut.at, cut.at + cut.fade) : 0, cinema = style === 'cinematic' ? 1 - ease(M - 0.1, M + 0.9) : 0, lift = cinema * h * BARS[shape] * 0.8;
    compose(g, this.source, this.me, shape, cut.layout, cut.zoom[0] + (cut.zoom[1] - cut.zoom[0]) * into, () => {
      // the last picture melts away. Where you are in both, only the hall does, so that you never have four arms
      if (left > 0.01) { const part = both && this.was === 'both' && tall ? h / 2 - 1 : h; g.save(); g.globalAlpha = left; g.drawImage(this.last, 0, 0, w, part, 0, 0, w, part); g.restore(); }
      if (music + bow <= 0) return;
      const f = g.createLinearGradient(0, h, 0, h * 0.68); f.addColorStop(0, `rgba(8,4,3,${0.72 * Math.max(music, bow)})`); f.addColorStop(1, 'rgba(8,4,3,0)');
      g.fillStyle = f; g.fillRect(0, h * 0.68, w, h * 0.32);
    });
    bars(g, shape, cinema);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const room = both && !tall ? w - 428 - 72 * u : w * 0.88;
    write(words.piece, 44 * u, h - 82 * u - lift, 50 * u, '#f8ecd9', music, false, room);
    write(words.name ? `Conducted by ${words.name}` : words.by, 44 * u, h - 40 * u - lift, 28 * u, '#ffc26e', music, false, room);
    g.textAlign = 'center';
    write('Bravo.', w / 2, high, 150 * u, '#f8ecd9', bow);
    write(words.name, w / 2, high + 62 * u, 50 * u, '#ffc26e', ease(M + 1.9, M + 2.9));
    write(words.piece, w / 2, h - 112 * u, 34 * u, '#f8ecd9', bow, true);
    if (bow > 0.01) { g.save(); g.globalAlpha = bow; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 18 * u; wordmark(g, w / 2, h - 36 * u, 62 * u, true); g.restore(); }
    // out of black, and back into it
    const dark = 1 - ease(0, 0.5) * (1 - ease(M + BOW - 0.5, M + BOW));
    if (dark > 0) { g.fillStyle = `rgba(4,2,2,${dark})`; g.fillRect(0, 0, w, h); }
  }

  private drop(): void { this.stream.getTracks().forEach((t) => t.stop()); try { this.sound.disconnect(this.ear); } catch { /* already gone */ } }
  stop(): Promise<File> {
    return new Promise((done, fail) => {
      this.rec.onstop = () => {
        this.drop();
        const type = this.type.split(';')[0], blob = new Blob(this.bits, { type });
        if (blob.size < 1000) return fail(new Error('empty clip'));
        const slug = `${this.words.app} ${this.words.piece}`.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'clip';
        done(new File([blob], `${slug}.${type === 'video/mp4' ? 'mp4' : 'webm'}`, { type }));
      };
      this.rec.onerror = () => { this.drop(); fail(new Error('recording failed')); };
      if (this.rec.state === 'inactive') this.rec.onstop(new Event('stop')); else this.rec.stop();
    });
  }
  cancel(): void { this.rec.onstop = null; if (this.rec.state !== 'inactive') this.rec.stop(); this.drop(); }
}
