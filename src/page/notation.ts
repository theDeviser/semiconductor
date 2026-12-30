import type { Inst, Note, Part, Score } from '../types';

/**
 * Turns notes in time into signs on staves. Sources that were printed music come back as they were;
 * recorded playing comes back as a good guess. Everything is counted in 24ths of a quarter note,
 * which fits both thirty-seconds and triplets.
 */
export const Q = 24;

export interface Head { pitch: number; /** Height on the staff: steps from the C below everything. */ line: number; alter: number; /** Sign to print before it, if any. */ mark: number | null }
export interface Sign { at: number; len: number; heads: Head[]; /** 1 whole, 2 half, 4 quarter, and so on. */ value: number; dots: number; triplet: boolean; tieOut: boolean; tieIn: boolean; stac: boolean; trem: boolean; slurIn: boolean; hold: boolean; bar?: boolean }
export type Clef = 'treble' | 'alto' | 'tenor' | 'bass' | 'drum';
export interface StaffBar { voices: Sign[][] }
export interface Staff { inst: Inst; /** 0 upper, 1 lower, for instruments on two staves. */ half: 0 | 1; name: string; short: string; bars: StaffBar[]; empty: boolean[]; /** Middle pitch of each bar, for the clef. */ mid: number[]; marks: { bar: number; at: number; text: string; dyn: boolean }[] }
export interface Bar { t: number; len: number; beats: number; unit: number; beat: number }
export interface Sheet { bars: Bar[]; staves: Staff[]; fifths: number; minor: boolean; holds: Set<number>; guessed: boolean }

/** Top to bottom, as in every printed orchestral score. */
export const ORDER: Inst[] = ['picc', 'fl', 'ob', 'cl', 'bn', 'hn', 'tpt', 'tbn', 'tba', 'timp', 'tri', 'cym', 'bd', 'harp', 'hpsi', 'svn', 'vn1', 'vn2', 'va', 'vc', 'db'];
export const LABEL: Record<Inst, [string, string]> = {
  picc: ['Piccolo', 'Picc.'], fl: ['Flutes', 'Fl.'], ob: ['Oboes', 'Ob.'], cl: ['Clarinets', 'Cl.'], bn: ['Bassoons', 'Bsn.'], hn: ['Horns', 'Hn.'], tpt: ['Trumpets', 'Tpt.'], tbn: ['Trombones', 'Tbn.'], tba: ['Tuba', 'Tba.'],
  timp: ['Timpani', 'Timp.'], tri: ['Triangle', 'Tri.'], cym: ['Cymbals', 'Cym.'], bd: ['Bass drum', 'B. D.'], harp: ['Harp', 'Hp.'], hpsi: ['Harpsichord', 'Hpsd.'],
  svn: ['Solo violin', 'Solo'], vn1: ['Violin I', 'Vln. I'], vn2: ['Violin II', 'Vln. II'], va: ['Viola', 'Vla.'], vc: ['Cello', 'Vc.'], db: ['Double bass', 'Db.'],
};
const DRUMS = new Set<Inst>(['tri', 'cym', 'bd']), TWO = new Set<Inst>(['harp', 'hpsi']);

/** Nearest place on the grid. Plain places win over odd ones when it is close. */
const SPOTS: [number, number][] = [[0, 0], [12, 0.3], [6, 0.5], [18, 0.5], [8, 0.7], [16, 0.7], [3, 1], [9, 1], [15, 1], [21, 1], [4, 1.1], [20, 1.1], [24, 0]];
export function snap(quarters: number): number {
  const x = quarters * Q, base = Math.floor(x / Q + 1e-6) * Q, f = x - base; let best = 0, cost = 1e9;
  for (const [p, w] of SPOTS) { const c = Math.abs(f - p) + w * 0.6; if (c < cost) { cost = c; best = p; } }
  return base + best;
}

