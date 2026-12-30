import { clean } from './midi';
import { LIMIT, Unreadable } from './tune';
import type { RawNote, RawPart, Tune } from './tune';

export interface Node { tag: string; at: Record<string, string>; kids: Node[]; text: string }

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (s: string) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (_, e: string) => (e[0] === '#' ? String.fromCodePoint(Math.min(0x10ffff, parseInt(e[1] === 'x' ? e.slice(2) : e.slice(1), e[1] === 'x' ? 16 : 10) || 32)) : NAMED[e] ?? ''));

/** A small, strict-enough XML reader. It knows no outside files and no made-up entities, so a file can't trick it. */
export function parseXml(s: string): Node {
  const root: Node = { tag: '', at: {}, kids: [], text: '' }, stack = [root];
  let i = 0;
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    if (lt < 0) break;
    if (lt > i) stack[stack.length - 1].text += plain(s.slice(i, lt));
    if (s.startsWith('<!--', lt)) { const e = s.indexOf('-->', lt); i = e < 0 ? s.length : e + 3; continue; }
    if (s.startsWith('<![CDATA[', lt)) { const e = s.indexOf(']]>', lt); stack[stack.length - 1].text += s.slice(lt + 9, e < 0 ? s.length : e); i = e < 0 ? s.length : e + 3; continue; }
    if (s[lt + 1] === '?') { const e = s.indexOf('?>', lt); i = e < 0 ? s.length : e + 2; continue; }
    if (s[lt + 1] === '!') { let e = lt, deep = 0; for (; e < s.length; e++) { if (s[e] === '[') deep++; else if (s[e] === ']') deep--; else if (s[e] === '>' && deep <= 0) break; } i = e + 1; continue; }
    const gt = s.indexOf('>', lt);
    if (gt < 0) break;
    if (s[lt + 1] === '/') { const tag = s.slice(lt + 2, gt).trim(); for (let k = stack.length - 1; k > 0; k--) if (stack[k].tag === tag) { stack.length = k; break; } i = gt + 1; continue; }
    const self = s[gt - 1] === '/', body = s.slice(lt + 1, self ? gt - 1 : gt), m = /^([^\s]+)/.exec(body);
    if (!m) { i = gt + 1; continue; }
    const node: Node = { tag: m[1].replace(/^.*:/, ''), at: {}, kids: [], text: '' };
    for (const a of body.slice(m[1].length).matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) node.at[a[1]] = plain(a[2] ?? a[3]);
    stack[stack.length - 1].kids.push(node);
    if (!self) { if (stack.length > 200) throw new Unreadable('This file is damaged.'); stack.push(node); }
    i = gt + 1;
  }
  return root;
}

const get = (n: Node | undefined, path: string): Node | undefined => path.split('/').reduce<Node | undefined>((x, t) => x?.kids.find((k) => k.tag === t), n);
const all = (n: Node, tag: string): Node[] => n.kids.flatMap((k) => (k.tag === tag ? [k, ...all(k, tag)] : all(k, tag)));
const str = (n: Node | undefined, path: string, or = ''): string => get(n, path)?.text.trim() || or;
const num = (n: Node | undefined, path: string, or = 0): number => { const x = parseFloat(str(n, path)); return Number.isFinite(x) ? x : or; };

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const DYN: Record<string, number> = { pppp: 0.12, ppp: 0.18, pp: 0.27, p: 0.38, mp: 0.5, mf: 0.6, f: 0.75, ff: 0.9, fff: 1, ffff: 1 };
const ACC: Record<string, number> = { sf: 0.85, sfz: 0.88, fz: 0.85, rf: 0.8, rfz: 0.8, sffz: 0.95, fp: 0.75, sfp: 0.85 };
const BEAT: Record<string, number> = { whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25 };

