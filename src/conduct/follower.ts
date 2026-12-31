import type { Score } from '../types';
import { barAt, writtenRate } from '../score';

export type Mode = 'guided' | 'maestro';
export type State = 'waiting' | 'playing' | 'holding' | 'ended';

/**
 * The orchestra's sense of time. Beats come in from the conductor. Out comes one
 * steadily moving place in the score that agrees with them.
 *
 * It works like players do: it predicts the next beat from the last few, leans
 * toward the conductor when the two disagree, and never jumps.
 */
export class Follower {
  pos = 0;
  state: State = 'waiting';
  /** Quarter notes a second, as played right now. */
  rate: number;
  /** Quarter notes in one of the conductor's beats. */
  grid: number;
  mode: Mode = 'guided';
  lastBeat = -1;
  beats = 0;
  /** Set while a fermata or the last chord waits for the conductor. */
  waitingAt: number | null = null;
  /** Hands are moving, though no beat may have been read. On a slow camera many go unseen. */
  moving = false;

  private target: number;
  private nudge = 0;
  private nudgeLeft = 0;
  private gaps: number[] = [];
  private nextHold = 0;
  private waitSince = 0;
  private now = 0;
  /** Something still sounds at the very end that the conductor can hold. */
  private rings: boolean;

  constructor(private score: Score) {
    this.rings = score.parts.some((p) => !['cym', 'bd', 'tri'].includes(p.inst) && p.notes.some((n) => n.d >= 0.9 && n.t + n.d >= score.length - 0.01));
    this.rate = this.target = writtenRate(score, 0);
    this.grid = score.pulse;
  }

  get written(): number { return writtenRate(this.score, this.pos); }

  /** How far ahead the players may look: never past a held note or the end. */
  get limit(): number {
    const h = this.score.holds[this.nextHold];
    return h ? h.end - 1e-4 : this.score.length;
  }

  /** The time until the next beat falls, given the present speed. */
  get untilBeat(): number {
    const from = this.origin();
    const k = Math.floor((this.pos - from) / this.grid + 1e-6) + 1;
    return (from + k * this.grid - this.pos) / Math.max(0.05, this.rate);
  }

  private origin(): number {
    const bar = this.score.bars[barAt(this.score, this.pos)];
    const len = (bar.beats * 4) / bar.unit;
    // a beat longer than the bar is counted from the start of the piece
    return this.grid > len + 1e-6 ? this.score.bars[0].t : bar.t;
  }

  start(now: number): void {
    if (this.state !== 'waiting') return;
    this.now = now;
    this.state = 'playing';
    this.lastBeat = now;
  }

  /** Stops where it is until somebody gives a new first beat, at the written speed. For handing over the baton. */
  rest(): void {
    this.state = 'waiting'; this.waitingAt = null; this.gaps = []; this.nudge = this.nudgeLeft = 0;
    this.grid = this.score.pulse; this.rate = this.target = this.written;
  }

  /** `lost` means beats may have gone unseen since the last one, so the time between says nothing about speed. */
  beat(at: number, now = at, lost = false): void {
    if (this.state === 'ended') return;
    if (this.state === 'waiting') { this.start(now); this.lastBeat = at; this.beats = 1; return; }
    this.beats++;
    const gap = at - this.lastBeat;
    this.lastBeat = at;

    if (this.waitingAt !== null) {
      // the beat after a held note sets the orchestra going again
      if (now - this.waitSince > 0.35) this.release(now);
      return;
    }
    if (this.state === 'holding') {
      this.state = 'playing';
      this.gaps = [];
      this.rate = Math.max(this.rate, this.target * 0.7);
      return;
    }
    if (lost || gap < 0.16 || gap > 3.2) { this.gaps = []; return; }

    this.gaps.push(gap);
    if (this.gaps.length > 3) this.gaps.shift();
    const sorted = [...this.gaps].sort((a, b) => a - b);
    const mid = sorted[sorted.length >> 1];
    this.chooseGrid(mid);

    const w = this.written;
    const asked = this.grid / mid;
    const free = this.mode === 'maestro' ? 1 : 0.86;
    const ratio = Math.min(2, Math.max(0.42, Math.pow(asked / w, free)));
    this.target = w * ratio;

    // lean toward the conductor's beat over the next half beat
    const there = this.pos + (at - now) * this.rate;
    const from = this.origin();
    const line = from + Math.round((there - from) / this.grid) * this.grid;
    const err = line - there;
    const pull = this.mode === 'maestro' ? 0.85 : 0.45;
    this.nudgeLeft = Math.min(0.6, mid * 0.7);
    this.nudge = (err * pull) / this.nudgeLeft;
  }

