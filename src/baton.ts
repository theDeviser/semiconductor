import type { Moment } from './take';
import type { Score } from './types';
import { writtenRate } from './score';
import { calls } from './company';
import type { Entry } from './company';

/**
 * One piece, passed from friend to friend. Nobody gets a mark out of ten. Everyone goes home with a title of
 * their own, and the lists are about fun, daring and feel. It all stays in this page's memory and is gone when it closes.
 */
export interface Friend { name: string; first: boolean }
export interface Turn extends Friend { from: number; to: number; t0: number; t1: number; fun: number | null; deeds: Deeds | null }
export const MOST = 6;

/** Shares a piece out by time, always changing hands at the start of a bar and never inside a held note. */
export function share(score: Score, n: number): number[] {
  const secs: number[] = [0];
  for (let i = 0; i < score.bars.length; i++) { const a = score.bars[i].t, b = score.bars[i + 1]?.t ?? score.length; secs.push(secs[i] + Math.max(0, b - a) / writtenRate(score, a)); }
  const total = secs[secs.length - 1], cuts = [0];
  for (let k = 1; k < n; k++) {
    let best = -1, off = Infinity;
    for (let i = 1; i < score.bars.length; i++) {
      const t = score.bars[i].t;
      if (t <= cuts[cuts.length - 1] + score.pulse * 4 || score.holds.some((h) => t > h.t - 0.01 && t < h.end + 0.01)) continue;
      const d = Math.abs(secs[i] - (total * k) / n);
      if (d < off) { off = d; best = t; }
    }
    if (best > 0) cuts.push(best);
  }
  return [...cuts, score.length];
}

/** What can be tried. The same ten for everyone. */
export const TRIES = ['hurried them', 'held them back', 'made them whisper', 'made them roar', 'called on the violins', 'called on the cellos', 'left them hanging on a note', 'brought a section in', 'changed the view', 'got down low'] as const;
export type Try = (typeof TRIES)[number];

export interface Deeds {
  tried: Try[]; /** 0..1, how even the beat was. Null if there were too few beats to say. */ steady: number | null; /** Slowest and fastest, in beats a minute. */ slow: number; fast: number;
  quiet: number; loud: number; hush: number; left: number; right: number; hold: number; entries: string[]; pace: number; beats: number;
}

const at = (v: number[], k: number) => v[Math.floor(k * (v.length - 1))] ?? 0;

/** Reads one turn from what was kept of the performance. */
export function deeds(all: Moment[], beats: { t: number }[], score: Score, turn: Pick<Turn, 't0' | 't1' | 'first'>, entries: Entry[] = [], looked = false): Deeds {
  const m = all.filter((x) => x.t >= turn.t0 && x.t <= turn.t1), on = m.filter((x) => x.state === 'playing' && x.waitingAt === null);
  const ratio = on.map((x) => x.rate / writtenRate(score, x.pos)).sort((a, b) => a - b), rate = on.map((x) => (x.rate * 60) / score.pulse).sort((a, b) => a - b), level = m.map((x) => x.level).sort((a, b) => a - b);
  const part = (f: (x: Moment) => boolean) => (m.length ? m.filter(f).length / m.length : 0), secs = Math.max(1, turn.t1 - turn.t0);
  let hold = 0, since = -1;
  for (const x of m) { if (x.state === 'holding' || x.waitingAt !== null) { if (since < 0) since = x.t; hold = Math.max(hold, x.t - since); } else since = -1; }
  // someone doing this for the first time is judged from when they've found their feet
  const mine = beats.filter((b) => b.t >= turn.t0 + (turn.first ? secs * 0.4 : 0) && b.t <= turn.t1).map((b) => b.t), gaps = mine.slice(1).map((t, i) => t - mine[i]).filter((g) => g < 3);
  const off = gaps.slice(1).map((g, i) => Math.abs(g - gaps[i]) / ((g + gaps[i]) / 2)).sort((a, b) => a - b);
  const from = m[0]?.pos ?? 0, to = m[m.length - 1]?.pos ?? 0, brought = entries.filter((e) => e.done && e.t >= from && e.t <= to + 0.1);
  const d: Deeds = {
    tried: [], steady: off.length >= 4 ? Math.max(0, 1 - at(off, 0.5) * 2.5) : null, slow: Math.round(at(rate, 0.05)), fast: Math.round(at(rate, 0.95)),
    quiet: at(level, 0.05), loud: at(level, 0.95), hush: part((x) => x.level < 0.3), left: part((x) => x.pull > 0.4 && x.aim < -0.3), right: part((x) => x.pull > 0.4 && x.aim > 0.3), hold, entries: [...new Set(brought.map(calls))], pace: at(ratio, 0.5), beats: beats.filter((b) => b.t >= turn.t0 && b.t <= turn.t1).length,
  };
  const has: Record<Try, boolean> = {
    'hurried them': at(ratio, 0.95) > 1.18, 'held them back': at(ratio, 0.08) < 0.84 && on.length > 0, 'made them whisper': d.quiet < 0.26 && m.length > 0, 'made them roar': d.loud > 0.76, 'called on the violins': d.left * secs > 0.8, 'called on the cellos': d.right * secs > 0.8,
    'left them hanging on a note': hold > 0.8, 'brought a section in': brought.length > 0, 'changed the view': looked, 'got down low': m.some((x) => (x.frame?.crouch ?? 0) > 0.45),
  };
  d.tried = TRIES.filter((k) => has[k]);
  return d;
}

