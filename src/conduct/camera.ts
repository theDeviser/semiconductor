import type { PoseLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { asset } from '../score';
import type { Frame } from '../types';
import { Gaze } from './gaze';

/** Joints we keep, in the order the stage draws them. */
export const JOINTS = [0, 7, 8, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24, 25, 26] as const;
export const BONES: [number, number][] = [[3, 4], [3, 5], [5, 7], [7, 9], [4, 6], [6, 8], [8, 10], [3, 11], [4, 12], [11, 12], [11, 13], [12, 14]];

export type CameraTrouble = 'none' | 'blocked' | 'missing' | 'failed';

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
  private engine: 'GPU' | 'CPU' = 'GPU';

  constructor(private clock: () => number) {
    this.video.playsInline = true;
    this.video.muted = true;
  }

  async open(): Promise<CameraTrouble> {
    if (!navigator.mediaDevices?.getUserMedia) return 'missing';
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, min: 24 } } })
        .catch((e) => (e.name === 'OverconstrainedError' ? navigator.mediaDevices.getUserMedia({ video: true }) : Promise.reject(e)));
    } catch (e: any) {
      return e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'blocked' : 'missing';
    }
    this.video.srcObject = this.stream;
    await this.video.play().catch(() => {});
    try {
      this.pose ??= await this.build('GPU').catch(() => { this.engine = 'CPU'; return this.build('CPU'); });
    } catch (e) {
      console.warn('Body tracking could not start', e);
      this.close();
      return 'failed';
    }
    this.going = true;
    this.loop();
    return 'none';
  }

  private async build(delegate: 'GPU' | 'CPU'): Promise<PoseLandmarker> {
    const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
    const files = await FilesetResolver.forVisionTasks(asset('mediapipe').replace(/\/$/, ''));
    return PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: asset('models/pose_lite.task'), delegate },
      runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    });
  }

  /** The running picture, for a film somebody asked for. */
  get live(): MediaStream | null { return this.stream; }

  /** Forget the size and place of the last person. */
  recentre(): void { this.home = null; this.gaze.reset(); this.spreadSince = 0; this.spread = false; }

  close(): void {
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
    let seen: NormalizedLandmark[] | undefined;
    try { seen = this.pose!.detectForVideo(v, this.stamp).landmarks[0]; } catch { return; }
    const ms = performance.now() - t0;
    this.cost += (ms - this.cost) * 0.1;
    // some graphics drivers are slower than the processor: change over once if so
    if (this.engine === 'GPU' && ++this.looked > 6 && this.cost > 70) {
      this.engine = 'CPU';
      const old = this.pose;
      void this.build('CPU').then((p) => { this.pose = p; this.cost = 0; old?.close(); }).catch(() => {});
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
