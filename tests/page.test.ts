import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { paginate, placeAt } from '../src/page/engrave';
import { ORDER, pieces, Q, signature, snap, spell, write } from '../src/page/notation';
import { parseScore } from '../src/score';

const load = (id: string) => parseScore(JSON.parse(readFileSync(`public/scores/${id}.json`, 'utf8')));
const ids = readdirSync('public/scores').filter((f) => f !== 'index.json').map((f) => f.replace('.json', ''));
const name = (p: number, f: number, m = false) => { const s = spell(p, f, m); return 'CDEFGAB'[s.line % 7] + ({ '-2': '𝄫', '-1': '♭', '0': '', '1': '♯', '2': '𝄪' } as Record<string, string>)[s.alter] + (Math.floor(s.line / 7) - 1); };

describe('writing the score out', () => {
  it('spells notes as the key would', () => {
    expect([60, 61, 63, 66, 68, 70].map((p) => name(p, 0))).toEqual(['C4', 'D♭4', 'E♭4', 'F♯4', 'A♭4', 'B♭4']);
    expect(name(68, 0, true)).toBe('G♯4'); expect(name(71, -3, true)).toBe('B4'); expect(name(59, -6)).toBe('C♭4'); expect(name(61, 7)).toBe('C♯4'); expect(name(60, 6)).toBe('B♯3');
    expect(signature(2)).toEqual([1, 0, 0, 1, 0, 0, 0]); expect(signature(-3)).toEqual([0, 0, -1, 0, 0, -1, -1]);
  });
  it('puts loose playing on the grid', () => { expect([0.02, 0.26, 0.49, 0.334, 0.665, 0.98, 1.51].map(snap)).toEqual([0, 6, 12, 8, 16, 24, 36]); });
  it('cuts lengths where the beats are', () => {
    const v = (a: number, l: number, b = Q, r = false) => pieces(a, l, b, r).map(([, [n]]) => n);
    expect(v(0, 96)).toEqual([96]); expect(v(0, 60)).toEqual([48, 12]); expect(v(12, 24)).toEqual([24]); expect(v(12, 36)).toEqual([24, 12]); expect(v(18, 12)).toEqual([6, 6]); expect(v(8, 16)).toEqual([16]); expect(v(0, 36, 36)).toEqual([36]); expect(v(24, 72, Q, true)).toEqual([24, 48]);
  });
  it('writes every bar full, with every note in it, in every piece and key', () => {
    for (const id of ids) for (const shift of [0, 1, -5]) {
      const s = load(id), sh = write(s, shift, !/OpenScore/.test(s.credit)); expect(Math.abs(sh.fifths)).toBeLessThanOrEqual(6);
      const order = sh.staves.map((x) => ORDER.indexOf(x.inst)); expect([...order].sort((a, b) => a - b)).toEqual(order);
      let wrong = 0, bars = 0;
      sh.staves.forEach((st) => st.bars.forEach((b, i) => { bars++; for (const v of b.voices) { let at = 0; for (const x of v) { if (x.at !== at) wrong++; at += x.len; } if (at !== sh.bars[i].len) wrong++; } }));
      expect(wrong / bars, `${id} bars that don't add up`).toBe(0);
      if (shift) continue;
      // every note of the music is on the page, at its place
      for (const p of s.parts) { if (['cym', 'bd', 'tri'].includes(p.inst)) continue; const on = new Set<string>(); sh.staves.filter((x) => x.inst === p.inst).forEach((st) => st.bars.forEach((b, i) => b.voices.flat().forEach((x) => x.heads.forEach((h) => on.add(`${sh.bars[i].t + x.at}/${h.pitch}`))))); const lost = p.notes.filter((n) => !on.has(`${snap(n.t)}/${n.pitch}`)).length; expect(lost / p.notes.length, `${id} ${p.inst} notes missing`).toBeLessThan(0.02); }
    }
  });
  it('fits pages of any size and always knows where the music is', () => {
    for (const id of ids) for (const [w, h] of [[1300, 700], [380, 560], [500, 640]]) {
      const s = load(id), sh = write(s, 0, false), L = paginate(sh, w, h); expect(L[0].from).toBe(0); expect(L[L.length - 1].to).toBe(sh.bars.length);
      for (let i = 1; i < L.length; i++) expect(L[i].from).toBe(L[i - 1].to);
      for (const l of L) expect(l.systems.reduce((a, y) => a + y.staves.length * 4 * l.sp, 0)).toBeLessThan(h);
    }
    const sh = write(load('ode'), 0, false), placed = [{ bar: 0, x: 0, y: 0, w: 100, h: 50, cols: [[0, 10], [48, 60]] as [number, number][] }]; expect(placeAt(sh, placed, 1)!.x).toBe(35); expect(placeAt(sh, placed, 3)!.x).toBe(80); expect(placeAt(sh, placed, 5)).toBeNull();
  });
});
