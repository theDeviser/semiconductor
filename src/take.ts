import type { Follower } from './conduct/follower';
import { calls } from './company';
import type { Entry } from './company';
import type { Frame, SizeId } from './types';

/** One performance, kept in memory as movements and music, never as pictures. */
export interface Moment { t: number; frame: Frame | null; pos: number; rate: number; limit: number; state: Follower['state']; waitingAt: number | null; level: number; aim: number; pull: number; key: number; size: SizeId; next: number }

export class Take {
  moments: Moment[] = [];
  beats: { t: number; strength: number }[] = [];
  notes = 0;

  keep(m: Moment): void { if (this.moments.length < 60 * 60 * 9) this.moments.push(m); }

  /** Where the music really ends: soon after the last beat. What follows is somebody walking over to press Stop. */
  get end(): number { const m = this.moments[this.moments.length - 1]?.t ?? 0, b = this.beats[this.beats.length - 1]?.t; return b === undefined ? m : Math.min(m, b + 1.5); }
  trim(): void { const end = this.end; while (this.moments.length > 1 && this.moments[this.moments.length - 1].t > end) this.moments.pop(); }

  /** Something kind and true to say about it. */
  summary(written: (pos: number) => number, list: Entry[] | null = null): { line: string; facts: [string, string][]; joy: number } {
    const met = list?.filter((e) => e.near) ?? [], entries: [number, number] | null = met.length > 1 ? [met.filter((e) => e.done).length, met.length] : null;
    const who = [...new Set(met.filter((e) => e.done).map(calls))];
    const on = this.moments.filter((m) => m.state === 'playing' && m.waitingAt === null);
    if (on.length < 60) return { line: 'Short, but it had presence.', facts: [], joy: 0.6 };
    const ratios = on.map((m) => m.rate / written(m.pos)).sort((a, b) => a - b), at = (k: number) => ratios[Math.floor(k * (ratios.length - 1))];
    const mid = at(0.5), lo = at(0.05), hi = at(0.95), levels = on.map((m) => m.level).sort((a, b) => a - b);
    const quiet = levels[Math.floor(levels.length * 0.05)], loud = levels[Math.floor(levels.length * 0.95)], range = loud - quiet;
    const left = on.filter((m) => m.pull > 0.4 && m.aim < 0).length, right = on.filter((m) => m.pull > 0.4 && m.aim > 0).length;
    const lines: [number, string][] = [
      [mid > 1.25 ? 2 : 0, 'The hall got its evening back early. Everyone kept up, just.'],
      [mid < 0.8 ? 2 : 0, 'You let every note have its full say. The cellos are grateful.'],
      [range > 0.55 ? 1.6 : 0, 'From a whisper to the back wall. The house felt all of it.'],
      [range < 0.2 && loud > 0.6 ? 1.5 : 0, 'Loud, and proudly so. The brass would follow you anywhere.'],
      [range < 0.2 && loud < 0.4 ? 1.5 : 0, 'So quiet that nobody dared to cough.'],
      [hi / lo > 1.7 ? 1.4 : 0, 'You bent time like a romantic. The players watched your every move.'],
      [left > on.length * 0.25 ? 1.3 : 0, 'The violins think they are your favourites. They may be right.'],
      [right > on.length * 0.25 ? 1.3 : 0, 'You gave the cellos and basses their moment. They will not forget it.'],
      [entries && entries[1] >= 3 && entries[0] >= entries[1] * 0.75 ? 1.7 : 0, 'You brought them in, and they noticed. Every player likes to be seen.'],
      [1, 'Steady hands, warm sound. They would play for you again.'],
    ];
    const pct = Math.round((mid - 1) * 100);
    return {
      line: lines.sort((a, b) => b[0] - a[0])[0][1],
      facts: [['Beats given', String(this.beats.length)], ...(entries ? [['Sections you brought in', entries[0] === entries[1] ? 'every one that glowed' : who.length ? `the ${who.slice(0, 3).join(', ').replace(/, ([^,]*)$/, ' and $1').replace('the everyone', 'everyone')}` : 'none yet. They glow first'] as [string, string]] : []), ['Notes played', this.notes.toLocaleString()], ['Speed', Math.abs(pct) < 4 ? 'as written' : `${Math.abs(pct)}% ${pct > 0 ? 'faster' : 'slower'} than written`]],
      joy: Math.min(1, 0.72 + range * 0.5),
    };
  }
}

/** Plays a finished performance back to the orchestra as if the conductor were still there. */
export class Encore {
  pos = 0; rate = 1; limit = 0; state: Follower['state'] = 'waiting'; waitingAt: number | null = null; now!: Moment;
  private i = 0; private b = 0; private from: number;
  /** @param from where to begin; just before the first beat if left out. */
  constructor(private take: Take, private t0: number, from?: number) {
    this.from = from ?? Math.max(take.moments[0].t, (take.beats[0]?.t ?? take.moments[0].t) - 1.6);
    while (this.i < take.moments.length - 1 && take.moments[this.i + 1].t <= this.from) this.i++;
    this.now = take.moments[this.i]; this.pos = this.now.pos;
  }
  /** @returns the beats that fell since the last call, or null when it is over. */
  step(clock: number): number[] | null {
    const t = this.from + clock - this.t0, m = this.take.moments;
    while (this.i < m.length - 1 && m[this.i + 1].t <= t) this.i++;
    const c = (this.now = m[this.i]);
    this.rate = c.rate; this.limit = c.limit; this.state = c.state; this.waitingAt = c.waitingAt;
    this.pos = Math.min(c.limit, c.pos + (c.state === 'playing' && c.waitingAt === null ? Math.max(0, Math.min(0.1, t - c.t)) * c.rate : 0));
    const hit: number[] = [];
    while (this.b < this.take.beats.length && this.take.beats[this.b].t <= t) { if (this.take.beats[this.b].t > this.from - 0.1) hit.push(this.take.beats[this.b].strength); this.b++; }
    return t > m[m.length - 1].t ? null : hit;
  }
  get through(): number { return this.i / this.take.moments.length; }
}
