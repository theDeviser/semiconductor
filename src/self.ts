/** Small and quick to make, and easy to jump about in. */
const KINDS = ['video/webm;codecs=vp8', 'video/mp4;codecs=avc1.42E01F', 'video/webm', 'video/mp4'];
const kind = (): string | undefined => (typeof MediaRecorder === 'undefined' ? undefined : KINDS.find((k) => MediaRecorder.isTypeSupported(k)));
/** Nobody is filmed for longer than this, in seconds. */
const LONGEST = 600;

/**
 * Your own picture while you conduct, for a film you asked for. It records only after a yes, which counts for one performance.
 * It stays in this page's memory, and is gone with `forget`, with the next performance, or when the page closes.
 */
export class Self {
  /** Whether they said yes, this time. */
  wanted = false;
  /** When the recording began, when it ended, and when the bow in it starts, all on the hall's clock. */
  from = 0; to = 0; bow = 0;
  /** The recording, ready to be drawn. Null until `end` has finished, and after `forget`. */
  video: HTMLVideoElement | null = null;
  private rec: MediaRecorder | null = null; private bits: Blob[] = []; private url = ''; private late: ReturnType<typeof setTimeout> | undefined; private turn = 0; private jumped = 0; private gap = 0; private since = 0;
  constructor(private clock: () => number, private changed: () => void) {}
  static get can(): boolean { return !!kind(); }
  get filming(): boolean { return !!this.rec; }

  start(stream: MediaStream | null): void {
    if (!this.wanted || this.rec || this.video || !stream?.active) return;
    try {
      const rec = new MediaRecorder(new MediaStream(stream.getVideoTracks()), { mimeType: kind(), videoBitsPerSecond: 2_500_000 });
      this.bits = []; this.from = this.to = this.bow = this.gap = this.since = 0;
      rec.onstart = () => { this.from = this.clock(); };
      rec.ondataavailable = (e) => { if (e.data.size) this.bits.push(e.data); };
      rec.onerror = () => this.forget();
      rec.start(1000); this.rec = rec; this.late = setTimeout(() => void this.end(), LONGEST * 1000);
    } catch (e) { console.warn(e); this.wanted = false; }
    this.changed();
  }
  /** While the page is hidden the hall's clock stops, and so does this. When the performance rests the clock goes on, and that time is left out. */
  pause(on: boolean): void {
    if (on && this.rec?.state === 'recording') { this.rec.pause(); this.since = this.clock(); }
    else if (!on && this.rec?.state === 'paused') { this.rec.resume(); this.gap += this.clock() - this.since; this.since = 0; }
  }
  /** A moment on the hall's clock, without the rests. */
  at(t: number): number { return t - this.gap - (this.since ? Math.max(0, t - this.since) : 0); }

  /** Stops filming and gets the picture ready. */
  async end(): Promise<void> {
    const rec = this.rec, mine = this.turn; if (!rec) return;
    this.rec = null; clearTimeout(this.late); this.to = this.at(this.clock());
    if (rec.state !== 'inactive') await new Promise<void>((done) => { rec.onstop = () => done(); rec.stop(); });
    if (mine !== this.turn) return;
    const blob = new Blob(this.bits, { type: rec.mimeType.split(';')[0] }); this.bits = [];
    if (this.from && blob.size > 1000) {
      const v = document.createElement('video'); this.url = URL.createObjectURL(blob);
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = this.url;
      const ok = await new Promise<boolean>((done) => { v.onloadeddata = () => done(v.videoWidth > 0); v.onerror = () => done(false); setTimeout(() => done(v.videoWidth > 0), 5000); });
      if (mine !== this.turn) return;
      if (ok) this.video = v; else { URL.revokeObjectURL(this.url); this.url = ''; }
    }
    this.changed();
  }
  /** Throws it away, and the yes with it. */
  forget(): void {
    this.turn++; clearTimeout(this.late); const { rec } = this; this.rec = null; this.wanted = false;
    if (rec) { rec.onstop = rec.ondataavailable = rec.onerror = null; if (rec.state !== 'inactive') rec.stop(); }
    this.video?.pause(); this.video?.removeAttribute('src'); this.video = null; this.bits = []; if (this.url) URL.revokeObjectURL(this.url); this.url = '';
    this.changed();
  }

  /** Goes to a moment on the hall's clock and waits there. */
  cue(t: number): Promise<void> {
    const v = this.video; if (!v) return Promise.resolve();
    v.pause();
    return new Promise((done) => { const late = setTimeout(done, 3000); v.onseeked = () => { clearTimeout(late); v.onseeked = null; done(); }; v.currentTime = Math.max(0.01, t - this.from); });
  }
  /** Plays along with a moment on the hall's clock, and jumps only if it has drifted. */
  follow(t: number): void {
    const v = this.video; if (!v) return; const at = Math.max(0, t - this.from);
    if (t > this.to) { if (!v.paused) v.pause(); return; }
    if (v.paused) void v.play().catch(() => {});
    if (Math.abs(v.currentTime - at) > 0.2 && performance.now() - this.jumped > 1500) { this.jumped = performance.now(); v.currentTime = at; }
  }
}
