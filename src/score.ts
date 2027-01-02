import { steadyJson } from './wait';
import type { Group, Inst, Note, PieceInfo, Score } from './types';

const ART = ['sus', 'stac', 'pizz', 'trem'] as const;

export const asset = (path: string) => new URL(path, document.baseURI).href;

export async function loadIndex(): Promise<PieceInfo[]> {
  return steadyJson(asset('scores/index.json'));
}

export async function loadScore(id: string): Promise<Score> {
  return parseScore(await steadyJson(asset(`scores/${id}.json`)));
}

export function parseScore(raw: any): Score {
  const parts = raw.parts.map((p: any) => ({
    inst: p.inst as Inst,
    notes: p.notes.map(([t, d, pitch, v, art, desk]: number[]): Note => ({
      t: t / 1000, d: d / 1000, pitch, v: v / 100, art: ART[art & 7], slur: (art & 8) > 0, desk,
    })),
  }));
  const holds = raw.holds.map((h: number) => {
    const t = h / 1000;
    let end = t;
    for (const p of parts) for (const n of p.notes) {
      if (n.t > t + 0.01) break;
      if (n.t + n.d > t + 0.05) end = Math.max(end, Math.min(n.t + n.d, t + 8));
    }
    return { t, end };
  }).filter((h: { t: number; end: number }) => h.end > h.t + 0.1);
  return {
    ...raw,
    length: raw.length / 1000,
    bars: raw.bars.map(([t, beats, unit]: number[]) => ({ t: t / 1000, beats, unit })),
    tempo: raw.tempo.map(([t, f]: number[]) => ({ t: t / 1000, f })),
    holds,
    cues: raw.cues.map(([t, group]: [number, Group]) => ({ t: t / 1000, group })),
    parts,
  };
}

/** The written speed at a place in the score, in quarter notes a second. */
export function writtenRate(score: Score, pos: number): number {
  let f = 1;
  for (const m of score.tempo) if (m.t <= pos + 1e-6) f = m.f; else break;
  return (score.bpm * f) / 60;
}

export function barAt(score: Score, pos: number): number {
  let lo = 0, hi = score.bars.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (score.bars[mid].t <= pos + 1e-6) lo = mid; else hi = mid - 1;
  }
  return lo;
}

/** How loud the page asks for at a place, 0..1: used by the guided figure and the audience. */
export function writtenLevel(score: Score, pos: number, span = 2): number {
  let sum = 0, n = 0;
  for (const p of score.parts) {
    let lo = 0, hi = p.notes.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (p.notes[m].t < pos) lo = m + 1; else hi = m; }
    for (let i = lo; i < p.notes.length && p.notes[i].t < pos + span; i++) { sum += p.notes[i].v; n++; }
  }
  return n ? sum / n : 0.4;
}

/** What the composer wrote at the top. */
const MARKING: Record<string, string> = {
  beethoven5: 'Allegro con brio', ode: 'Allegro assai', allegretto: 'Allegretto', brandenburg: 'Allegro', nachtmusik: 'Allegro', figaro: 'Presto', williamtell: 'Allegro vivace',
  auldlangsyne: 'Andante con moto', happybirthday: 'Tempo di valse', carmen: 'Allegro giocoso', swanlake: 'Moderato', newworld: 'Allegro con fuoco', hallelujah: 'Allegro', spring: 'Allegro', mountainking: 'Alla marcia',
};
const PACES: [number, string][] = [[50, 'Largo'], [66, 'Adagio'], [92, 'Andante'], [112, 'Moderato'], [150, 'Allegro'], [180, 'Vivace'], [999, 'Presto']];
/** The speed in a word: the composer's own where there is one, else a guess from the beat. */
export function marking(s: Score): string {
  if (MARKING[s.id]) return MARKING[s.id];
  const bpm = s.pulse >= 2 ? s.bpm * 0.8 : s.bpm / s.pulse; return PACES.find(([k]) => bpm < k)![1];
}
