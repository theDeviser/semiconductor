import { wordmark } from './brand';
import type { Moment, Take } from './take';

export type Shape = 'tall' | 'wide';
export const FRAME: Record<Shape, [number, number]> = { tall: [720, 1280], wide: [1280, 720] };
/** Seconds of music, then seconds of bow and roses. */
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

/** Films the stage, with the names on it, into a file that stays on this device. */
export class Reel {
  readonly canvas = document.createElement('canvas');
  private g: CanvasRenderingContext2D;
  private rec: MediaRecorder;
  private bits: Blob[] = [];
  private ear: MediaStreamAudioDestinationNode;
  private type = kind()!;
  private stream: MediaStream;

  constructor(private source: HTMLCanvasElement, private sound: AudioNode, readonly shape: Shape, private words: { app: string; piece: string; by: string; name: string }) {
    [this.canvas.width, this.canvas.height] = FRAME[shape];
    this.g = this.canvas.getContext('2d', { alpha: false })!;
    this.ear = (sound.context as AudioContext).createMediaStreamDestination();
    sound.connect(this.ear);
    this.stream = this.canvas.captureStream(30);
    this.rec = new MediaRecorder(new MediaStream([...this.stream.getVideoTracks(), ...this.ear.stream.getAudioTracks()]), { mimeType: this.type, videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 160_000 });
    this.rec.ondataavailable = (e) => { if (e.data.size) this.bits.push(e.data); };
  }

  start(): void { this.rec.start(1000); }

  /** Call right after the stage has drawn. `t` is seconds since the clip began. */
  frame(t: number): void {
    const { g, canvas: { width: w, height: h }, source: s, words } = this;
    const k = Math.max(w / s.width, h / s.height), sw = w / k, sh = h / k;
    g.drawImage(s, (s.width - sw) / 2, (s.height - sh) / 2, sw, sh, 0, 0, w, h);
    const u = Math.min(w, h) / 720, ease = (a: number, b: number) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
    const serif = "'Instrument Serif', 'Noto Serif Devanagari', 'Kohinoor Devanagari', 'Nirmala UI', serif";
    const write = (text: string, x: number, y: number, size: number, color: string, alpha: number, italic = false, room = w * 0.88) => {
      if (alpha <= 0.01 || !text) return;
      g.save(); g.globalAlpha = alpha; g.fillStyle = color; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 18 * u;
      const set = (z: number) => { g.font = `${italic ? 'italic ' : ''}400 ${z}px ${serif}`; };
      set(size); const wide = g.measureText(text).width; if (wide > room) set((size * room) / wide);
      g.fillText(text, x, y); g.restore();
    };
    const bow = ease(MUSIC + 1.4, MUSIC + 2.4), music = ease(0.3, 1.2) * (1 - ease(MUSIC - 0.4, MUSIC + 0.4));
    if (music + bow > 0) {
      const f = g.createLinearGradient(0, h, 0, h * 0.68); f.addColorStop(0, `rgba(8,4,3,${0.72 * Math.max(music, bow)})`); f.addColorStop(1, 'rgba(8,4,3,0)');
      g.fillStyle = f; g.fillRect(0, h * 0.68, w, h * 0.32);
    }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    write(words.piece, 44 * u, h - 82 * u, 50 * u, '#f8ecd9', music);
    write(words.name ? `Conducted by ${words.name}` : words.by, 44 * u, h - 40 * u, 28 * u, '#ffc26e', music, false);
    g.textAlign = 'center';
    write('Bravo.', w / 2, h * (this.shape === 'tall' ? 0.2 : 0.27), 150 * u, '#f8ecd9', bow);
    write(words.name, w / 2, h * (this.shape === 'tall' ? 0.2 : 0.27) + 62 * u, 50 * u, '#ffc26e', ease(MUSIC + 1.9, MUSIC + 2.9));
    write(words.piece, w / 2, h - 112 * u, 34 * u, '#f8ecd9', bow, true);
    if (bow > 0.01) { g.save(); g.globalAlpha = bow; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 18 * u; wordmark(g, w / 2, h - 36 * u, 62 * u, true); g.restore(); }
    // out of black, and back into it
    const dark = 1 - ease(0, 0.5) * (1 - ease(MUSIC + BOW - 0.5, MUSIC + BOW));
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
