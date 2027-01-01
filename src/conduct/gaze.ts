/** A point on the head, in the mirrored picture with up as up, and how sure the tracker is of it. */
export interface Spot { x: number; y: number; sure: number }

/** How far the nose stands out in front of the ears, measured in the distance between them. */
const NOSE = 0.65;
/** Radians of turning that mean nothing, and how many more make a full look aside. */
const FREE = 0.12, FULL = 0.3;
/** Nobody tilts as far as they turn, so a tilt counts for more. */
const TILT = 1.3;

/**
 * Where you're looking, from -1 (your left) to 1 (your right). Turning the head counts, and so does tilting it,
 * which keeps your eyes on the screen. Small movements are ignored, and a small turn goes a long way.
 */
export class Gaze {
  value = 0;
  private rest: { turn: number; tilt: number; span: number; wide: number } | null = null; private since = 0; private last = 0; private lost = 0;
  private turns: number[] = []; private tilts: number[] = [];
  reset(): void { this.rest = null; this.value = this.last = this.lost = this.since = 0; this.turns = []; this.tilts = []; }

  push(nose: Spot, [left, right]: [Spot, Spot], [eyeL, eyeR]: [Spot, Spot], t: number): number {
    const dt = this.last ? Math.min(0.2, Math.max(1e-3, t - this.last)) : 1 / 30; this.last = t;
    const span = Math.hypot(right.x - left.x, right.y - left.y), ex = eyeR.x - eyeL.x, ey = eyeR.y - eyeL.y, wide = Math.hypot(ex, ey), level = ex > wide * 0.5;
    let goal = this.value;
    if (nose.sure < 0.5 || Math.max(left.sure, right.sure) < 0.3 || (!this.rest && (span < 1e-3 || !level))) { if ((this.lost += dt) > 0.5) goal = 0; } // an arm in front of the face isn't a look aside
    else {
      this.lost = 0;
      const r = this.rest ??= { turn: 0, tilt: 0, span, wide };
      // the ears close up as the head turns, so the nose is measured against the width they usually have. The eyes stay in sight, and give the tilt
      const clear = level && wide > r.wide * 0.5, ux = clear ? ex / wide : 1, uy = clear ? ey / wide : 0, dx = nose.x - (left.x + right.x) / 2, dy = nose.y - (left.y + right.y) / 2;
      const off = dx * ux + dy * uy;
      const turn = middle(this.turns, Math.asin(Math.max(-1, Math.min(1, off / (r.span * NOSE)))));
      const tilt = clear ? middle(this.tilts, -Math.atan2(ey, ex)) : r.tilt;
      if (!this.since || this.turns.length < 2) { r.turn = turn; r.tilt = tilt; this.since = t; }
      const a = turn - r.turn, b = tilt - r.tilt, by = Math.abs(b) > 0.15 ? b * TILT : a; // one or the other, never one against the other. A clear tilt also shifts the nose, so it goes first
      // few people sit straight in front of their camera: learn what straight ahead is, quickly at first and then slowly
      const near = Math.abs(by) < FREE * 1.5, k = 1 - Math.exp(-dt / (t - this.since < 1 ? 0.3 : near ? 12 : 90));
      r.turn += (turn - r.turn) * k; r.tilt += (tilt - r.tilt) * k; 
      if (near && clear) { const s = 1 - Math.exp(-dt / 2); r.span += (span - r.span) * s; r.wide += (wide - r.wide) * s; }
      const x = Math.min(1, Math.max(0, (Math.abs(by) - FREE) / FULL));
      goal = Math.sign(by) * x * (0.5 + x * (1.5 - x));
    }
    return (this.value += (goal - this.value) * (1 - Math.exp(-dt / 0.12)));
  }
}

/** The middle one of the last three readings: a single wild one changes nothing. */
function middle(kept: number[], x: number): number {
  kept.push(x); if (kept.length > 3) kept.shift();
  return [...kept].sort((a, b) => a - b)[kept.length >> 1];
}
