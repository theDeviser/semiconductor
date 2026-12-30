import { GROUP } from '../types';
import type { Group, Inst, Note, Part, Score } from '../types';
import type { RawNote, RawPart, Tune } from './tune';

/** What a part from the file becomes: one of our instruments, a whole family sharing it, everybody, or nobody. */
export type Role = Inst | 'strings' | 'winds' | 'brass' | 'drums' | 'all' | 'none';

const NAMES: [RegExp, Role][] = [
  [/piccolo|ottavino|flautino/, 'picc'], [/fl(u|û|ö|a)|\bfl\b|recorder|blockfl/, 'fl'], [/english horn|cor anglais|englischhorn|corno inglese/, 'ob'], [/oboe|haut|\bob\b/, 'ob'],
  [/clar|klar|\bcl\b/, 'cl'], [/sax/, 'cl'], [/bassoon|basson|fagott|\bbn\b|\bfg\b/, 'bn'], [/trumpet|trompet|tromba\b|trombe|cornet|\btpt\b/, 'tpt'], [/trombon|posaun|euphon|\btbn\b/, 'tbn'],
  [/tuba/, 'tba'], [/\bcors?\b|\bcorn[oi]\b|french horn|horn|\bhn\b/, 'hn'], [/timp|pauke|timbal|kettle/, 'timp'], [/triang/, 'tri'], [/cymbal|becken|piatti/, 'cym'], [/bass drum|gran cassa|gro(ss|ß)e trommel|grosse caisse/, 'bd'],
  [/harpsi|cembalo|clavecin/, 'hpsi'], [/\bharp|harfe|arpa/, 'harp'], [/solo.*violin|violin.*solo|fiddle/, 'svn'],
  [/violoncel|\bcell|\bvc\b/, 'vc'], [/contrab|contreb|kontrab|double ?bass|string bass|\bdb\b|violone/, 'db'],
  [/viola|\balto|bratsche|\bva\b|\bvla\b/, 'va'], [/(violin|violon\b|violon[es]*|geige|\bvln?\b|\bvn\b).*(2|\bii\b|second)|(2|second|zweite).*(violin|geige)/, 'vn2'], [/violin|violon|geige|\bvln?\b|\bvn\b/, 'vn1'],
  [/pizz|strings|streich|cordes|archi/, 'strings'], [/brass|fanfare|bl(ä|ae)ser/, 'brass'], [/woodwind/, 'winds'],
  [/sopran|\bsop\b/, 'ob'], [/\btenor/, 'hn'], [/bariton|\bbass solo\b/, 'bn'],
];
/** One role for each run of General MIDI sounds, by its last number. */
const SOUNDS: [number, Role][] = [
  [5, 'all'], [6, 'hpsi'], [7, 'all'], [15, 'harp'], [23, 'all'], [31, 'harp'], [39, 'db'], [40, 'vn1'], [41, 'va'], [42, 'vc'], [43, 'db'], [45, 'strings'], [46, 'harp'], [47, 'timp'], [55, 'strings'],
  [56, 'tpt'], [57, 'tbn'], [58, 'tba'], [59, 'tpt'], [60, 'hn'], [63, 'brass'], [66, 'cl'], [67, 'bn'], [69, 'ob'], [70, 'bn'], [71, 'cl'], [72, 'picc'], [79, 'fl'], [87, 'ob'], [103, 'strings'], [109, 'harp'], [110, 'svn'], [111, 'ob'],
  [112, 'tri'], [114, 'harp'], [116, 'bd'], [117, 'timp'], [118, 'none'], [119, 'cym'], [127, 'none'],
];