  /** People beat halves, quarters or whole bars. Pick the reading closest to the music. */
  private chooseGrid(gap: number): void {
    const p = this.score.pulse;
    const bar = this.score.bars[barAt(this.score, this.pos)];
    const len = (bar.beats * 4) / bar.unit;
    const options = [...new Set([p / 2, p, p * 2, len])].filter((g) => g >= 0.5 && g <= Math.max(len, p * 2));
    const feel = Math.pow(this.rate, 0.3) * Math.pow(this.written, 0.7);
    const far = (g: number) => Math.abs(Math.log(g / gap / feel)) + (g === p ? 0 : 0.2);
    let best = this.grid, cost = far(this.grid) - 0.1;
    for (const g of options) {
      const c = far(g);
      if (c < cost) { cost = c; best = g; }
    }
    this.grid = best;
  }

  private release(now: number): void {
    this.waitingAt = null;
    this.now = now;
    this.gaps = [];
    if (this.nextHold < this.score.holds.length) {
      this.pos = this.score.holds[this.nextHold].end;
      while (this.nextHold < this.score.holds.length && this.score.holds[this.nextHold].end <= this.pos + 1e-3) this.nextHold++;
      this.rate = this.target = Math.max(this.rate, this.written * 0.8);
      this.state = 'playing';
      // the held note was the last one: there is nothing left to wait for
      if (this.pos >= this.score.length - 0.01) this.state = 'ended';
    } else this.state = 'ended';
  }

  /** The conductor closed the sound: end a held note at once. */
  cutoff(now: number): boolean {
    if (this.waitingAt === null || now - this.waitSince < 0.35) return false;
    this.release(now);
    return true;
  }

  update(now: number): void {
    const dt = Math.min(0.25, Math.max(0, now - this.now));
    this.now = now;
    if (this.state !== 'playing' && this.state !== 'holding') return;

    if (this.waitingAt !== null) {
      const last = this.nextHold >= this.score.holds.length;
      const patience = last ? (this.rings ? 3.2 : 0.1) : this.mode === 'guided' ? 1.9 : 9;
      if (now - this.waitSince > patience) this.release(now);
      return;
    }

    const usual = this.grid / Math.max(0.05, this.target);
    const quiet = now - this.lastBeat;
    const grace = this.mode === 'guided' ? Math.max(3.4 * usual, 2.4) : Math.max(1.7 * usual, 0.9);
    // no beats, but the arms still go: the camera missed them, so the orchestra plays on
    if (quiet > grace && !(this.moving && this.mode === 'guided' && this.state === 'playing')) {
      // nobody is beating: slow down, then wait
      this.rate *= Math.exp(-dt * 1.5);
      if (this.rate < this.written * 0.3) { this.state = 'holding'; this.rate = this.written * 0.3; }
    } else if (this.state === 'playing') {
      this.rate += (this.target - this.rate) * (1 - Math.exp(-dt / 0.22));
    }
    if (this.state === 'holding') return;

    // follow written changes of speed even when the beat is steady
    let step = this.rate * dt;
    if (this.nudgeLeft > 0) {
      const use = Math.min(dt, this.nudgeLeft);
      step += this.nudge * use;
      this.nudgeLeft -= use;
    }
    const before = this.written;
    this.pos += Math.max(0, step);
    const after = this.written;
    if (after !== before) this.target *= after / before;

    if (this.pos >= this.limit) {
      this.pos = this.limit;
      this.waitingAt = this.pos;
      this.waitSince = now;
    }
  }

}
