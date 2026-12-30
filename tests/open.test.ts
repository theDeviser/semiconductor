import { describe, expect, it } from 'vitest';
import { deflateRawSync } from 'node:zlib';
import { arrange, clockOf, guessKey, match } from '../src/open/arrange';
import { readMusic } from '../src/open/file';
import { readMidi } from '../src/open/midi';
import { readXml } from '../src/open/xml';

type Ev = [number, number[]];
const vlq = (n: number) => { const o = [n & 127]; while ((n >>= 7)) o.unshift((n & 127) | 128); return o; };
const str = (s: string) => [...new TextEncoder().encode(s)];
const trk = (evs: Ev[], close = true) => { let t = 0; const b: number[] = []; for (const [at, e] of [...evs].sort((a, c) => a[0] - c[0])) { b.push(...vlq(at - t), ...e); t = at; } if (close) b.push(0, 0xff, 0x2f, 0); return [...str('MTrk'), 0, 0, b.length >> 8, b.length & 255, ...b]; };
const midi = (tracks: number[][], div = 480) => new Uint8Array([...str('MThd'), 0, 0, 0, 6, 0, 1, 0, tracks.length, div >> 8, div & 255, ...tracks.flat()]);
const note = (t: number, d: number, p: number, v = 80, ch = 0): Ev[] => [[t, [0x90 | ch, p, v]], [t + d, [0x80 | ch, p, 0]]];
const name = (s: string): Ev => [0, [0xff, 3, s.length, ...str(s)]];
const file = (b: Uint8Array, n = 'my_song.mid') => ({ name: n, size: b.length, arrayBuffer: async () => b.slice().buffer as ArrayBuffer });

/** Right hand a tune, left hand chords, for so many bars. */
const piano = (bars: number) => { const e: Ev[] = []; for (let b = 0; b < bars; b++) for (let q = 0; q < 4; q++) { const t = (b * 4 + q) * 480, v = 50 + ((b * 70) / bars | 0); e.push(...note(t, 460, [72, 74, 76, 79][(b + q) % 4], v)); e.push(...note(t, 460, 48 + (b % 3) * 2, v), ...note(t, 460, 55, v - 5), ...note(t, 460, 64, v - 5)); } return e; };

