import { asset } from '../score';
import type { Inst, Note } from '../types';

/** [offset, bytes, pitch, cents, layer, loopStart, loopEnd, quietness] */
type Clip = [number, number, number, number, number, number, number, number];
type Manifest = Record<string, { bytes: Record<string, number>; clips: Record<string, Clip[]> }>;

interface Zone { key: number; cents: number; layer: number; from: number; to: number; gain: number; buffer: AudioBuffer }

/** Lowest and highest notes each instrument can really play. */
export const RANGE: Record<string, [number, number]> = {
  vn: [55, 98], svn: [55, 100], va: [48, 88], vc: [36, 79], db: [24, 62], fl: [59, 98], picc: [73, 108], ob: [58, 91], cl: [49, 94],
  bn: [34, 76], hn: [34, 79], tpt: [52, 86], tbn: [34, 73], tba: [24, 63], harp: [24, 103], timp: [40, 57], hpsi: [26, 88],
};

export const fileOf = (inst: Inst): string => (inst === 'vn1' || inst === 'vn2' ? 'vn' : inst);
const UNPITCHED = new Set(['cym', 'bd', 'tri']);

/** Brings a transposed note back into the instrument's range by whole octaves. */
export function fold(file: string, pitch: number): number {
  const r = RANGE[file];
  if (!r) return pitch;
  while (pitch < r[0]) pitch += 12;
  while (pitch > r[1]) pitch -= 12;
  return pitch;
}

export interface Voice { stop(at: number, release?: number): void }

export interface Player {
  out: AudioNode;
  cents: number;
  late: number;
  gain: number;
  /** Reads the recording next door, so that two players never share one. */
  shift: number;
}

export class Sampler {
  private manifest!: Manifest;
  private zones = new Map<string, Map<string, Zone[]>>();
  private turn = 0;
  voices = 0;

  constructor(private ctx: BaseAudioContext) {}

  async open(): Promise<void> {
    this.manifest ??= await (await fetch(asset('samples/manifest.json'))).json();
  }

  /** The recordings a piece needs that aren't here yet, by instrument and way of playing. */
  private missing(insts: Inst[], arts: Map<string, Set<string>>): [string, string][] {
    const out: [string, string][] = [];
    for (const f of new Set(insts.map(fileOf))) for (const art of Object.keys(this.manifest[f].clips)) {
      if (art.endsWith('.more')) continue;
      // short notes are always useful: quick long notes borrow them
      if (art !== 'sus' && art !== 'stac' && !arts.get(f)?.has(art)) continue;
      if (!this.zones.get(f)?.has(art)) out.push([f, art]);
    }
    return out;
  }

  /** Second takes of the same notes, so that repeats don't sound stamped. Quietly, once the music is on its way. */
  async loadMore(insts: Inst[]): Promise<void> {
    for (const f of new Set(insts.map(fileOf))) for (const [art, list] of this.zones.get(f) ?? []) {
      const name = `${art}.more`; if (!this.manifest[f].clips[name] || this.extra.has(`${f}.${name}`)) continue;
      this.extra.add(`${f}.${name}`);
      try { list.push(...(await this.fetchZones(f, name))); list.sort((a, b) => a.key - b.key); } catch { return; }
    }
  }
  private extra = new Set<string>();

  private async fetchZones(f: string, name: string): Promise<Zone[]> {
    const raw = await fetchRetry(asset(`samples/${f}.${name}.bin`)), limit = name === 'sus' ? 60 : 25;
    return Promise.all(this.manifest[f].clips[name].map(async ([off, len, key, cents, layer, from, to, quiet]) => ({ key, cents: Math.max(-limit, Math.min(limit, cents)), layer, from, to, gain: Math.min(3, quiet), buffer: await this.ctx.decodeAudioData(raw.slice(off, off + len)) })));
  }

  async load(insts: Inst[], arts: Map<string, Set<string>>, progress: (part: number) => void): Promise<void> {
    const queue = this.missing(insts, arts), total = queue.reduce((n, [f, a]) => n + this.manifest[f].bytes[a], 0) || 1;
    let done = 0;
    const work = async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const [f, art] = job, list = (await this.fetchZones(f, art)).sort((a, b) => a.key - b.key);
        if (!this.zones.has(f)) this.zones.set(f, new Map());
        this.zones.get(f)!.set(art, list);
        done += this.manifest[f].bytes[art];
        progress(done / total);
      }
    };
    await Promise.all([work(), work(), work(), work()]);
    progress(1);
  }

  has(inst: Inst): boolean { return this.zones.has(fileOf(inst)); }

  private pick(file: string, art: string, pitch: number, loud: number, shift: number): Zone | null {
    const kinds = this.zones.get(file);
    if (!kinds) return null;
    const list = kinds.get(art)?.length ? kinds.get(art)! : kinds.get('sus');
    if (!list?.length) return null;
    const layer = loud > 0.6 ? 1 : 0;
    let best: Zone[] = [], cost = 1e9;
    for (const z of list) {
      const c = Math.abs(z.key - (pitch + shift)) + (z.layer === 2 || z.layer === layer ? 0 : 7);
      if (c < cost - 1e-6) { cost = c; best = [z]; } else if (c < cost + 1e-6) best.push(z);
    }
    return best[this.turn++ % best.length];
  }

  /**
   * Sounds one note for one player.
   * @param loud 0..1, already combining the page and the conductor
   */
  play(inst: Inst, note: Pick<Note, 'pitch' | 'art' | 'slur'>, loud: number, at: number, p: Player): Voice | null {
    const file = fileOf(inst);
    const pitch = UNPITCHED.has(file) ? 60 : fold(file, note.pitch);
    const z = this.pick(file, note.art, pitch, loud, p.shift);
    if (!z) return null;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = z.buffer;
    src.playbackRate.value = 2 ** ((pitch - z.key) / 12 + (p.cents - z.cents) / 1200);
    if (z.to > 0) { src.loop = true; src.loopStart = z.from; src.loopEnd = z.to; }
    const env = ctx.createGain();
    const amp = z.gain * p.gain * 10 ** (((Math.min(1, loud) - 1) * 26) / 20);
    const t = Math.max(at + p.late, ctx.currentTime + 0.002);
    const held = z.to > 0;
    const attack = !held ? 0.002 : note.slur ? 0.06 : 0.012 + 0.05 * (1 - loud);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(amp, t + attack);
    src.connect(env).connect(p.out);
    src.start(t, note.slur && held ? 0.11 : 0);
    this.voices++;
    src.onended = () => { this.voices--; env.disconnect(); };
    const rings = file === 'harp' || file === 'cym' || file === 'tri' || file === 'bd' || file === 'timp';
    let over = false;
    return {
      stop: (when, release) => {
        if (over) return;
        over = true;
        const tail = release ?? (rings ? 0.9 : held ? (note.slur ? 0.12 : 0.17) : 0.1);
        const e = Math.max(when + p.late, t + (held ? attack : 0.09));
        env.gain.setTargetAtTime(0, e, tail / 3);
        src.stop(e + tail * 2.2);
      },
    };
  }
}

async function fetchRetry(url: string): Promise<ArrayBuffer> {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${r.status} for ${url}`);
      return await r.arrayBuffer();
    } catch (e) {
      if (i >= 2) throw e;
      await new Promise((r) => setTimeout(r, 500 * 2 ** i));
    }
  }
}