/** Finds a player for every part. A guess the person can correct. */
export function match(tune: Tune): Role[] {
  let violins = 0;
  const out = tune.parts.map((p): Role => {
    const n = p.name.toLowerCase();
    if (p.drums) return p.notes.some((x) => DRUM(x.pitch)) ? 'drums' : (NAMES.find(([re, r]) => re.test(n) && ['bd', 'cym', 'tri', 'timp'].includes(r))?.[1] ?? 'none');
    let r = NAMES.find(([re]) => re.test(n))?.[1] ?? (p.program === null ? 'all' : SOUNDS.find(([to]) => p.program! <= to)![1]);
    if (/piano|klavier|hand|organ|orgel|keyboard|choir|voice/.test(n) && !/forte/.test(n) && NAMES.every(([re]) => !re.test(n))) r = 'all';
    if (p.program !== null && p.program >= 52 && p.program <= 54 && /bass|baß/.test(n)) r = 'bn';
    if (r === 'vn1' && violins++) r = violins === 2 ? 'vn2' : violins % 2 ? 'vn1' : 'vn2';
    return r;
  });
  // several lines with neither names nor sounds: highest to the violins, lowest to the cellos
  const blank = tune.parts.flatMap((p, i) => (!p.drums && p.program === null && out[i] === 'all' && !/piano|hand|organ/i.test(p.name) ? [i] : []));
  if (blank.length >= 3) {
    const high = (i: number) => { const ns = tune.parts[i].notes; return ns.reduce((a, n) => a + n.pitch, 0) / (ns.length || 1); }, desks: Role[] = blank.length > 4 ? ['vn1', 'vn2', 'va', 'vc', 'db'] : blank.length > 3 ? ['vn1', 'vn2', 'va', 'vc'] : ['vn1', 'va', 'vc'];
    [...blank].sort((a, b) => high(b) - high(a)).forEach((i, k) => { out[i] = desks[Math.min(desks.length - 1, Math.floor((k * desks.length) / blank.length))]; });
  }
  // beside real instruments, a piano is an accompanist and not a whole orchestra
  if (out.some((r) => !['all', 'none', 'drums', 'bd', 'cym', 'tri'].includes(r))) return out.map((r) => (r === 'all' ? 'strings' : r));
  return out;
}

const DRUM = (k: number): Inst | null => (k === 35 || k === 36 ? 'bd' : k === 49 || k === 57 || k === 55 || k === 52 ? 'cym' : k === 80 || k === 81 ? 'tri' : k >= 41 && k <= 50 && k !== 42 && k !== 44 && k !== 46 && k !== 49 ? 'timp' : null);

