import { asset } from '../score';
import type { Inst, Note } from '../types';

/** [offset, bytes, pitch, cents, layer, loopStart, loopEnd, quietness] */
type Clip = [number, number, number, number, number, number, number, number];
type Manifest = Record<string, { bytes: number; clips: Record<string, Clip[]> }>;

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

  /** Bytes still to fetch for a piece. */
  size(insts: Inst[]): number {
    return [...new Set(insts.map(fileOf))].filter((f) => !this.zones.has(f)).reduce((n, f) => n + this.manifest[f].bytes, 0);
  }

  async load(insts: Inst[], arts: Map<string, Set<string>>, light: boolean, progress: (part: number) => void): Promise<void> {
    const files = [...new Set(insts.map(fileOf))].filter((f) => !this.zones.has(f));
    const total = files.reduce((n, f) => n + this.manifest[f].bytes, 0) || 1;
    let done = 0;
    const queue = [...files];
    const work = async () => {
      for (let f = queue.shift(); f; f = queue.shift()) {
        const raw = await fetchRetry(asset(`samples/${f}.bin`));
        const kinds = new Map<string, Zone[]>();
        const jobs: Promise<void>[] = [];
        for (const [art, clips] of Object.entries(this.manifest[f].clips)) {
          if (art !== 'sus' && art !== 'stac' && !arts.get(f)?.has(art)) continue;
          const list: Zone[] = [];
          kinds.set(art, list);
          const seen = new Set<string>();
          for (const [off, len, key, cents, layer, from, to, quiet] of clips) {
            // phones keep one recording per pitch and strength
            const id = `${key}/${layer}`;
            if (light && seen.has(id)) continue;
            seen.add(id);
            jobs.push(this.ctx.decodeAudioData(raw.slice(off, off + len)).then((buffer) => {
              const limit = art === 'sus' ? 60 : 25;
              list.push({ key, cents: Math.max(-limit, Math.min(limit, cents)), layer, from, to, gain: Math.min(3, quiet), buffer });
            }));
          }
        }
        await Promise.all(jobs);
        for (const l of kinds.values()) l.sort((a, b) => a.key - b.key);
        this.zones.set(f, kinds);
        done += this.manifest[f].bytes;
        progress(done / total);
      }
    };
    await Promise.all([work(), work(), work()]);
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