const STEPS = [0, 2, 4, 5, 7, 9, 11], LETTER = [3, 0, 4, 1, 5, 2, 6]; // fifths from F: F C G D A E B
/** Spells a pitch the way the key would: twelve names around it, leaning to the sharps in minor. */
export function spell(pitch: number, fifths: number, minor: boolean): { line: number; alter: number } {
  const low = fifths - 5 + (minor ? 3 : 0), pc = ((pitch % 12) + 12) % 12;
  let tpc = (pc * 7) % 12; while (tpc < low) tpc += 12; while (tpc >= low + 12) tpc -= 12; // C is 0, G is 1, F is -1
  const step = LETTER[(((tpc + 1) % 7) + 7) % 7], alter = Math.floor((tpc + 1) / 7);
  return { line: Math.round((pitch - alter - STEPS[step]) / 12) * 7 + step, alter };
}
const SHARPS = [3, 0, 4, 1, 5, 2, 6];
/** What the key signature does to each of the seven letters. */
export function signature(fifths: number): number[] {
  const a = [0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < Math.abs(fifths); i++) a[fifths > 0 ? SHARPS[i % 7] : SHARPS[6 - (i % 7)]] += Math.sign(fifths); return a;
}

const VALUES: [number, number, number, boolean][] = [[96, 1, 0, false], [72, 2, 1, false], [48, 2, 0, false], [36, 4, 1, false], [24, 4, 0, false], [18, 8, 1, false], [16, 4, 0, true], [12, 8, 0, false], [9, 16, 1, false], [8, 8, 0, true], [6, 16, 0, false], [4, 16, 0, true], [3, 32, 0, false], [2, 32, 0, true], [1, 32, 0, true]];

/** Cuts a length into written values that show where the beats are. */
export function pieces(at: number, len: number, beat: number, rest: boolean): [number, (typeof VALUES)[0]][] {
  const out: [number, (typeof VALUES)[0]][] = [];
  while (len > 0) {
    const off = at % beat; let room = len;
    if (off && off + len > beat) {
      const syncopated = !rest && beat === Q && off === Q / 2 && len >= Q && (at % (2 * beat)) + Q <= 2 * beat;
      room = syncopated ? Math.min(len, Q) : beat - off;
    } else if (rest && len > beat && at % (2 * beat)) room = beat;
    // a triplet's leftovers belong to their own beat
    if (!off && room > Q && room % 3 && room % Q) room = Math.floor(room / Q) * Q;
    const odd = room % 3 !== 0 || at % 3 !== 0;
    const v = VALUES.find(([n, , , tri]) => n <= room && (room >= Q && !odd ? !tri : odd ? tri || n >= Q : !tri)) ?? VALUES[VALUES.length - 1];
    out.push([at, v]); at += v[0]; len -= v[0];
  }
  return out;
}

interface Event { a: number; b: number; notes: Note[] }

/** Notes that start together are a chord, and a chord lasts until the next one begins. */
function events(notes: Note[], end: number, guessed: boolean): Event[] {
  const out: Event[] = [];
  for (const n of notes) {
    const a = snap(n.t), b = Math.max(a + 3, snap(n.t + n.d)), last = out[out.length - 1];
    if (last && last.a === a) { last.b = Math.max(last.b, b); if (!last.notes.some((x) => x.pitch === n.pitch)) last.notes.push(n); } else out.push({ a, b, notes: [n] });
  }
  out.forEach((e, i) => {
    const next = out[i + 1]?.a ?? end; if (e.b > next) { e.b = next; return; }
    // played short and written long: a dot says it better than a crowd of rests
    if (guessed && next - e.a <= Q && e.b - e.a <= (next - e.a) * 0.62) { e.b = next; e.notes = e.notes.map((n) => (n.art === 'sus' ? { ...n, art: 'stac' as const } : n)); return; }
    // the little silence at the end of a played note is not a rest
    if (next - e.b <= Math.min(9, (next - e.a) * 0.36)) e.b = next;
    else { const g = e.b - e.a, tidy = [6, 12, 24, 36, 48, 72, 96].find((v) => v >= g && v <= next - e.a && v - g <= Math.max(3, g * 0.3)); if (tidy) e.b = e.a + tidy; }
  });
  return out;
}

