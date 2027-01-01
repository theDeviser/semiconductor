import type { Frame, Hand } from '../types';

export interface Reading {
  /** Loudness asked for, 0..1. */
  level: number;
  /** Direction asked for, -1 (left) to 1 (right). */
  aim: number;
  /** How strongly one side is asked for, 0..1. */
  pull: number;
  raised: boolean;
  resting: boolean;
  /** The hands went up or down a good way in the last second or so, whether or not it read as beats. */
  moving?: boolean;
}

interface Track { y: number; vy: number; t: number; top: number; topT: number; low: number; lowT: number; falling: boolean; span: number; /** The size of the latest stroke, for loudness. */ size: number; lastBeat: number; gap: number; /** Just came back into the picture. */ back: boolean; ys: [number, number][] }

const fresh = (): Track => ({ y: 0, vy: 0, t: 0, top: -9, topT: 0, low: 9, lowT: 0, falling: false, span: 0.7, size: 0.7, lastBeat: -9, gap: 0, back: true, ys: [] });

/**
 * Reads conducting from two moving hands.
 * A beat is the lowest point of a downstroke, where a baton bounces.
 */
export class Gestures {
  reading: Reading = { level: 0.5, aim: 0, pull: 0, raised: false, resting: true };
  /** Called with the moment the stroke touched bottom and how hard it fell, 0..1. `back` says beats may have been missed before it. */
  onBeat: (t: number, strength: number, back: boolean) => void = () => {};
  onRaise: () => void = () => {};
  /** Both hands swept in and stopped: the end of a held note. */
  onClose: () => void = () => {};
  /** Seconds between a movement and the moment we hear of it. */
  latency = 0.07;

  private hands: [Track, Track] = [fresh(), fresh()];
  private lead = 1;
  private stillSince = 0;
  private lostSince = 0;
  private bias = 0;
  private last = 0;
  private gapWas = 9;
  private seenAt: [number, number, number][] = [];

  reset(): void {
    this.hands = [fresh(), fresh()];
    this.reading = { level: 0.5, aim: 0, pull: 0, raised: false, resting: true };
    this.stillSince = this.lostSince = 0;
    this.bias = 0;
    this.seenAt = [];
  }

  push(f: Frame): void {
    const dt = Math.min(0.2, Math.max(1e-3, f.t - this.last));
    this.last = f.t;
    const seen = [f.left, f.right].map((h) => h.seen);
    [f.left, f.right].forEach((h, i) => { if (h.seen) this.track(this.hands[i], h, f.t, i); });

    // the busier hand holds the baton
    const spans = this.hands.map((h, i) => (seen[i] ? h.span : 0));
    if (spans[1 - this.lead] > spans[this.lead] * 1.45 + 0.08) this.lead = 1 - this.lead;

    const r = this.reading;
    const any = seen[0] || seen[1];
    // straight from the camera, so that it also works when pictures come seldom
    if (any) this.seenAt.push([f.t, f.left.seen ? f.left.y : NaN, f.right.seen ? f.right.y : NaN]);
    while (this.seenAt.length && f.t - this.seenAt[0][0] > 1.5) this.seenAt.shift();
    r.moving = this.seenAt.length > 1 && [1, 2].some((k) => { const v = this.seenAt.map((x) => x[k]).filter((x) => !Number.isNaN(x)); return v.length > 1 && Math.max(...v) - Math.min(...v) > 0.45; });
    if (!any) {
      if (!this.lostSince) this.lostSince = f.t;
      if (f.t - this.lostSince > 0.9) { r.resting = true; r.raised = false; }
      return;
    }
    this.lostSince = 0;

    const highest = Math.max(...[f.left, f.right].filter((h) => h.seen).map((h) => h.y));
    const moved = Math.max(...this.hands.map((h, i) => (seen[i] ? travel(h.ys, f.t - 0.3) : 0)));
    if (moved > 0.13) this.stillSince = 0; else if (!this.stillSince) this.stillSince = f.t;
    const still = this.stillSince ? f.t - this.stillSince : 0;

    const wasRaised = r.raised;
    r.raised = highest > 0.05 && still > 0.15;
    if (r.raised && !wasRaised) this.onRaise();
    r.resting = highest < -1.15 && still > 0.7;

    // loudness: big strokes, high hands and standing tall all ask for more
    const size = clamp((this.hands[this.lead].size - 0.22) / 1.5);
    const height = clamp((highest + 1.15) / 2.35);
    const want = clamp(0.06 + 0.52 * size + 0.5 * height - 0.55 * clamp(f.crouch / 1.1));
    r.level += (want - r.level) * (1 - Math.exp(-dt / 0.28));

    // direction: where both hands go together, plus the lean of the body
    const mids = [f.left, f.right].filter((h) => h.seen).map((h) => h.x);
    let mid = mids.reduce((a, b) => a + b, 0) / mids.length;
    if (mids.length === 1) mid -= this.bias; // one hand sits off centre by nature
    this.bias += ((mids.length === 1 ? mids[0] : this.lead ? 0.6 : -0.6) - this.bias) * (1 - Math.exp(-dt / 6));
    const aim = Math.max(-1, Math.min(1, (mid + f.lean * 1.1) / 1.15));
    const pull = clamp((Math.abs(aim) - 0.32) / 0.4);
    r.aim += (aim - r.aim) * (1 - Math.exp(-dt / 0.16));
    r.pull += (pull - r.pull) * (1 - Math.exp(-dt / 0.2));

    // closing: hands come together quickly and stop
    if (seen[0] && seen[1]) {
      const gap = Math.abs(f.left.x - f.right.x);
      if (this.gapWas > 1 && gap < 0.45) { this.onClose(); this.gapWas = gap; }
      else if (gap > 1.1) this.gapWas = gap;
      else this.gapWas = Math.min(this.gapWas, Math.max(gap, 1.01));
    }
  }