describe('opening MIDI', () => {
  it('reads names, sounds, speed, time and key', () => {
    const t = readMidi(midi([trk([name('Song'), [0, [0xff, 0x51, 3, 0x09, 0x27, 0xc0]], [0, [0xff, 0x58, 4, 3, 2, 24, 8]], [0, [0xff, 0x59, 2, 0xfd, 1]]]), trk([name('Flute 1'), [0, [0xc0, 73]], ...note(0, 480, 72), ...note(480, 960, 74)]), trk([name('x'), [0, [0xc1, 42]], ...note(0, 1440, 48, 80, 1)])]));
    expect(t.title).toBe('Song'); expect(t.tempo[0].bpm).toBeCloseTo(100, 1); expect(t.sigs[0]).toEqual({ t: 0, beats: 3, unit: 4 }); expect(t.key).toEqual({ fifths: -3, minor: true });
    expect(match(t)).toEqual(['fl', 'vc']);
    const s = arrange(t, match(t));
    expect(s.parts.map((p) => p.inst)).toEqual(['vc', 'fl']); expect(s.tonic).toBe('C'); expect(s.mode).toBe('minor'); expect(s.bars[0]).toMatchObject({ beats: 3, unit: 4 }); expect(s.pulse).toBe(1); expect(s.inbar).toBe(3);
  });
  it('turns one piano track into an orchestra', () => {
    const t = readMidi(midi([trk(piano(40))])), r = match(t), s = arrange(t, r);
    expect(r).toEqual(['all']); expect(s.bpm).toBe(120); // the file names no speed
    const who = s.parts.map((p) => p.inst); for (const i of ['vn1', 'va', 'vc', 'fl', 'cl', 'tpt', 'timp']) expect(who).toContain(i);
    // every written note is still played by someone
    const heard = new Set(s.parts.flatMap((p) => p.notes.map((n) => `${n.t.toFixed(2)}/${n.pitch}`)));
    for (const n of t.parts[0].notes) expect(heard.has(`${n.t.toFixed(2)}/${n.pitch}`)).toBe(true);
    // the music grows, so the end has more players than the beginning
    const busy = (a: number, b: number) => s.parts.filter((p) => p.notes.some((n) => n.t >= a && n.t < b)).length; expect(busy(128, 160)).toBeGreaterThan(busy(0, 16));
  });
  it('keeps the drums an orchestra has, and drops the rest', () => {
    const t = readMidi(midi([trk([...note(0, 100, 36, 90, 9), ...note(480, 100, 38, 90, 9), ...note(960, 100, 49, 90, 9), ...note(960, 100, 42, 90, 9)]), trk([[0, [0xc0, 48]], ...note(0, 1900, 60)])]));
    expect(match(t)).toEqual(['drums', 'strings']);
    expect(arrange(t, match(t)).parts.map((p) => [p.inst, p.notes.length])).toEqual([['vn1', 1], ['cym', 1], ['bd', 1]]);
    const only = readMidi(midi([trk(note(0, 100, 38, 90, 9))])); expect(match(only)).toEqual(['none']);
  });
  it('knows part names in several languages', () => {
    const say = (n: string[]) => match({ title: '', composer: '', printed: true, parts: n.map((x) => ({ name: x, program: null, drums: false, notes: [] })), tempo: [], sigs: [], key: null, length: 1 });
    expect(say(['Flöte', 'Hautbois', 'Klarinette in B', 'Fagott', 'Corno in F', 'Tromba', 'Posaune', 'Pauken', 'Violine I', 'Violine II', 'Bratsche', 'Violoncello', 'Kontrabass'])).toEqual(['fl', 'ob', 'cl', 'bn', 'hn', 'tpt', 'tbn', 'timp', 'vn1', 'vn2', 'va', 'vc', 'db']);
    expect(say(['Violin', 'Violin', 'Viola', 'Cello'])).toEqual(['vn1', 'vn2', 'va', 'vc']); expect(say(['Violoncelles', 'Violoncello 2', 'Contrebasses', 'Altos', 'Violons 2', 'Cors en Fa', 'Alto Sax'])).toEqual(['vc', 'vc', 'db', 'va', 'vn2', 'hn', 'cl']);
    expect(say(['Piano, right hand', 'Piano, left hand'])).toEqual(['all', 'all']); expect(say(['Violin', 'Piano'])).toEqual(['vn1', 'strings']);
  });
  it('plays a very long piece from where you like, and stops in time', () => {
    const t = readMidi(midi([trk(Array.from({ length: 3000 }, (_, i) => note(i * 480, 400, 60 + (i % 12))).flat())]));
    const c = clockOf(t); expect(c.total).toBeCloseTo(1500, -1);
    const s = arrange(t, ['vn1'], 300); expect(s.seconds).toBeLessThanOrEqual(481); expect(s.parts[0].notes[0].t).toBe(0); expect(s.length).toBeLessThan(970);
  });
  it('smooths a recorded performance with a thousand tempo marks', () => {
    const marks: Ev[] = Array.from({ length: 1000 }, (_, i) => { const us = Math.round(6e7 / (100 + 12 * Math.sin(i))); return [i * 60, [0xff, 0x51, 3, us >> 16, (us >> 8) & 255, us & 255]]; });
    const t = readMidi(midi([trk(marks), trk(piano(31))])), s = arrange(t, match(t));
    expect(s.tempo.length).toBeLessThanOrEqual(s.bars.length); for (const x of s.tempo) expect(Math.abs((x.f * s.bpm) / 100 - 1)).toBeLessThan(0.15);
  });
  it('gives what it can from a damaged file, and says no kindly to other things', async () => {
    const good = midi([trk(piano(8))]); expect(readMidi(good.slice(0, good.length * 0.6)).parts[0].notes.length).toBeGreaterThan(50);
    let k = 1; const dice = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (let r = 0; r < 400; r++) { const b = good.slice(); for (let i = 0; i < 12; i++) b[(dice() * b.length) | 0] = (dice() * 256) | 0; try { const t = readMidi(b), s = arrange(t, match(t)); expect(Number.isFinite(s.length)).toBe(true); } catch (e) { expect(String((e as Error).constructor.name)).toBe('Unreadable'); } }
    for (const [b, re] of [[str('%PDF-1.4'), /PDF/], [str('ID3....'), /recording/], [[], /empty/], [str('hello'), /MIDI/], [str('<html></html>'), /MusicXML/], [str('PK\x03\x04zzzz'), /damaged/]] as [number[], RegExp][]) await expect(readMusic(file(new Uint8Array(b)))).rejects.toThrow(re);
    expect((await readMusic(file(good))).title).toBe('my song');
  });
  it('hears the key', () => { const t = readMidi(midi([trk([62, 64, 66, 67, 69, 71, 73, 74, 69, 66, 62].flatMap((p, i) => note(i * 480, 470, p)))])); expect(guessKey(t.parts)).toEqual({ fifths: 2, minor: false }); });
});