/** Reads MusicXML: notes as they sound, with loudness from the printed marks. */
export function readXml(text: string): Tune {
  const doc = parseXml(text), score = get(doc, 'score-partwise');
  if (!score) throw new Unreadable(get(doc, 'score-timewise') ? 'This kind of MusicXML is very rare and can’t be read here. Save it again as “partwise”.' : 'This file isn’t MusicXML, or it is damaged.');
  const info = new Map<string, { name: string; program: number | null; drums: boolean }>();
  for (const p of all(score, 'score-part')) info.set(p.at.id, { name: clean(str(p, 'part-name')), program: get(p, 'midi-instrument/midi-program') ? num(p, 'midi-instrument/midi-program') - 1 : null, drums: num(p, 'midi-instrument/midi-channel') === 10 });
  const bars: { t: number; len: number; beats: number; unit: number }[] = [], tempo: Tune['tempo'] = [], jumps: { fwd: boolean; back: number; ends: number[] | null }[] = [];
  const parts: RawPart[] = [];
  let key: Tune['key'] = null, total = 0;

  score.kids.filter((k) => k.tag === 'part').forEach((part, pi) => {
    const staves = new Map<string, RawNote[]>(), marks: { t: number; v: number; staff: string }[] = [], hits: { t: number; v: number }[] = [], wedges: { t: number; type: string }[] = [], accents = new Set<RawNote>();
    let div = 1, trans = 0, pos = 0, beats = 4, unit = 4, pizz = false, endings: number[] | null = null;
    const slurs = new Map<string, number>(), tied = new Map<string, RawNote>();
    part.kids.filter((k) => k.tag === 'measure').forEach((bar, bi) => {
      const start = pos; let cur = pos, longest = pos, lastStart = pos;
      const jump = (jumps[bi] ??= { fwd: false, back: 0, ends: null });
      for (const e of bar.kids) {
        if (e.tag === 'attributes') {
          div = num(e, 'divisions', div) || 1;
          if (get(e, 'transpose')) trans = num(e, 'transpose/chromatic') + 12 * num(e, 'transpose/octave-change');
          if (get(e, 'time/beats')) { beats = str(e, 'time/beats').split('+').reduce((a, x) => a + (parseInt(x) || 0), 0) || 4; unit = num(e, 'time/beat-type', 4) || 4; }
          if (!key && get(e, 'key/fifths') && !trans) key = { fifths: Math.max(-7, Math.min(7, num(e, 'key/fifths'))), minor: str(e, 'key/mode') === 'minor' };
        } else if (e.tag === 'backup') cur = Math.max(start, cur - num(e, 'duration') / div);
        else if (e.tag === 'forward') { cur += num(e, 'duration') / div; longest = Math.max(longest, cur); }
        else if (e.tag === 'barline') {
          const r = get(e, 'repeat'), en = get(e, 'ending');
          if (en) { if (en.at.type === 'start') endings = (en.at.number ?? '1').split(',').map((x) => parseInt(x)).filter(Boolean); }
          if (endings) jump.ends = endings;
          if (en && en.at.type !== 'start') endings = null;
          if (r) { if (r.at.direction === 'forward') jump.fwd = true; else jump.back = Math.min(4, parseInt(r.at.times ?? '2') || 2); }
        } else if (e.tag === 'direction' || e.tag === 'sound') {
          const t = cur + num(e, 'offset') / div, staff = str(e, 'staff', '*'), snd = e.tag === 'sound' ? e : get(e, 'sound');
          const said = parseFloat(snd?.at.tempo ?? '');
          if (said > 8 && said < 500) tempo.push({ t, bpm: said });
          else { const m = all(e, 'metronome')[0]; if (m) { const pm = parseFloat(str(m, 'per-minute').replace(/[^\d.]+/, '')), u = (BEAT[str(m, 'beat-unit')] ?? 1) * (get(m, 'beat-unit-dot') ? 1.5 : 1); if (pm > 8 && pm < 500) tempo.push({ t, bpm: pm * u }); } }
          for (const d of all(e, 'dynamics')) for (const k of d.kids) { if (DYN[k.tag]) marks.push({ t, v: DYN[k.tag], staff }); else if (ACC[k.tag]) { hits.push({ t, v: ACC[k.tag] }); if (k.tag.endsWith('p')) marks.push({ t: t + 0.25, v: 0.38, staff }); } }
          for (const w of all(e, 'wedge')) wedges.push({ t, type: w.at.type });
          for (const w of all(e, 'words')) { const x = w.text.trim().toLowerCase(); if (x.startsWith('pizz')) pizz = true; else if (x.startsWith('arco')) pizz = false; }
        } else if (e.tag === 'note') {
          if (get(e, 'grace') || get(e, 'cue')) continue;
          const d = num(e, 'duration') / div; let t = cur;
          if (get(e, 'chord')) t = lastStart; else { lastStart = cur; cur += d; longest = Math.max(longest, cur); }
          if (get(e, 'rest') || d <= 0) continue;
          const pitch = get(e, 'pitch') ? (STEP[str(e, 'pitch/step')] ?? 0) + Math.round(num(e, 'pitch/alter')) + 12 * (num(e, 'pitch/octave', 4) + 1) + trans : get(e, 'unpitched') ? 60 : -1;
          if (pitch < 0 || pitch > 127) continue;
          const voice = str(e, 'voice', '1'), staff = str(e, 'staff', '1'), id = `${pitch}/${staff}`, ties = e.kids.filter((k) => k.tag === 'tie').map((k) => k.at.type);
          const before = ties.includes('stop') ? tied.get(id) : undefined;
          if (before && Math.abs(before.t + before.d - t) < 0.05) { before.d = t + d - before.t; if (!ties.includes('start')) tied.delete(id); continue; }
          const inside = (slurs.get(voice) ?? 0) > 0;
          for (const n of e.kids) if (n.tag === 'notations') for (const s of n.kids) if (s.tag === 'slur') { if (s.at.type === 'start') slurs.set(voice, (slurs.get(voice) ?? 0) + 1); else if (s.at.type === 'stop') slurs.set(voice, Math.max(0, (slurs.get(voice) ?? 0) - 1)); }
          const art = get(e, 'notations/articulations'), short = !!(get(art, 'staccato') || get(art, 'staccatissimo')), trem = get(e, 'notations/ornaments/tremolo');
          const note: RawNote = { t, d, pitch, v: 0.6, art: pizz ? 'pizz' : trem && (parseInt(trem.text) || 3) >= 3 ? 'trem' : short ? 'stac' : 'sus', slur: inside && !short };
          if (get(e, 'notations/fermata')) note.held = true;
          if (get(art, 'accent') || get(art, 'strong-accent')) accents.add(note);
          if (!staves.has(staff)) staves.set(staff, []);
          staves.get(staff)!.push(note);
          if (++total > LIMIT.notes) throw new Unreadable('That file has more notes than any orchestra could play.');
          if (ties.includes('start')) tied.set(id, note);
        }
      }
      pos = longest > start ? longest : start + (beats * 4) / unit;
      if (pi === 0 || !bars[bi]) bars[bi] = { t: start, len: pos - start, beats, unit }; else pos = bars[bi].t + bars[bi].len;
    });
    loudness([...staves.values()].flat(), marks, hits, wedges, accents);
    const who = info.get(part.at.id) ?? { name: '', program: null, drums: false };
    const many = [...staves.keys()].sort();
    many.forEach((s, i) => parts.push({ ...who, name: many.length > 1 ? `${who.name || 'Part'}, ${i ? (i === 1 && many.length === 2 ? 'left hand' : `staff ${i + 1}`) : many.length === 2 ? 'right hand' : 'staff 1'}` : who.name, notes: staves.get(s)!.sort((a, b) => a.t - b.t || a.pitch - b.pitch) }));
  });
  if (!total) throw new Unreadable('There are no notes in this file.');

  // play the repeats
  const order: number[] = []; let from = 0, pass = 1;
  for (let i = 0; i < bars.length && order.length < 4000; ) {
    const j = jumps[i] ?? { fwd: false, back: 0, ends: null };
    if (j.fwd && from !== i) { from = i; pass = 1; }
    if (j.ends && !j.ends.includes(pass)) { i++; continue; }
    order.push(i);
    if (j.back && pass < j.back) { pass++; i = from; continue; }
    if (j.back) { from = i + 1; pass = 1; }
    i++;
  }
  const straight = order.length === bars.length;
  const out: Tune['bars'] = []; let at = 0;
  const moved = parts.map((): RawNote[] => []), beatsAt: Tune['tempo'] = [];
  const first = parts.map((p) => { const m = new Map<number, RawNote[]>(); let b = 0; for (const n of p.notes) { while (b < bars.length - 1 && bars[b + 1].t <= n.t + 1e-6) b++; if (!m.has(b)) m.set(b, []); m.get(b)!.push(n); } return m; });
  tempo.sort((a, b) => a.t - b.t);
  order.forEach((i, k) => {
    const b = bars[i], goesOn = order[k + 1] === i + 1;
    out.push({ t: at, beats: b.beats, unit: b.unit });
    parts.forEach((_, p) => { for (const n of first[p].get(i) ?? []) moved[p].push({ ...n, t: n.t - b.t + at, d: goesOn || straight ? n.d : Math.min(n.d, b.t + b.len - n.t) }); });
    for (const x of tempo) if (x.t >= b.t - 1e-6 && x.t < b.t + b.len - 1e-6) beatsAt.push({ t: x.t - b.t + at, bpm: x.bpm });
    at += b.len;
  });
  parts.forEach((p, i) => { p.notes = moved[i]; });
  const who = all(score, 'creator').find((c) => c.at.type === 'composer') ?? all(score, 'creator')[0];
  return { title: clean(str(score, 'work/work-title') || str(score, 'movement-title') || str(score, 'credit/credit-words')), composer: clean(who?.text ?? ''), printed: true, parts: parts.filter((p) => p.notes.length), tempo: beatsAt, sigs: [], bars: out, key, length: at };
}