const barLen = (b: { beats: number; unit: number }) => (b.beats * 4) / b.unit;
const TONICS = { sharp: ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯'], flat: ['C', 'F', 'B♭', 'E♭', 'A♭', 'D♭', 'G♭', 'C♭'] };
const tonicOf = (f: number, minor: boolean): string => { const k = minor ? f + 3 : f; return k >= 0 ? TONICS.sharp[k] ?? ['G♯', 'D♯', 'A♯'][k - 8] ?? 'C' : TONICS.flat[-k]; };

const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
/** Guesses the key from how long each tone sounds. */
export function guessKey(parts: RawPart[]): { fifths: number; minor: boolean } {
  const w = new Array(12).fill(0); for (const p of parts) if (!p.drums) for (const n of p.notes) w[n.pitch % 12] += Math.min(n.d, 4);
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / 12, mw = mean(w); let best = -9, out = { fifths: 0, minor: false };
  for (let t = 0; t < 12; t++) for (const [prof, minor] of [[MAJOR, false], [MINOR, true]] as [number[], boolean][]) {
    const mp = mean(prof); let a = 0, b = 0, c = 0; for (let i = 0; i < 12; i++) { const x = w[(i + t) % 12] - mw, y = prof[i] - mp; a += x * y; b += x * x; c += y * y; }
    const r = a / Math.sqrt(b * c || 1);
    if (r > best) { best = r; const f = (((minor ? t + 3 : t) * 7) % 12 + 12) % 12; out = { fifths: f > 6 ? f - 12 : f, minor }; }
  }
  return out;
}

function barsOf(tune: Tune): { t: number; beats: number; unit: number }[] {
  if (tune.bars?.length) return tune.bars;
  const out: { t: number; beats: number; unit: number }[] = []; let k = 0, sig = { beats: 4, unit: 4 };
  for (let t = 0; t < tune.length - 1e-6 && out.length < 6000; ) {
    while (k < tune.sigs.length && tune.sigs[k].t <= t + 1e-6) sig = tune.sigs[k++];
    out.push({ t, beats: sig.beats, unit: sig.unit });
    let len = barLen(sig); const next = tune.sigs[k]?.t;
    if (next !== undefined && next < t + len - 1e-6) len = Math.max(0.25, next - t);
    t += len;
  }
  return out;
}

/** The speed as steps, no more than one for each bar: recorded playing can hold thousands. */
function steps(tune: Tune, bars: { t: number }[], from: number, to: number): { t: number; bpm: number }[] {
  const all = [...tune.tempo]; if (!all.length || all[0].t > from + 1e-6) all.unshift({ t: 0, bpm: tune.tempo.length ? tune.tempo[0].bpm : 120 });
  const at = (t: number) => { let v = all[0].bpm; for (const x of all) if (x.t <= t + 1e-6) v = x.bpm; else break; return Math.max(24, Math.min(340, v)); };
  const marks = all.filter((x) => x.t > from && x.t < to), many = marks.length > bars.length / 2;
  const spots = many ? bars.map((b) => b.t).filter((t) => t >= from && t < to) : [from, ...marks.map((m) => m.t)];
  const out: { t: number; bpm: number }[] = [];
  spots.forEach((t, i) => {
    const end = spots[i + 1] ?? to; let bpm = at(t);
    if (many) { let secs = 0; for (let x = t; x < end - 1e-6; x += (end - t) / 8) secs += (end - t) / 8 / at(x); bpm = (end - t) / secs; }
    const last = out[out.length - 1];
    if (!last || Math.abs(bpm / last.bpm - 1) > 0.015) out.push({ t: t - from, bpm });
  });
  return out;
}

/** Seconds from the start of the file to each bar. */
export function clockOf(tune: Tune): { bars: { t: number; beats: number; unit: number }[]; secs: number[]; total: number } {
  const bars = barsOf(tune), s = steps(tune, bars, 0, tune.length), secs: number[] = []; let k = 0, acc = 0, t = 0;
  const go = (to: number) => { while (k + 1 < s.length && s[k + 1].t < to) { acc += ((s[k + 1].t - t) * 60) / s[k].bpm; t = s[++k].t; } acc += ((to - t) * 60) / s[k].bpm; t = to; return acc; };
  for (const b of bars) secs.push(go(b.t));
  return { bars, secs, total: go(Math.max(t, tune.length)) };
}

export const LONGEST = 480;

type Got = Map<Inst, { n: RawNote; desk: number }[]>;

/**
 * Hands the file's parts to our players.
 * @param start the bar to begin with, for music too long to play whole
 */
export function arrange(tune: Tune, roles: Role[], start = 0): Score {
  const { bars: every, secs, total } = clockOf(tune);
  const used = tune.parts.filter((_, i) => roles[i] !== 'none'), firstNote = Math.min(...used.flatMap((p) => (p.notes.length ? [p.notes[0].t] : [])));
  let a = Math.max(0, Math.min(every.length - 1, start)); while (a < every.length - 1 && every[a + 1].t <= firstNote + 1e-6) a++;
  let z = every.length; const ends = (i: number) => secs[i] ?? total; while (z > a + 1 && ends(z) - secs[a] > LONGEST) z--;
  const from = every[a].t, to = z < every.length ? every[z].t : Math.max(tune.length, from + 1);
  const bars = every.slice(a, z).map((b) => ({ ...b, t: b.t - from }));
  const cut = (ns: RawNote[]) => ns.filter((n) => n.t >= from - 1e-6 && n.t < to - 1e-6).map((n) => ({ ...n, t: Math.max(0, n.t - from), d: Math.min(n.d, to - n.t) }));

  // the same loudness range for everybody's files
  const vs = used.flatMap((p) => p.notes.map((n) => n.v)).sort((x, y) => x - y), lo = vs[Math.floor(vs.length * 0.04)] ?? 0.5, hi = vs[Math.floor(vs.length * 0.96)] ?? 0.5, flat = hi - lo < 0.08;
  const level = (v: number) => (tune.printed ? v : flat ? 0.62 : Math.max(0.2, Math.min(1, 0.32 + (0.6 * (v - lo)) / (hi - lo))));

  const got: Got = new Map(), seats = new Map<Inst, number>();
  const give = (i: Inst, n: RawNote, desk = 9) => { if (!got.has(i)) got.set(i, []); got.get(i)!.push({ n, desk }); };
  const shared: Record<'strings' | 'winds' | 'brass' | 'all', RawNote[]> = { strings: [], winds: [], brass: [], all: [] };
  tune.parts.forEach((p, i) => {
    const r = roles[i]; if (r === 'none') return;
    const notes = cut(p.notes).map((n) => ({ ...n, v: level(n.v) }));
    if (p.drums && r === 'drums') { for (const n of notes) { const d = DRUM(n.pitch); if (d) give(d, { ...n, pitch: d === 'timp' ? 40 + ((n.pitch - 41) * 2) % 15 : 60 }); } return; }
    if (r === 'drums') return;
    if (r === 'strings' || r === 'winds' || r === 'brass' || r === 'all') { shared[r].push(...notes); return; }
    const k = seats.get(r) ?? 0; seats.set(r, k + 1);
    for (const n of notes) give(r, r === 'cym' || r === 'bd' || r === 'tri' ? { ...n, pitch: 60 } : n, k);
  });
  for (const k of ['strings', 'winds', 'brass', 'all'] as const) if (shared[k].length) spread(shared[k].sort((x, y) => x.t - y.t || y.pitch - x.pitch), k, give, bars, to - from, flat);

  const parts: Part[] = [];
  for (const inst of Object.keys(GROUP) as Inst[]) {
    const list = got.get(inst); if (!list?.length) continue;
    const one = seats.get(inst) === 1, seen = new Map<string, Note>();
    for (const { n, desk } of list) {
      const id = `${Math.round(n.t * 100)}/${n.pitch}`, old = seen.get(id);
      if (old) { old.d = Math.max(old.d, n.d); old.desk = 9; continue; }
      seen.set(id, { t: n.t, d: Math.max(0.03, n.d), pitch: n.pitch, v: n.v, art: n.art, slur: n.slur && n.art === 'sus', desk: one ? 0 : Math.min(desk, 9) });
    }
    parts.push({ inst, notes: [...seen.values()].sort((x, y) => x.t - y.t || x.pitch - y.pitch) });
  }
  const length = Math.max(...parts.flatMap((p) => p.notes.map((n) => n.t + n.d)), 1);

  // how people would beat it
  const weigh = new Map<string, number>(); bars.forEach((b, i) => { const k = `${b.beats}/${b.unit}`; weigh.set(k, (weigh.get(k) ?? 0) + ((bars[i + 1]?.t ?? length) - b.t)); });
  const [beats, unit] = [...weigh].sort((x, y) => y[1] - x[1])[0][0].split('/').map(Number), bar = barLen({ beats, unit });
  const speeds = steps(tune, every, from, to), bpm = speeds[0].bpm;
  let secsAll = 0; speeds.forEach((s, i) => { secsAll += (((speeds[i + 1]?.t ?? length) - s.t) * 60) / s.bpm; });
  const usual = (length * 60) / secsAll;
  let pulse = unit >= 8 && beats % 3 === 0 && beats >= 3 && (beats > 3 || usual > 70) ? 12 / unit : 4 / unit;
  while (usual / pulse > 144 && pulse < bar) pulse = Math.abs((bar / pulse) % 2) < 0.01 ? pulse * 2 : bar;
  while (usual / pulse < 42) pulse /= 2;

  const said = tune.key, heard = guessKey(tune.parts), key = said && !(said.fifths === 0 && !said.minor && !tune.printed) ? said : heard;
  // the last chord waits for the conductor, and so does every fermata
  const held = new Set<number>(); for (const p of parts) for (const { n } of got.get(p.inst)!) if (n.held) held.add(Math.round(n.t * 100) / 100);
  const lastT = Math.max(...parts.map((p) => p.notes[p.notes.length - 1].t)); if (length - lastT >= 0.9) held.add(Math.round(lastT * 100) / 100);
  const holds: Score['holds'] = [];
  for (const t of [...held].sort((x, y) => x - y)) {
    if (holds.length && t - holds[holds.length - 1].t < 0.9) continue;
    let end = t; for (const p of parts) for (const n of p.notes) { if (n.t > t + 0.01) break; if (n.t + n.d > t + 0.05) end = Math.max(end, Math.min(n.t + n.d, t + 8)); }
    if (end > t + 0.1) holds.push({ t, end });
  }
  return {
    id: 'own', printed: tune.printed, composer: tune.composer || 'From your own files', title: tune.title || 'Your music', part: '', year: 0, bpm, pulse, inbar: Math.max(1, Math.round(bar / pulse)), tonic: tonicOf(key.fifths, key.minor), mode: key.minor ? 'minor' : 'major',
    mood: '', note: 'Opened from this device. It stays here, and goes when you close the page.', credit: '', licence: '', seconds: Math.round(secsAll), length, bars, tempo: speeds.map((s) => ({ t: s.t, f: s.bpm / bpm })), holds, cues: cuesOf(parts, pulse), parts,
  };
}

/** Entries worth a gesture: a family that comes back after a real silence. */
export function cuesOf(parts: Part[], pulse: number): Score['cues'] {
  const out: Score['cues'] = [];
  for (const g of new Set(Object.values(GROUP)) as Set<Group>) {
    const spans = parts.filter((p) => GROUP[p.inst] === g).flatMap((p) => p.notes.map((n) => [n.t, n.t + n.d])).sort((a, b) => a[0] - b[0]);
    let quiet = -8 * pulse; for (const [a, b] of spans) { if (a - quiet >= 6 * pulse && a > 0) out.push({ t: a, group: g }); quiet = Math.max(quiet, b); }
  }
  return out.sort((a, b) => a.t - b.t);
}

// --- one keyboard, many players --------------------------------------------

type Voice = 'top' | 'inner' | 'low';
/** Says for each note whether it is the tune, the bass or something in between, by what else sounds with it. */
function voices(notes: RawNote[]): Voice[] {
  let live: RawNote[] = [];
  return notes.map((n, i) => {
    live = live.filter((x) => x.t + x.d > n.t + 0.04 || Math.abs(x.t - n.t) < 0.04);
    const near = [...live]; for (let k = i + 1; k < notes.length && notes[k].t < n.t + 0.04; k++) near.push(notes[k]);
    live.push(n);
    if (!near.length) return n.pitch >= 60 ? 'top' : n.pitch < 52 ? 'low' : 'inner';
    if (n.pitch >= 53 && near.every((x) => x.pitch <= n.pitch)) return 'top';
    if (n.pitch <= 62 && near.every((x) => x.pitch >= n.pitch)) return 'low';
    return 'inner';
  });
}

function spread(notes: RawNote[], who: 'strings' | 'winds' | 'brass' | 'all', give: (i: Inst, n: RawNote, desk?: number) => void, bars: { t: number; beats: number; unit: number }[], length: number, flat: boolean): void {
  const role = voices(notes), up = (n: RawNote, by: number): RawNote => ({ ...n, pitch: n.pitch + by }), soft = (n: RawNote, k: number): RawNote => ({ ...n, v: Math.max(0.15, n.v * k) });
  const strings = (n: RawNote, r: Voice, bass = true) => {
    if (r === 'top') give(n.pitch >= 55 ? 'vn1' : 'va', n);
    else if (r === 'low') { give(n.pitch >= 60 ? 'va' : 'vc', n); if (bass && n.pitch <= 55 && n.d >= 0.24) give('db', n.pitch >= 40 ? up(n, -12) : n); }
    else give(n.pitch >= 60 ? 'vn2' : n.pitch >= 48 ? 'va' : 'vc', n);
  };
  if (who === 'strings') return notes.forEach((n, i) => strings(n, role[i]));
  if (who === 'winds') return notes.forEach((n, i) => give(role[i] === 'top' ? (n.pitch >= 70 ? 'fl' : 'ob') : role[i] === 'low' ? 'bn' : n.pitch >= 67 ? 'ob' : n.pitch >= 52 ? 'cl' : 'bn', n));
  if (who === 'brass') return notes.forEach((n, i) => { give(role[i] === 'top' ? 'tpt' : role[i] === 'low' ? 'tbn' : n.pitch >= 53 ? 'hn' : 'tbn', n); if (role[i] === 'low' && n.pitch <= 52) give('tba', n.pitch >= 40 ? up(n, -12) : n); });

  // everybody: each phrase gets its own colours, richer as the music grows
  const size = bars.length > 24 ? 8 : 4, phrases: { a: number; b: number; ns: number[] }[] = [];
  for (let i = 0; i < bars.length; i += size) phrases.push({ a: bars[i].t, b: bars[i + size]?.t ?? length + 1, ns: [] });
  let p = 0; notes.forEach((n, i) => { while (p < phrases.length - 1 && n.t >= phrases[p].b - 1e-3) p++; phrases[p].ns.push(i); });
  const force = phrases.map((f, i) => { const v = f.ns.reduce((s, k) => s + notes[k].v, 0) / (f.ns.length || 1), dense = f.ns.length / Math.max(1, f.b - f.a); return flat ? (i + 0.5) / phrases.length + Math.min(0.2, dense * 0.02) : v + Math.min(0.25, dense * 0.025); });
  const order = [...force].sort((x, y) => x - y), rank = (x: number) => (order.length < 2 ? 0.6 : order.indexOf(x) / (order.length - 1)), solo: Inst[] = ['ob', 'cl', 'fl'];
  phrases.forEach((f, pi) => {
    const L = rank(force[pi]);
    for (const i of f.ns) {
      const r = role[i], n = flat ? { ...notes[i], v: 0.36 + 0.55 * L } : notes[i], long = n.d >= 0.9;
      const bar = bars.find((b) => Math.abs(b.t - n.t) < 0.03);
      if (L < 0.3 && phrases.length > 2) {
        // a quiet page: one wind player sings, the strings hold their breath underneath
        const s = solo[pi % 3];
        if (r === 'top' && n.pitch >= 58 && n.pitch <= 91) give(s, { ...n, v: Math.min(1, n.v * 1.12) }, 0); else strings(soft(n, 0.85), r, false);
        continue;
      }
      strings(n, r);
      if (r === 'top' && n.pitch >= 58) { give('fl', soft(n.pitch < 72 ? up(n, 12) : n, 0.85)); if (L > 0.55) give('ob', soft(n, 0.85)); }
      if (r === 'inner' && n.pitch >= 52) give('cl', soft(n, 0.8));
      if (r === 'inner' && long && n.pitch <= 72) give('hn', soft(n, 0.8));
      if (r === 'low') give('bn', soft(n, 0.85));
      if (L > 0.68) {
        if (r === 'top' && n.d >= 0.45 && n.pitch >= 58) give('tpt', soft(n.pitch > 82 ? up(n, -12) : n, 0.9));
        if (r === 'low' && n.d >= 0.45) { give('tbn', soft(n.pitch < 40 ? up(n, 12) : n, 0.85)); if (n.pitch <= 52) give('tba', soft(n.pitch >= 40 ? up(n, -12) : n, 0.85)); }
        if (r === 'low' && bar) give('timp', { ...n, d: 1, art: 'sus', slur: false, pitch: 41 + ((n.pitch - 41 + 120) % 12) });
      }
      if (L > 0.88 && r === 'top' && Math.abs(n.t - f.a) < 0.03) give('cym', { ...n, pitch: 60, d: 2, art: 'sus', slur: false });
    }
  });
}