export interface Prize { title: string; why: string }
/** Every title there is, how strongly someone has earned it, and what they did for it. */
const PRIZES: { title: string; earned(d: Deeds): number; why(d: Deeds): string }[] = [
  { title: 'The Time Bender', earned: (d) => (d.fast / Math.max(1, d.slow) - 1.15) * 1.6, why: (d) => `Took them from ${d.slow} to ${d.fast} beats a minute, and they went along with it.` },
  { title: 'The Thunderstorm', earned: (d) => (d.loud - 0.62) * 2.6, why: () => 'The back row felt that one in their chairs.' },
  { title: 'The Whisperer', earned: (d) => d.hush * 1.25, why: () => 'So soft that nobody dared to unwrap a sweet.' },
  { title: 'The Heartbeat', earned: (d) => ((d.steady ?? 0) - 0.55) * 1.9, why: () => 'You could set a clock by those hands.' },
  { title: 'The Explorer', earned: (d) => (d.tried.length - 3) * 0.16, why: (d) => `Tried ${d.tried.length} of the ten things you can do, just to see what happened.` },
  { title: 'The Violins’ Favourite', earned: (d) => d.left * 2.4, why: () => 'Kept turning to the left. The violins will be impossible for days.' },
  { title: 'The Cellos’ Friend', earned: (d) => d.right * 2.4, why: () => 'Gave the low strings their moment. They won’t forget it.' },
  { title: 'The Cliffhanger', earned: (d) => Math.min(1, (d.hold - 0.8) / 3.5), why: (d) => `Kept a whole orchestra waiting for ${Math.max(1, Math.round(d.hold))} ${Math.round(d.hold) > 1 ? 'seconds' : 'second'}.` },
  { title: 'The Host', earned: (d) => d.entries.length * 0.45, why: (d) => `Welcomed in ${d.entries[0] === 'everyone' ? 'everyone' : `the ${d.entries[0]}`} at just the right moment.` },
  { title: 'The Whirlwind', earned: (d) => (d.pace - 1.12) * 2.2, why: () => 'The flutes would like a word, once they can breathe.' },
  { title: 'The Slow Burner', earned: (d) => (0.86 - d.pace) * 3, why: () => 'Let every note have its full say.' },
  { title: 'The Natural', earned: (d) => 0.34 - Math.abs(d.pace - 1) * 1.5, why: () => 'Played it just as it’s written, as if that were easy.' },
  { title: 'The Poet', earned: () => 0.02, why: () => 'Did it their own way, and it was music.' },
  { title: 'The Dreamer', earned: () => 0.015, why: () => 'Somewhere else for a moment, and took the orchestra along.' },
  { title: 'The Showstopper', earned: () => 0.01, why: () => 'People stopped talking to watch.' },
  { title: 'The Mystery', earned: () => 0.005, why: () => 'Nobody is quite sure what happened, and everyone liked it.' },
  { title: 'The Guest of Honour', earned: () => 0.004, why: () => 'The evening wouldn’t have been the same.' },
  { title: 'The Last Word', earned: () => 0.003, why: () => 'And what a last word.' },
];

/** One title each, and never the same one twice. The clearest cases are settled first. */
export function prizes(all: Deeds[]): Prize[] {
  const out: (Prize | null)[] = all.map(() => null), left = new Set(PRIZES.keys());
  const claims = all.flatMap((d, i) => PRIZES.map((p, k) => {
    const mine = p.earned(d), rest = all.filter((_, j) => j !== i).map((o) => p.earned(o)), next = rest.length ? Math.max(...rest) : 0;
    return { i, k, mine, claim: mine + 0.6 * Math.max(-0.5, Math.min(0.5, mine - next)) };
  })).filter((c) => c.mine > 0).sort((a, b) => b.claim - a.claim);
  for (const c of claims) if (!out[c.i] && left.has(c.k)) { left.delete(c.k); out[c.i] = { title: PRIZES[c.k].title, why: PRIZES[c.k].why(all[c.i]) }; }
  return out.map((p, i) => p ?? { title: PRIZES[PRIZES.length - 1].title, why: PRIZES[PRIZES.length - 1].why(all[i]) });
}

export const FUN = ['Not my thing', 'It was all right', 'Good fun', 'Loved it', 'Again, now'] as const;
export interface List { head: string; note: string; rows: { name: string; said: string; first: boolean }[] }

/** Four ways to look at the evening. Ties stay ties, in the order people played. */
export function lists(turns: Turn[], hired: number[]): List[] {
  const rows = (score: (t: Turn, i: number) => number | null, said: (t: Turn, i: number) => string) =>
    turns.map((t, i) => ({ t, i, v: score(t, i) })).filter((x) => x.v !== null).sort((a, b) => b.v! - a.v! || a.i - b.i).map((x) => ({ name: x.t.name, said: said(x.t, x.i), first: x.t.first }));
  const votes = (i: number) => hired.filter((h) => h === i).length;
  return [
    { head: 'Had the most fun', note: 'In their own words.', rows: rows((t) => t.fun, (t) => FUN[t.fun!]) },
    { head: 'Tried the most', note: 'Out of ten things you can do up there.', rows: rows((t) => t.deeds?.tried.length ?? null, (t) => `${t.deeds!.tried.length} of 10`) },
    { head: 'Steadiest hands', note: turns.some((t) => t.first) ? 'First timers count from when they found their feet.' : 'How even the beat was.', rows: rows((t) => t.deeds?.steady ?? null, (t) => (t.deeds!.steady! > 0.82 ? 'like a clock' : t.deeds!.steady! > 0.6 ? 'steady' : t.deeds!.steady! > 0.35 ? 'free' : 'gloriously free')) },
    { head: 'The room’s choice', note: 'Who the orchestra should hire.', rows: rows((_, i) => votes(i) || null, (_, i) => (votes(i) === 1 ? 'one vote' : `${votes(i)} votes`)) },
  ].filter((l) => l.rows.length);
}

/** "Asha, Vikram and Mei" */
export const together = (names: string[]): string => (names.length < 2 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