  private track(h: Track, hand: Hand, t: number, index: number): void {
    const dt = Math.min(0.2, Math.max(1e-3, t - h.t));
    if (t - h.t > 0.4) { Object.assign(h, fresh()); h.y = hand.y; h.t = t; h.top = h.low = hand.y; h.topT = h.lowT = t; return; }
    // smooth more when slow, less when fast, so that beats stay sharp
    const raw = (hand.y - h.y) / dt;
    const cut = 5 + 5 * Math.min(4, Math.abs(raw));
    const a = 1 - Math.exp(-dt * cut);
    const y = h.y + (hand.y - h.y) * a;
    h.vy += ((y - h.y) / dt - h.vy) * 0.6;
    h.y = y;
    h.t = t;
    h.ys.push([t, y]);
    while (h.ys.length && t - h.ys[0][0] > 1.7) h.ys.shift();

    let lo = 9, hi = -9;
    for (const [, v] of h.ys) { if (v < lo) lo = v; if (v > hi) hi = v; }
    h.span += (hi - lo - h.span) * (1 - Math.exp(-dt / 0.25));
    // one stroke at your own pace shows how big you beat, so that growing smaller is heard at once
    const big = travel(h.ys, t - (h.gap ? Math.max(0.6, Math.min(1.7, h.gap * 1.15)) : 1.7));
    h.size += (big - h.size) * (1 - Math.exp(-dt / 0.25));

    if (h.falling) {
      if (y < h.low) { h.low = y; h.lowT = t; }
      const drop = h.top - h.low;
      // it fell a little, then climbed past where it fell from: that was no stroke at all
      if (y > h.top) { h.falling = false; h.top = y; h.topT = t; }
      else if (y > h.low + Math.max(0.035, drop * 0.09) && drop > Math.max(0.11, h.span * 0.26)) {
        const at = refine(h.ys, h.lowT) - this.latency, gap = at - h.lastBeat;
        // a baton bounces off the beat: a small dip that comes too soon is that bounce, not a new beat
        const bounce = gap < 0.62 * h.gap && drop < 0.6 * h.span;
        if (gap > 0.2 && !bounce) {
          h.gap = gap < 2.5 && !h.back ? (h.gap ? h.gap + (gap - h.gap) * 0.4 : gap) : 0;
          h.lastBeat = at;
          if (index === this.lead) this.onBeat(at, clamp(drop / Math.max(0.12, h.lowT - h.topT) / 6), h.back);
          h.back = false;
        }
        h.falling = false;
        h.top = y;
        h.topT = t;
      }
    } else {
      if (y > h.top) { h.top = y; h.topT = t; }
      if (y < h.top - 0.03) { h.falling = true; h.low = y; h.lowT = t; }
    }
  }
}

/** Fits a curve through the frames around the lowest one, since the camera rarely catches it exactly. */
function refine(ys: [number, number][], at: number): number {
  const i = ys.findIndex(([t]) => t >= at - 1e-6);
  if (i < 1 || i >= ys.length - 1) return at;
  const [t0, a] = ys[i - 1], [t1, b] = ys[i], [t2, c] = ys[i + 1];
  const den = a - 2 * b + c;
  if (den < 1e-5) return t1;
  return t1 + Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / den)) * ((t2 - t0) / 2);
}

/** How far a hand has strayed up and down since a moment ago. */
function travel(ys: [number, number][], since: number): number {
  let lo = 9, hi = -9;
  for (let i = ys.length - 1; i >= 0 && ys[i][0] >= since; i--) { lo = Math.min(lo, ys[i][1]); hi = Math.max(hi, ys[i][1]); }
  return hi < lo ? 0 : hi - lo;
}

const clamp = (x: number) => Math.max(0, Math.min(1, x));
