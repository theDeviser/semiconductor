import { GROUP, NAME } from './types';
import type { Group, Inst, Score } from './types';
import type { Reading } from './conduct/gestures';

/** Where each family sits, as you reach for it: -1 left, 1 right, 0 straight ahead. */
export const SIDE: Record<Group, -1 | 0 | 1> = { 'high strings': -1, harp: -1, 'low strings': 1, woodwinds: 0, brass: 0, percussion: 0 };

export interface Entry { t: number; groups: Group[]; insts: Inst[]; done: boolean; near: boolean }

/** Entries worth a gesture. Sections glow before they come in, and notice when you bring them in. */
export class Entries {
  readonly list: Entry[] = [];
  given = 0; offered = 0;
  private i = 0;

  constructor(private score: Score) {
    for (const c of score.cues) {
      const last = this.list[this.list.length - 1];
      // together, or close enough to be one gesture
      if (last && c.t - last.t < score.pulse * 1.5) { if (!last.groups.includes(c.group)) last.groups.push(c.group); continue; }
      if (last && c.t - last.t < score.pulse * 6) continue; // nobody can point at everyone
      if (c.t < score.pulse * 8) continue; // you have only just begun
      this.list.push({ t: c.t, groups: [c.group], insts: [], done: false, near: false });
    }
    for (const e of this.list) e.insts = score.parts.filter((p) => e.groups.includes(GROUP[p.inst]) && p.notes.some((n) => n.t >= e.t - 0.01 && n.t < e.t + score.pulse * 2)).map((p) => p.inst);
  }

  /** The entry that is close, and how brightly its players should glow, 0..1. */
  coming(pos: number, rate = 0): { entry: Entry; glow: number } | null {
    const p = this.score.pulse;
    while (this.i < this.list.length && pos > this.list[this.i].t + p * 0.75) this.i++;
    const e = this.list[this.i]; if (!e) return null;
    const left = (e.t - pos) / p; // in beats
    // about three beats of warning, and never less than two and a half seconds
    const ahead = Math.min(8, Math.max(3.2, (2.5 * rate) / p));
    if (left > ahead) return null;
    if (!e.near) { e.near = true; this.offered++; }
    return { entry: e, glow: Math.min(1, (ahead - left) / 1.4) * (left > 0 ? 1 : 1 + left / 0.75) };
  }

  /**
   * Did the conductor bring them in? Reach to their side, or give the middle a clear beat.
   * @returns the entry, once, at the moment it lands
   */
  answer(pos: number, r: Pick<Reading, 'level' | 'aim' | 'pull'>, beat: boolean): Entry | null {
    const e = this.list[this.i], p = this.score.pulse;
    if (!e || e.done || pos < e.t - p * 1.6 || pos > e.t + p * 0.6) return null;
    const ok = e.groups.some((g) => { const s = SIDE[g]; return s ? r.aim * s > 0.22 && r.pull > 0.2 : beat && r.level > 0.42 && r.pull < 0.75; });
    if (!ok) return null;
    e.done = true; this.given++;
    return e;
  }
}

/** Is anyone in this family playing around here? Lets a hint be true. */
export function sounding(score: Score, groups: Group[], from: number, to: number): boolean {
  return score.parts.some((p) => groups.includes(GROUP[p.inst]) && p.notes.some((n) => n.t < to && n.t + n.d > from));
}

/** What the players call a family, for a line on screen. */
export const calls = (e: Entry): string => (e.groups.length > 2 ? 'everyone' : e.insts.length === 1 ? NAME[e.insts[0]] : { 'high strings': 'violins', 'low strings': 'cellos', woodwinds: 'woodwinds', brass: 'brass', percussion: 'percussion', harp: 'harp' }[e.groups[0]]);
export const upper = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());

export type Feeling = { kind: 'grumble' | 'forgive' | 'beam'; why: 'fast' | 'slow' | 'steady' };

/**
 * How the players feel about the evening. They put up with a lot: one mad dash is fun.
 * They only mutter when it keeps happening, and they forgive at the first kind bar.
 */
export class Temper {
  private odd = 0; private times = 0; private calm = 0; private even = 0; private sore: 'fast' | 'slow' | null = null; private smiled = -99;
  constructor(private patience = 2.6) {}

  /** @param ratio how fast compared to the page @param steady how even the beat is, 0..1 */
  update(dt: number, ratio: number, steady: number, t: number): Feeling | null {
    const why = ratio > 1.5 ? 'fast' : ratio < 0.62 ? 'slow' : null;
    if (why) {
      this.calm = this.even = 0; const was = this.odd; this.odd += dt;
      if (was < this.patience && this.odd >= this.patience && ++this.times >= 2 && !this.sore && t > 14) { this.sore = why; this.times = 0; return { kind: 'grumble', why }; }
      // one very long dash counts as several
      if (this.odd > this.patience * 4) this.odd = 0;
      return null;
    }
    this.calm += dt;
    if (this.calm > 0.8) this.odd = 0;
    if (this.sore && this.calm > 3.2 && ratio > 0.78 && ratio < 1.28) { const w = this.sore; this.sore = null; return { kind: 'forgive', why: w }; }
    this.even = steady > 0.8 ? this.even + dt : Math.max(0, this.even - dt * 2);
    if (this.even > 14 && t - this.smiled > 55 && !this.sore) { this.even = 0; this.smiled = t; return { kind: 'beam', why: 'steady' }; }
    return null;
  }
}

/** Lines are said once each. When they run out, the players simply play. */
export class Lines {
  private left: Record<string, string[]>;
  constructor(has: (i: Inst) => boolean, private roll: () => number = Math.random) {
    const w = (i: Inst, s: string): string[] => (has(i) ? [s] : []);
    this.left = {
      grumble_fast: [...w('fl', 'The flutes would like to breathe.'), ...w('vn2', 'The second violins have asked about the speed limit.'), ...w('bn', 'The bassoon has lost a page. Possibly two.'), ...w('va', 'The violas are keeping up. They want that written down.')],
      grumble_slow: [...w('hn', 'The horns have started a crossword.'), ...w('vc', 'Somewhere at the back, a cellist is ordering dinner.'), ...w('timp', 'The timpanist is wondering whether to sit down.'), ...w('db', 'The basses have never been this relaxed.')],
      forgive_fast: ['There. Everybody breathes.', 'Lovely. The page has been found.', 'All is forgiven. It was quite exciting.'],
      forgive_slow: ['And they’re awake again.', 'Ah, there’s the tune.', 'Dinner can wait.'],
      beam_steady: [...w('va', 'The violas are smiling. That’s rare.'), ...w('ob', 'The oboe just nodded at you.'), ...w('vn1', 'The first violins like you.'), ...w('vc', 'The cellos have stopped looking at the page.'), 'They’d follow you anywhere.'],
      hold: ['They’re holding for you.', 'Every eye is on you.', 'Whenever you’re ready, maestro.', 'Nobody is breathing. In a good way.'],
      brought: ['Right with you.', 'Just like that.', 'They saw you.', 'Perfectly together.'],
    };
  }
  pick(key: string): string | null { const l = this.left[key]; return l?.length ? l.splice(Math.floor(this.roll() * l.length) % l.length, 1)[0] : null; }
}
