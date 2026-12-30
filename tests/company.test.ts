import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Entries, Lines, SIDE, Temper } from '../src/company';
import type { Feeling } from '../src/company';
import { parseScore } from '../src/score';

const ids = readdirSync('public/scores').filter((f) => f !== 'index.json').map((f) => f.replace('.json', ''));
const load = (id: string) => parseScore(JSON.parse(readFileSync(`public/scores/${id}.json`, 'utf8')));
const flat = { level: 0.5, aim: 0, pull: 0, raised: false, resting: false };

describe('entries', () => {
  it('glow in time, one at a time, and answer the right gesture', () => {
    for (const id of ids) {
      const s = load(id), e = new Entries(s), lazy = new Entries(s); let hits = 0, wrong = 0;
      for (const x of e.list) { expect(x.insts.length, id).toBeGreaterThan(0); }
      for (let i = 1; i < e.list.length; i++) expect(e.list[i].t - e.list[i - 1].t).toBeGreaterThanOrEqual(s.pulse * 6);
      for (let pos = 0; pos < s.length; pos += 0.05) {
        const c = e.coming(pos), beat = pos % s.pulse < 0.05; lazy.coming(pos);
        if (c) { expect(c.glow).toBeGreaterThanOrEqual(0); expect(c.glow).toBeLessThanOrEqual(1); }
        const side = c ? SIDE[c.entry.groups[0]] : 0;
        if (e.answer(pos, { ...flat, aim: side * 0.6, pull: side ? 0.7 : 0 }, beat)) hits++;
        // beating without looking at anyone never counts for the players at the sides
        const l = lazy.answer(pos, flat, beat); if (l && l.groups.every((g) => SIDE[g])) wrong++;
      }
      expect(hits, id).toBe(e.list.length); expect(e.given).toBe(e.offered); expect(wrong, id).toBe(0);
    }
  });
});

describe('temper', () => {
  const live = (ratio: (t: number) => number, secs = 120) => { const p = new Temper(), out: (Feeling & { t: number })[] = []; for (let t = 0; t < secs; t += 1 / 60) { const f = p.update(1 / 60, ratio(t), 0.95, t); if (f) out.push({ ...f, t }); } return out; };
  it('smiles at steady playing, and not too often', () => { const f = live(() => 1.02); expect(f.every((x) => x.kind === 'beam')).toBe(true); expect(f.length).toBeGreaterThan(0); expect(f.length).toBeLessThan(4); });
  it('lets one mad dash pass', () => { expect(live((t) => (t > 30 && t < 36 ? 1.8 : 1)).filter((x) => x.kind === 'grumble')).toEqual([]); });
  it('mutters when it keeps happening, then forgives at once', () => {
    const f = live((t) => ((t > 30 && t < 36) || (t > 45 && t < 51) ? 1.8 : 1)).filter((x) => x.kind !== 'beam');
    expect(f.map((x) => x.kind)).toEqual(['grumble', 'forgive']); expect(f[1].t - 51).toBeLessThan(4);
  });
  it('never says the same thing twice, nor speaks for players who aren’t there', () => {
    const l = new Lines((i) => i === 'vn1'), said: string[] = []; for (const k of ['grumble_fast', 'grumble_slow', 'forgive_fast', 'beam_steady', 'hold']) for (let s = l.pick(k); s; s = l.pick(k)) said.push(s);
    expect(new Set(said).size).toBe(said.length); expect(said.join()).not.toMatch(/bassoon|horn|cell|viola|timpan/i);
  });
});
