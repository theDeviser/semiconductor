import type { PoseLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { asset } from '../score';
import type { Frame } from '../types';
import { steady, within } from '../wait';
import { Gaze } from './gaze';

/** Joints we keep, in the order the stage draws them. */
export const JOINTS = [0, 7, 8, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24, 25, 26] as const;
export const BONES: [number, number][] = [[3, 4], [3, 5], [5, 7], [7, 9], [4, 6], [6, 8], [8, 10], [3, 11], [4, 12], [11, 12], [11, 13], [12, 14]];

/** locked: the computer's own settings. busy: another program has it. dark: it's on, but no picture comes. unanswered: nobody said yes or no. */
export type CameraTrouble = 'none' | 'blocked' | 'locked' | 'missing' | 'busy' | 'dark' | 'unanswered' | 'failed';
/** What is being waited for. */
export type CameraStep = 'idle' | 'asking' | 'starting' | 'tracker';

/** What the browser's own words for a failure mean. Windows has more of them than others. */
export function troubleOf(e: { name?: string; message?: string } | null): CameraTrouble {
  if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') return /system/i.test(e.message ?? '') ? 'locked' : 'blocked';
  return e?.name === 'NotReadableError' || e?.name === 'AbortError' || e?.name === 'TrackStartError' ? 'busy' : 'missing';
}
const MARK = 'semiconductor.tracker';
const mark = (v: string) => { try { if (v) localStorage.setItem(MARK, v); else localStorage.removeItem(MARK); } catch { /* private window */ } };
const marked = (): boolean => { try { return !!localStorage.getItem(MARK); } catch { return false; } };

/** Watches one person through the camera. Pictures are read in the browser and never sent. Nothing here keeps them; `self.ts` does, once somebody has asked for that. */
export class Camera {
  readonly video = document.createElement('video');
  onFrame: (f: Frame) => void = () => {};
  /** A person with both shoulders in view. */
  present = false;
  /** Arms stretched to the sides, the greeting that sets the scale. */
  spread = false;
  /** Both hands resting on the head: asks for another view. Nobody conducts like that by accident. */
  onHead: () => void = () => {};
  fps = 0;
  /** The same joints in the picture itself, mirrored, 0..1, with how sure it is of each. Null when nobody is there. */
  marks: Float32Array | null = null;

  private pose: PoseLandmarker | null = null;
  private stream: MediaStream | null = null;
  private going = false;
  private scale = 0.2;
  private gaze = new Gaze();
  private home: { x: number; y: number; s: number } | null = null;
  private spreadSince = 0;
  private headSince = 0;
  private lastTime = -1;
  private stamp = 0;
  private lastSeen = 0;
  private skip = 0;
  private cost = 0;
  private looked = 0;
  // a graphics card that froze the page last time isn't asked again
  private engine: 'GPU' | 'CPU' = marked() ? 'CPU' : 'GPU';
  private first = true;
  private turn = 0;
  step: CameraStep = 'idle';

  /** @param soft no graphics card to work on */
  constructor(private clock: () => number, soft = false) {
    if (soft) this.engine = 'CPU';
    this.video.playsInline = true;
    this.video.muted = true;
  }

  /** Every wait in here ends by itself, and `close` ends them all. */
  async open(): Promise<CameraTrouble> {
    if (!navigator.mediaDevices?.getUserMedia) return 'missing';
    const mine = ++this.turn, end = (t: CameraTrouble): CameraTrouble => { if (mine === this.turn) this.close(); return t; };
    this.step = 'asking';
    void navigator.permissions?.query({ name: 'camera' as PermissionName }).then((p) => {
      const see = () => { if (mine === this.turn && this.step === 'asking' && p.state === 'granted') this.step = 'starting'; };
      see(); p.onchange = see;
    }).catch(() => {});
    try {
      const stream = await this.stare(mine);
      if (mine !== this.turn) { stream.getTracks().forEach((t) => t.stop()); return 'failed'; } // somebody went on without it: the light goes off again
      this.stream = stream;
    } catch (e: any) {
      return end(e?.message === 'unanswered' ? 'unanswered' : e?.message === 'asleep' ? 'busy' : troubleOf(e));
    }
    this.step = 'starting';
    this.video.srcObject = this.stream;
    // a closed lens cover or a camera that another program holds can be "on" without ever sending a picture
    try { await within(this.video.play().catch(() => {}), 10, 'the first picture'); } catch { return end('dark'); }
    if (mine !== this.turn) return 'failed';
    this.step = 'tracker';
    try { this.pose ??= await this.tracker(); } catch (e) { console.warn('Body tracking could not start', e); return end('failed'); }
    if (mine !== this.turn) return 'failed';
    this.step = 'idle';
    this.going = true;
    this.loop();
    return 'none';
  }

  /** Asks for the camera: half a minute and more for somebody to find the question, and as long again for a camera that is slow to wake. */
  private stare(mine: number): Promise<MediaStream> {
    const ask = (video: MediaTrackConstraints | boolean) => navigator.mediaDevices.getUserMedia({ audio: false, video });
    const job = ask({ facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, min: 24 } })
      // some drivers refuse what was asked for, or need a second try
      .catch(async (e) => { if (e.name !== 'OverconstrainedError' && troubleOf(e) !== 'busy') throw e; await new Promise((r) => setTimeout(r, 500)); return ask(true); });
    return new Promise((yes, no) => {
      let asked = 0, slept = 0, over = false;
      const watch = setInterval(() => {
        if (document.hidden) return; // perhaps they are in the computer's settings
        if (this.step === 'asking') asked++; else slept++;
        if (mine !== this.turn || asked > 45 || slept > 40) { over = true; clearInterval(watch); no(new Error(slept > 40 ? 'asleep' : 'unanswered')); }
      }, 1000);
      job.then((s) => { clearInterval(watch); if (over) s.getTracks().forEach((t) => t.stop()); else yes(s); }, (e) => { clearInterval(watch); no(e); });
    });
  }

  /** The files first, for as long as the line needs. What comes after is work for the computer, and that has a limit. */
  private async tracker(): Promise<PoseLandmarker> {
    await steady(asset('mediapipe/vision_wasm_internal.wasm')); // the library fetches it again, from the browser's own store
    if (this.engine === 'GPU') {
      mark('trying'); // if the page freezes from here on, the next visit knows
      try { const p = await this.build('GPU', 15); mark(''); return p; } catch (e) { console.warn(e); mark('cpu'); this.engine = 'CPU'; }
    }
    return this.build('CPU', 30);
  }

  private async build(delegate: 'GPU' | 'CPU', secs: number): Promise<PoseLandmarker> {
    const model = new Uint8Array(await steady(asset('models/pose_lite.task')));
    const job = (async () => {
      const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
      const files = await FilesetResolver.forVisionTasks(asset('mediapipe').replace(/\/$/, ''));
      return PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetBuffer: model, delegate },
        runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      });
    })();
    try { return await within(job, secs, `tracking on the ${delegate}`); } catch (e) { void job.then((p) => p.close()).catch(() => {}); throw e; }
  }

  /** The running picture, for a film somebody asked for. */
  get live(): MediaStream | null { return this.stream; }

  /** Forget the size and place of the last person. */
  recentre(): void { this.home = null; this.gaze.reset(); this.spreadSince = 0; this.spread = false; }

  close(): void {
    this.turn++; this.step = 'idle';
    this.going = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.present = false; this.marks = null;
  }

  private loop = (): void => {
    if (!this.going) return;
    const v = this.video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => void };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(this.loop);
    else requestAnimationFrame(this.loop);
    if (v.readyState < 2 || v.currentTime === this.lastTime) return;
    // a slow device looks at every other frame, so that drawing and sound come first
    if (this.cost > 26 && (this.skip ^= 1)) return;
    this.lastTime = v.currentTime;
    const t0 = performance.now();
    this.stamp = Math.max(this.stamp + 1, Math.round(t0));
    if (this.first && this.engine === 'GPU') mark('trying');
    let seen: NormalizedLandmark[] | undefined;
    try { seen = this.pose!.detectForVideo(v, this.stamp).landmarks[0]; } catch { return; }
    const ms = performance.now() - t0;
    if (this.first) { // the graphics card prepares itself during the first picture, which says nothing about the others
      this.first = false;
      if (this.engine === 'GPU') mark(ms > 4000 ? 'cpu' : '');
      return this.read(seen, this.clock());
    }
    this.cost += (ms - this.cost) * 0.1;
    // some graphics drivers are slower than the processor: change over once if so
    if (this.engine === 'GPU' && ++this.looked > 6 && this.cost > 70) {
      this.engine = 'CPU';
      const old = this.pose;
      void this.build('CPU', 30).then((p) => { this.pose = p; this.cost = 0; old?.close(); }).catch(() => {});
    }
    this.read(seen, this.clock());
  };

  private read(p: NormalizedLandmark[] | undefined, t: number): void {
    const gap = t - this.lastSeen;
    this.lastSeen = t;
    if (gap > 0) this.fps += (1 / gap - this.fps) * 0.1;
    const ok = !!p && p[11].visibility > 0.5 && p[12].visibility > 0.5;
    this.present = ok;
    if (p && ok) { this.marks ??= new Float32Array(JOINTS.length * 3); JOINTS.forEach((j, i) => this.marks!.set([1 - p[j].x, p[j].y, p[j].visibility ?? 0], i * 3)); } else this.marks = null;
    if (!p || !ok) {
      this.spread = false;
      this.spreadSince = 0;
      this.onFrame({ t, left: { x: 0, y: 0, seen: false }, right: { x: 0, y: 0, seen: false }, crouch: 0, lean: 0 });
      return;
    }
    const w = this.video.videoWidth || 4, h = this.video.videoHeight || 3, ar = w / h;
    // mirrored: your right hand is on the right, as in a looking glass
    const X = (k: number) => (1 - p[k].x) * ar, Y = (k: number) => 1 - p[k].y;
    const cx = (X(11) + X(12)) / 2, cy = (Y(11) + Y(12)) / 2;
    const wide = Math.hypot(X(11) - X(12), Y(11) - Y(12));
    const tall = p[23].visibility > 0.5 && p[24].visibility > 0.5 ? Math.hypot(cx - (X(23) + X(24)) / 2, cy - (Y(23) + Y(24)) / 2) * 0.68 : 0;
    // turning sideways narrows the shoulders, so take the larger hint and change it slowly
    const s = Math.max(wide, tall, 0.04);
    this.scale += (s - this.scale) * (this.home ? 0.04 : 0.35);
    const k = this.scale;
    this.home ??= { x: cx, y: cy, s: k };
    const drift = 0.004;
    this.home.x += (cx - this.home.x) * drift;
    if (cy > this.home.y) this.home.y += (cy - this.home.y) * 0.03; else this.home.y += (cy - this.home.y) * 0.0015;

    const joints = new Float32Array(JOINTS.length * 3);
    JOINTS.forEach((j, i) => {
      joints[i * 3] = (X(j) - cx) / k;
      joints[i * 3 + 1] = (Y(j) - cy) / k;
      joints[i * 3 + 2] = p[j].visibility ?? 0;
    });
    const spot = (i: number) => ({ x: X(i), y: Y(i), sure: p[i].visibility ?? 0 });
    const hand = (wrist: number, tip: number) => {
      const inside = p[wrist].y > -0.12 && p[wrist].y < 1.08 && p[wrist].x > -0.12 && p[wrist].x < 1.12;
      return { x: ((X(wrist) * 0.6 + X(tip) * 0.4) - cx) / k, y: ((Y(wrist) * 0.6 + Y(tip) * 0.4) - cy) / k, seen: inside && p[wrist].visibility > 0.35 };
    };
    // MediaPipe's "left" is the person's own left, which a mirror also shows on the left
    const left = hand(15, 19), right = hand(16, 20);
    const flat = (a: { x: number; y: number }) => Math.abs(a.y) < 0.55 && Math.abs(a.x) > 1.05;
    const now = left.seen && right.seen && flat(left) && flat(right) && left.x * right.x < 0;
    if (now) this.spreadSince ||= t; else this.spreadSince = 0;
    this.spread = now && t - this.spreadSince > 0.35;
    const far = (w: number, e: number) => Math.hypot(X(w) - X(e), Y(w) - Y(e)) / k;
    const atop = p[15].visibility > 0.4 && p[16].visibility > 0.4 && far(15, 7) < 0.75 && far(16, 8) < 0.75 && Y(15) > Y(7) - 0.12 * k && Y(16) > Y(8) - 0.12 * k && Math.abs(left.x - right.x) < 1.15;
    if (!atop) this.headSince = 0; else if (!this.headSince) this.headSince = t; else if (this.headSince > 0 && t - this.headSince > 0.7) { this.headSince = -1; this.onHead(); }
    this.onFrame({ t, left, right, crouch: (this.home.y - cy) / k, lean: (cx - this.home.x) / k, look: this.gaze.push(spot(0), [spot(7), spot(8)], [spot(3), spot(6)], t), joints });
  }
}
