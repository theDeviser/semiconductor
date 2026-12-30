import { LIMIT, Unreadable } from './tune';
import type { RawNote, RawPart, Tune } from './tune';

/** Reads a Standard MIDI File. Damaged tracks give what they can, up to the damage. */
export function readMidi(bytes: Uint8Array): Tune {
  const b = bytes, n = b.length, u16 = (i: number) => (b[i] << 8) | b[i + 1], u32 = (i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  const tag = (i: number) => (i + 4 <= n ? String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]) : '');
  let at = 0;
  // some files wrap the music in a RIFF box
  if (tag(0) === 'RIFF') for (at = 12; at + 8 < n && tag(at) !== 'MThd'; at++);
  if (tag(at) !== 'MThd' || at + 14 > n) throw new Unreadable('This isn’t a MIDI file, or its beginning is missing.');
  const format = u16(at + 8), div = u16(at + 12);
  if (format === 2) throw new Unreadable('This MIDI file holds several separate patterns, not one piece.');
  // ticks in a quarter note, or in half a second when the file counts film frames
  const ticks = div & 0x8000 ? ((256 - (div >> 8)) * (div & 255)) / 2 : div;
  if (!ticks) throw new Unreadable('This MIDI file doesn’t say how it counts time.');
  at += 8 + u32(at + 4);

  const parts: RawPart[] = [], tempo: Tune['tempo'] = [], sigs: Tune['sigs'] = [];
  let title = '', key: Tune['key'] = null, length = 0, total = 0, track = 0;
  // the sound of a channel holds for every track that uses it
  const sounds: { t: number; ch: number; p: number }[] = [];
  const text = (i: number, len: number) => decode(b.subarray(i, i + len));

  while (at + 8 <= n) {
    if (tag(at) !== 'MTrk') { const skip = u32(at + 4); if (!/^[ -~]{4}$/.test(tag(at)) || skip > n) break; at += 8 + skip; continue; }
    const end = Math.min(n, at + 8 + u32(at + 4));
    let i = at + 8, t = 0, run = 0, name = '';
    at = end;
    const open = new Map<number, { t: number; v: number }[]>(), vol = new Float32Array(16).fill(1), expr = new Float32Array(16).fill(1);
    const by = new Map<number, RawNote[]>();
    const vary = () => { let v = 0; for (let k = 0; k < 4 && i < end; k++) { const c = b[i++]; v = (v << 7) | (c & 127); if (!(c & 128)) break; } return v; };
    const close = (ch: number, p: number, now: number) => {
      const q = open.get(ch * 128 + p); if (!q?.length) return;
      const s = q.shift()!; if (!by.has(ch)) by.set(ch, []);
      by.get(ch)!.push({ t: s.t / ticks, d: Math.max(now - s.t, 1) / ticks, pitch: p, v: s.v, art: 'sus', slur: false });
      if (++total > LIMIT.notes) throw new Unreadable('That file has more notes than any orchestra could play.');
    };
    while (i < end) {
      t += vary();
      if (i >= end) break;
      let s = b[i];
      if (s & 128) i++; else if (run) s = run; else { i++; continue; }
      if (s < 0xf0) run = s;
      const ch = s & 15, kind = s >> 4;
      if (kind === 8) { close(ch, b[i] & 127, t); i += 2; }
      else if (kind === 9) {
        const p = b[i] & 127, v = b[i + 1] & 127; i += 2;
        if (!v) close(ch, p, t);
        else if (i <= end) { const k = ch * 128 + p; if (!open.has(k)) open.set(k, []); open.get(k)!.push({ t, v: (v / 127) * vol[ch] * expr[ch] }); }
      } else if (kind === 11) { const c = b[i], v = (b[i + 1] & 127) / 127; i += 2; if (c === 7) vol[ch] = 0.55 + 0.45 * v; if (c === 11) expr[ch] = 0.35 + 0.65 * v; }
      else if (kind === 12) { sounds.push({ t, ch, p: b[i] & 127 }); i += 1; }
      else if (kind === 13) i += 1;
      else if (kind === 10 || kind === 14) i += 2;
      else if (s === 0xff) {
        const m = b[i++], len = vary();
        if (m === 0x2f) break;
        if (m === 0x03 && len) { const x = text(i, len); if (!name) name = x; if (track === 0 && !title) title = x; }
        else if (m === 0x04 && len && !name) name = text(i, len);
        else if (m === 0x51 && len === 3) { const us = (b[i] << 16) | (b[i + 1] << 8) | b[i + 2]; if (us) tempo.push({ t: t / ticks, bpm: 6e7 / us }); }
        else if (m === 0x58 && len >= 2 && b[i]) sigs.push({ t: t / ticks, beats: b[i], unit: 2 ** Math.min(5, b[i + 1]) });
        else if (m === 0x59 && len >= 2 && !key) key = { fifths: Math.max(-7, Math.min(7, (b[i] << 24) >> 24)), minor: b[i + 1] === 1 };
        i += len;
      } else if (s === 0xf0 || s === 0xf7) i += vary();
    }
    // notes left hanging by a damaged file
    for (const [k, q] of open) while (q.length) close(k >> 7, k & 127, Math.min(t, q[0].t + ticks * 4));
    if (track === 0 && by.size && at < n) title = ''; // that was the name of a player, not of the piece
    for (const [ch, notes] of by) parts.push({ name: by.size > 1 && ch === 9 ? 'Drums' : name, program: -1 - ch, drums: ch === 9, notes });
    track++;
  }
  sounds.sort((x, y) => x.t - y.t);
  for (const p of parts) {
    const ch = -1 - p.program!, mine = sounds.filter((s) => s.ch === ch);
    p.notes.sort((x, y) => x.t - y.t || x.pitch - y.pitch);
    const first = p.notes[0]?.t * ticks;
    p.program = p.drums ? null : ((mine.filter((s) => s.t <= first + 1).pop() ?? mine[0])?.p ?? null);
    // one part can change its sound on the way: plucked here, bowed there
    for (const x of p.notes) {
      let now = p.program; for (const s of mine) if (s.t <= x.t * ticks + 1) now = s.p; else break;
      if (now === 45) x.art = 'pizz'; else if (now === 44) x.art = 'trem';
      length = Math.max(length, x.t + x.d);
    }
    joins(p.notes);
  }
  if (!parts.length) throw new Unreadable('There are no notes in this file.');
  tempo.sort((x, y) => x.t - y.t); sigs.sort((x, y) => x.t - y.t);
  return { title, composer: '', printed: false, parts, tempo, sigs, key, length };
}

/** A note that begins where another ends is played without a new bow. */
function joins(notes: RawNote[]): void {
  let ends: number[] = [];
  for (const x of notes) {
    ends = ends.filter((e) => e > x.t - 0.02);
    x.slur = x.art === 'sus' && ends.some((e) => Math.abs(e - x.t) < 0.012);
    ends.push(x.t + x.d);
  }
}

function decode(b: Uint8Array): string {
  let s: string;
  try { s = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { s = new TextDecoder('windows-1252').decode(b); }
  return clean(s);
}
export const clean = (s: string): string => s.replace(/[\p{Cc}\p{Cs}\p{Co}\u202A-\u202E\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