function voiceBars(notes: Note[], bars: Bar[], fifths: number, minor: boolean, drum: boolean, holds: Set<number>, guessed: boolean): Sign[][] {
  const end = bars[bars.length - 1].t + bars[bars.length - 1].len, out: Sign[][] = bars.map(() => []), ev = events(notes, end, guessed);
  let k = 0, carry: Event | null = null;
  bars.forEach((bar, bi) => {
    const stop = bar.t + bar.len, put = (a: number, b: number, e: Event | null, tieIn: boolean) => {
      const cut = pieces(a - bar.t, b - a, bar.beat, !e);
      cut.forEach(([at, [len, value, dots, triplet]], i) => {
        const first = !i && !tieIn;
        out[bi].push({ at, len, value, dots, triplet, heads: e ? e.notes.map((n) => ({ pitch: n.pitch, ...(drum ? { line: 34, alter: 0 } : spell(n.pitch, fifths, minor)), mark: null })).sort((x, y) => x.line - y.line) : [], tieIn: !!e && !first, tieOut: !!e && (i < cut.length - 1 || e.b > b), stac: !!e && first && e.notes[0].art === 'stac', trem: !!e && e.notes[0].art === 'trem', slurIn: !guessed && !!e && (first ? e.notes.some((n) => n.slur) : false), hold: !!e && !i && (holds.has(bar.t + at)) });
      });
    };
    let at = bar.t;
    if (carry) { const b = Math.min(carry.b, stop); put(at, b, carry, true); at = b; if (carry.b <= stop) carry = null; }
    while (k < ev.length && ev[k].a < stop) {
      const e = ev[k++]; if (e.a < at) { if (e.b <= at) continue; e.a = at; }
      if (e.a > at) put(at, e.a, null, false);
      const b = Math.min(e.b, stop); put(e.a, b, e, false); at = b;
      if (e.b > stop) carry = e;
    }
    if (at < stop) { if (at === bar.t) out[bi].push(barRest(bar)); else put(at, stop, null, false); }
  });
  return out;
}
const barRest = (b: Bar): Sign => ({ at: 0, len: b.len, value: 1, dots: 0, triplet: false, heads: [], tieIn: false, tieOut: false, stac: false, trem: false, slurIn: false, hold: false, bar: true });

const LEVELS: [number, string][] = [[0.13, 'ppp'], [0.27, 'pp'], [0.38, 'p'], [0.5, 'mp'], [0.61, 'mf'], [0.75, 'f'], [0.9, 'ff'], [1.06, 'fff']];
const dynOf = (v: number) => LEVELS.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a))[1];

/** Prints accidentals: only where the key and the bar so far don't already say it. */
function marks(voices: Sign[][], sig: number[]): void {
  const now = new Map<number, number>();
  for (const s of voices.flat().sort((a, b) => a.at - b.at)) for (const h of s.heads) {
    const was = now.get(h.line) ?? sig[((h.line % 7) + 7) % 7];
    if (h.alter !== was && !s.tieIn) h.mark = h.alter;
    if (!s.tieIn) now.set(h.line, h.alter);
  }
}