function loudness(notes: RawNote[], marks: { t: number; v: number; staff: string }[], hits: { t: number; v: number }[], wedges: { t: number; type: string }[], accents: Set<RawNote>): void {
  marks.sort((a, b) => a.t - b.t); wedges.sort((a, b) => a.t - b.t);
  const base = (t: number) => { let v = 0.6; for (const m of marks) if (m.t <= t + 1e-6) v = m.v; else break; return v; };
  const spans: { a: number; b: number; up: boolean }[] = []; let open: { t: number; type: string } | null = null;
  for (const w of wedges) { if (w.type === 'crescendo' || w.type === 'diminuendo') open = w; else if (w.type === 'stop' && open) { spans.push({ a: open.t, b: w.t, up: open.type === 'crescendo' }); open = null; } }
  const hit = new Map(hits.map((h) => [h.t.toFixed(2), h.v]));
  for (const n of notes) {
    let v = base(n.t);
    const s = spans.find((x) => x.a <= n.t && n.t < x.b + 1e-6 && x.b > x.a);
    if (s) { const after = base(s.b + 0.01), goal = after !== v && after > v === s.up ? after : s.up ? Math.min(1, v + 0.2) : Math.max(0.15, v - 0.2); v += ((goal - v) * (n.t - s.a)) / (s.b - s.a); }
    n.v = Math.min(1, Math.max(v, hit.get(n.t.toFixed(2)) ?? 0) + (accents.has(n) ? 0.12 : 0));
  }
}