const n = (step: string, oct: number, d: number, more = '') => `<note><pitch><step>${step}</step><octave>${oct}</octave></pitch><duration>${d}</duration><voice>1</voice>${more}</note>`;
const xml = `<?xml version="1.0"?><!DOCTYPE score-partwise PUBLIC "x" "http://example.com/x.dtd" [<!ENTITY a "boom">]><score-partwise><work><work-title>Tom &amp; J</work-title></work><identification><creator type="composer">A. Person</creator></identification>
<part-list><score-part id="P1"><part-name>Clarinet in Bb</part-name></score-part><score-part id="P2"><part-name>Piano</part-name></score-part></part-list>
<part id="P1"><measure number="1"><attributes><divisions>2</divisions><key><fifths>2</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><transpose><chromatic>-2</chromatic></transpose></attributes><barline location="left"><repeat direction="forward"/></barline><direction><direction-type><dynamics><p/></dynamics></direction-type><sound tempo="90"/></direction>${n('D', 5, 4)}${n('E', 5, 4, '<tie type="start"/>')}</measure>
<measure number="2"><barline location="left"><ending number="1" type="start"/></barline>${n('E', 5, 8, '<tie type="stop"/>')}<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline></measure>
<measure number="3"><barline location="left"><ending number="2" type="start"/></barline>${n('D', 5, 8, '<notations><fermata/></notations>')}<barline location="right"><ending number="2" type="stop"/></barline></measure></part>
<part id="P2">${[1, 2, 3].map((m) => `<measure number="${m}">${m === 1 ? '<attributes><divisions>1</divisions><key><fifths>0</fifths><mode>major</mode></key><staves>2</staves></attributes>' : ''}${n('G', 4, 4, '<staff>1</staff>')}<note><chord/><pitch><step>E</step><alter>-1</alter><octave>4</octave></pitch><duration>4</duration><staff>1</staff></note><backup><duration>4</duration></backup>${n('C', 3, 4, '<staff>2</staff>')}</measure>`).join('')}</part></score-partwise>`;

describe('opening MusicXML', () => {
  it('reads transposition, repeats, endings, ties, dynamics and staves', () => {
    const t = readXml(xml); expect(t.title).toBe('Tom & J'); expect(t.composer).toBe('A. Person'); expect(t.parts.map((p) => p.name)).toEqual(['Clarinet in Bb', 'Piano, right hand', 'Piano, left hand']);
    expect(t.bars!.map((b) => b.t)).toEqual([0, 4, 8, 12]); expect(t.length).toBe(16);
    const c = t.parts[0].notes; expect(c.map((x) => [x.t, x.pitch])).toEqual([[0, 72], [2, 74], [8, 72], [10, 74], [12, 72]]); expect(c[0].v).toBeCloseTo(0.38); expect(c[1].d).toBe(6);
    expect(t.parts[1].notes.map((x) => x.pitch)).toEqual([63, 67, 63, 67, 63, 67, 63, 67]);
    const s = arrange(t, match(t)); expect(s.bpm).toBe(90); expect(s.holds).toEqual([{ t: 12, end: 16 }]); expect(s.tonic).toBe('C');
  });
  it('opens a compressed score, wherever it hides inside', async () => {
    const names = ['META-INF/container.xml', 'in/score.xml'], data = ['<container><rootfiles><rootfile full-path="in/score.xml"/></rootfiles></container>', xml].map((x) => new Uint8Array(str(x)));
    const le = (v: number, k: number) => Array.from({ length: k }, (_, i) => (v >>> (8 * i)) & 255); const out: number[] = [], dir: number[] = [];
    names.forEach((nm, i) => { const z = [...deflateRawSync(data[i])], at = out.length; out.push(...le(0x04034b50, 4), ...le(20, 2), 0, 0, 8, 0, ...le(0, 8), ...le(z.length, 4), ...le(data[i].length, 4), ...le(nm.length, 2), 0, 0, ...str(nm), ...z); dir.push(...le(0x02014b50, 4), ...le(20, 2), ...le(20, 2), 0, 0, 8, 0, ...le(0, 8), ...le(z.length, 4), ...le(data[i].length, 4), ...le(nm.length, 2), ...le(0, 12), ...le(at, 4), ...str(nm)); });
    const b = new Uint8Array([...out, ...dir, ...le(0x06054b50, 4), 0, 0, 0, 0, ...le(2, 2), ...le(2, 2), ...le(dir.length, 4), ...le(out.length, 4), 0, 0]);
    expect((await readMusic(file(b, 'x.mxl'))).parts.length).toBe(3);
  });
});