/** @param guessed the notes come from MIDI, which knows nothing about slurs */
export function write(score: Score, shift: number, guessed: boolean): Sheet {
  const TON: Record<string, number> = { C: 0, D: 2, E: 4, F: -1, G: 1, A: 3, B: 5 };
  let fifths = TON[score.tonic[0]] + (/[♯#]/.test(score.tonic) ? 7 : /[♭b]/.test(score.tonic.slice(1)) ? -7 : 0) - (score.mode === 'minor' ? 3 : 0) + shift * 7;
  // out of the many names a moved key could have, take the one with the fewest signs
  fifths = ((((fifths + 5) % 12) + 12) % 12) - 5;
  const minor = score.mode === 'minor', sig = signature(fifths), total = Math.max(3, snap(score.length));
  const bars: Bar[] = score.bars.map((b, i) => { const t = snap(b.t), full = Math.round((b.beats * 4 * Q) / b.unit), next = score.bars[i + 1] ? snap(score.bars[i + 1].t) : t + full; return { t, len: Math.max(6, next - t), beats: b.beats, unit: b.unit, beat: b.unit >= 8 && b.beats % 3 === 0 ? (12 / b.unit) * Q : b.unit >= 8 ? (4 / b.unit) * Q * (b.beats % 2 ? b.beats : 2) : Q }; }).filter((b) => b.t < total);
  const holds = new Set(score.holds.map((h) => snap(h.t)));
  const staves: Staff[] = [];
  for (const inst of ORDER) {
    const part: Part | undefined = score.parts.find((p) => p.inst === inst); if (!part) continue;
    const drum = DRUMS.has(inst), notes = drum ? part.notes : part.notes.map((n) => ({ ...n, pitch: n.pitch + shift }));
    for (const half of (TWO.has(inst) ? [0, 1] : [0]) as (0 | 1)[]) {
      const mine = TWO.has(inst) ? notes.filter((n) => (n.pitch >= 60) === (half === 0)) : notes;
      const a = mine.filter((n) => n.desk === 9 || !(n.desk & 1)), b = mine.filter((n) => n.desk === 9 || n.desk & 1), split = b.some((n) => n.desk !== 9) && a.some((n) => n.desk !== 9);
      const A = voiceBars(split ? a : mine, bars, fifths, minor, drum, holds, guessed), B = split ? voiceBars(b, bars, fifths, minor, drum, holds, guessed) : null;
      const out = bars.map((_, i): StaffBar => {
        let voices = [A[i]];
        if (B) {
          const same = A[i].length === B[i].length && A[i].every((s, k) => s.at === B[i][k].at && s.len === B[i][k].len && !s.heads.length === !B[i][k].heads.length);
          const quiet = (v: Sign[]) => v.every((s) => !s.heads.length);
          if (same) voices = [A[i].map((s, k) => ({ ...s, heads: [...s.heads, ...B[i][k].heads.filter((h) => !s.heads.some((x) => x.line === h.line && x.alter === h.alter))].map((h) => ({ ...h })).sort((x, y) => x.line - y.line) }))];
          else if (quiet(B[i])) voices = [A[i]]; else if (quiet(A[i])) voices = [B[i]]; else voices = [A[i], B[i]];
        }
        if (!drum) marks(voices, sig);
        return { voices };
      });
      const empty = out.map((x) => x.voices.every((v) => v.every((s) => !s.heads.length)));
      const staff: Staff = { inst, half, name: LABEL[inst][0], short: LABEL[inst][1], bars: out, empty, mid: out.map((x) => { const p = x.voices.flat().flatMap((s) => s.heads.map((h) => h.pitch)).sort((c, d) => c - d); return p.length ? p[p.length >> 1] : NaN; }), marks: [] };
      staves.push(staff);
      if (half === 1) continue;
      // loudness as words, only when it has really changed
      let said = '', plucked = false, bi = 0;
      notes.forEach((n, i) => {
        const at = snap(n.t); while (bi < bars.length - 1 && bars[bi + 1].t <= at) bi++;
        const say = (text: string, dyn: boolean) => staff.marks.push({ bar: bi, at: at - bars[bi].t, text, dyn });
        if ((n.art === 'pizz') !== plucked && n.art !== 'stac') { plucked = n.art === 'pizz'; say(plucked ? 'pizz.' : 'arco', false); }
        const d = dynOf(n.v); if (d === said) return;
        const ahead = notes.slice(i, i + 5); if (said && !ahead.every((x) => dynOf(x.v) === d)) return;
        said = d; say(d, true);
      });
    }
  }
  return { bars, staves, fifths, minor, holds, guessed };
}
