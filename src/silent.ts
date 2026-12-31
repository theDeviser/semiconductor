import { AutoConductor } from './conduct/figure';
import type { Follower } from './conduct/follower';
import { writtenLevel, writtenRate } from './score';
import type { Stage } from './stage/stage';
import type { Frame, Score } from './types';

/**
 * Plays a piece without a sound, for the picture behind the title. A page may not make a noise before
 * somebody touches it, and the sounds aren't loaded yet either. The light is the same as in a real performance.
 */
export class Silent {
  private pos: number; private next: number[]; private t = 0; private auto: AutoConductor; private begin: number; private end: number; private beat = 0;
  private f: { pos: number; state: 'playing'; waitingAt: null; written: number };
  level = 0.6;
  constructor(readonly score: Score) {
    // the fullest minute of the piece
    let best = -1; this.begin = 0; const span = writtenRate(score, 0) * 60;
    for (const b of score.bars) { const w = writtenLevel(score, b.t, span) * score.parts.reduce((n, p) => n + (p.notes.some((x) => x.t >= b.t && x.t < b.t + span / 3) ? 1 : 0), 0); if (w > best && b.t + span * 0.5 < score.length) { best = w; this.begin = b.t; } }
    this.end = Math.min(score.length - 1, this.begin + span * 1.4); this.pos = this.begin;
    this.next = score.parts.map((p) => { const i = p.notes.findIndex((n) => n.t >= this.begin); return i < 0 ? p.notes.length : i; });
    this.f = { pos: this.pos, state: 'playing', waitingAt: null, written: writtenRate(score, this.pos) };
    this.auto = new AutoConductor(score, this.f as unknown as Follower);
    for (let i = 0; i < 100; i++) this.auto.frame((this.t += 0.02)); // arms already moving when the lights come up
  }
  get over(): boolean { return this.pos >= this.end; }
  step(dt: number, stage: Stage): Frame {
    this.t += dt; const rate = writtenRate(this.score, this.pos); this.pos += rate * dt; this.f.pos = this.pos; this.f.written = rate;
    this.level += (writtenLevel(this.score, this.pos, this.score.pulse * 2) - this.level) * (1 - Math.exp(-dt * 2));
    this.score.parts.forEach((p, k) => {
      while (this.next[k] < p.notes.length && p.notes[this.next[k]].t <= this.pos) { const n = p.notes[this.next[k]++]; stage.strike({ inst: p.inst, note: n, at: 0, loud: 0.25 + n.v * 0.75, seconds: n.d / rate }, 0); }
    });
    const b = Math.floor(this.pos / this.score.pulse); if (b !== this.beat) { this.beat = b; stage.beat(0.3 + this.level * 0.4); }
    return this.auto.frame(this.t);
  }
}
