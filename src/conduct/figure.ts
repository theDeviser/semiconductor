import type { Frame, Score } from '../types';
import type { Follower } from './follower';
import { writtenLevel } from '../score';

const AIM = { 'high strings': -0.95, 'low strings': 0.95, woodwinds: 0, brass: 0.35, percussion: 0, harp: -0.95 } as const;

/**
 * A conductor made of maths. It beats time, grows with the music and turns to
 * whoever is about to play. Used for "let it play" and for the tests.
 */
export class AutoConductor {
  private phase = 0;
  private level = 0.4;
  private aim = 0;
  private began = -1;
  private last = 0;
  /** Seconds a real camera would be late. The figure moves early by the same amount. */
  constructor(private score: Score, private follower: Follower, private speed = 1, private wobble = 0) {}

  frame(t: number): Frame {
    if (this.began < 0) { this.began = t; this.last = t; }
    const dt = t - this.last;
    this.last = t;
    const since = t - this.began;
    const pos = this.follower.pos;
    const f = this.follower;
    this.level += (writtenLevel(this.score, pos, this.score.pulse * 2) - this.level) * (1 - Math.exp(-dt / 0.5));
    const cue = this.score.cues.find((c) => c.t > pos - this.score.pulse * 2 && c.t < pos + this.score.pulse * 2);
    const goal = cue && this.level < 0.8 ? AIM[cue.group] * 0.9 : 0;
    this.aim += (goal - this.aim) * (1 - Math.exp(-dt / 0.35));

    let y: number, x = 0.62;
    if (since < 1.5) {
      y = -0.9 + Math.min(1, since / 0.7) * 1.35; // raise and wait
      this.phase = 0;
    } else if (f.state === 'ended') {
      y = -1.2;
    } else if (f.waitingAt !== null && f.waitingAt < this.score.length - 1e-3) {
      y = 0.5; // hold
      this.phase = 0;
    } else {
      const bpm = (f.written * this.speed) / this.score.pulse;
      this.phase += dt * bpm * (1 + this.wobble * Math.sin(t * 0.9));
      const p = this.phase % 1;
      const size = 0.35 + 1.15 * this.level;
      const mid = -0.25 + 0.55 * this.level;
      // fall to the beat, bounce, float back up
      const fall = p > 0.5 ? (p - 0.5) / 0.5 : 0;
      y = p < 0.5 ? mid - size / 2 + size * Math.sin((p / 0.5) * (Math.PI / 2)) : mid + size / 2 - size * fall * fall;
      const beat = Math.floor(this.phase) % Math.max(1, this.score.inbar);
      x += Math.sin(p * Math.PI) * (beat % 2 ? 0.28 : -0.18);
    }
    return {
      t,
      right: { x: x + this.aim * 1.1, y, seen: true },
      left: { x: -0.62 + this.aim * 1.1, y: y * 0.72 + 0.05, seen: true },
      crouch: 0,
      lean: this.aim * 0.15,
    };
  }
}
