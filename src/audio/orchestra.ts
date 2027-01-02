import type { Group, Inst, Note, Score, SizeId } from '../types';
import { GROUP } from '../types';
import type { Follower } from '../conduct/follower';
import { applause, ECHO, hallResponse } from './hall';
import type { Echo } from './hall';
import { fileOf, Sampler } from './sampler';
import type { Player, Voice } from './sampler';

/** Players on stage for each size: chamber, small, classical, symphony. */
export const SEATS: Record<Inst, [number, number, number, number]> = {
  vn1: [1, 6, 10, 14], vn2: [1, 5, 8, 12], svn: [1, 1, 1, 1], va: [1, 4, 6, 10], vc: [1, 3, 5, 8], db: [1, 2, 4, 6],
  fl: [1, 1, 2, 2], picc: [1, 1, 1, 1], ob: [1, 1, 2, 2], cl: [1, 1, 2, 2], bn: [1, 1, 2, 2],
  hn: [1, 2, 2, 4], tpt: [1, 1, 2, 3], tbn: [1, 1, 2, 3], tba: [1, 1, 1, 1],
  timp: [1, 1, 1, 1], cym: [1, 1, 1, 1], bd: [1, 1, 1, 1], tri: [1, 1, 1, 1], harp: [1, 1, 1, 1], hpsi: [1, 1, 1, 1],
};

/** Recordings layered per written note. The string recordings already hold several players each. */
const LAYERS: Partial<Record<Inst, [number, number, number, number]>> = {
  vn1: [1, 1, 2, 3], vn2: [1, 1, 2, 3], va: [1, 1, 2, 2], vc: [1, 1, 2, 2], db: [1, 1, 2, 3],
};

/** Where each instrument sits (-1 left .. 1 right), how far back, and how loud its recordings need to be. */
const PLACE: Record<Inst, { pan: number; far: number; trim: number }> = {
  vn1: { pan: -0.62, far: 0.2, trim: 0 }, vn2: { pan: -0.3, far: 0.3, trim: -1 }, svn: { pan: -0.16, far: 0.05, trim: 2.5 },
  va: { pan: 0.16, far: 0.3, trim: -0.5 }, vc: { pan: 0.45, far: 0.25, trim: 0 }, db: { pan: 0.7, far: 0.45, trim: 1 },
  fl: { pan: -0.12, far: 0.5, trim: -3.5 }, picc: { pan: -0.2, far: 0.55, trim: -8 }, ob: { pan: 0.12, far: 0.5, trim: -4.5 },
  cl: { pan: -0.14, far: 0.6, trim: -4 }, bn: { pan: 0.16, far: 0.6, trim: -3.5 }, hn: { pan: -0.42, far: 0.8, trim: -3 },
  tpt: { pan: 0.24, far: 0.75, trim: -5 }, tbn: { pan: 0.46, far: 0.8, trim: -4 }, tba: { pan: 0.6, far: 0.8, trim: -3 },
  timp: { pan: 0.02, far: 0.9, trim: 1 }, cym: { pan: -0.2, far: 0.9, trim: -5 }, bd: { pan: -0.26, far: 0.95, trim: 1 }, tri: { pan: -0.14, far: 0.85, trim: -11 },
  harp: { pan: -0.7, far: 0.5, trim: 2 }, hpsi: { pan: 0.05, far: 0.35, trim: -7 },
};

/** Which way to lean for each group: matches the seats on stage. */
export const AIM: Record<Group, number> = { 'high strings': -0.7, 'low strings': 0.7, woodwinds: 0, brass: 0.1, percussion: 0, harp: -0.8 };

interface Section { inst: Inst; bus: GainNode; tone: BiquadFilterNode; dry: GainNode; wet: GainNode; players: Player[]; next: number; live: { end: number; voice: Voice }[]; /** The part is never divided, so the whole section plays it. */ whole: boolean; /** A little extra for players who were brought in, in decibels, fading. */ lift: number }

export interface Struck { inst: Inst; note: Note; whole?: boolean; at: number; loud: number; seconds: number }

/** Head room, so that the loudest chords never clip. */
const TOP = 0.84;

const db = (x: number) => 10 ** (x / 20);

export class Orchestra {
  readonly ctx: AudioContext;
  readonly sampler: Sampler;
  readonly out: GainNode;
  /** What reaches the room. Muting stops here, so the figures still glow and a clip still has its sound. */
  private speaker: GainNode;
  /** What the conductor asks for right now. */
  level = 0.5;
  aim = 0;
  pull = 0;
  /** Semitones up or down. */
  key = 0;
  onNote: (n: Struck) => void = () => {};

  private sections = new Map<Inst, Section>();
  private master: GainNode;
  private room: ConvolverNode;
  private send: GainNode;
  private house: GainNode;
  private limiter: DynamicsCompressorNode;
  private meter: AnalyserNode;
  private clap: AudioBuffer | null = null;
  private size: SizeId = 2;
  private score: Score | null = null;
  private tuning: Voice[] = [];
  private shaped = 0;
  private responses = new Map<string, AudioBuffer>();
  private place: Echo = 'wooden';

  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    const c = this.ctx;
    this.sampler = new Sampler(c);
    this.master = c.createGain();
    this.house = c.createGain();
    this.send = c.createGain();
    this.room = c.createConvolver();
    this.room.normalize = false;
    this.limiter = c.createDynamicsCompressor();
    this.limiter.threshold.value = -9;
    this.limiter.knee.value = 8;
    this.limiter.ratio.value = 9;
    this.limiter.attack.value = 0.004;
    this.limiter.release.value = 0.22;
    this.out = c.createGain();
    this.out.gain.value = TOP;
    this.meter = c.createAnalyser();
    this.meter.fftSize = 1024;
    this.send.connect(this.room).connect(this.master);
    this.master.connect(this.limiter).connect(this.out).connect(this.meter);
    this.house.connect(this.out);
    this.speaker = c.createGain();
    this.out.connect(this.speaker).connect(c.destination);
    this.setSize(2);
  }

  /** The music's clock. It's the sound card's own, unless that one stands still. */
  get now(): number { return this.wall ? this.wall.at + (performance.now() - this.wall.t) / 1000 : this.ctx.currentTime; }
  private wall: { at: number; t: number } | null = null;
  private deaf = false;

  /**
   * Starts the sound, inside the tap that asked for it. False when the computer has nothing to play it on: no speakers, or a driver that
   * never answers. The clock then runs without them, because the whole performance hangs on it.
   */
  async wake(): Promise<boolean> {
    const c = this.ctx as AudioContext & { setSinkId?: (to: { type: 'none' }) => Promise<void> };
    void c.resume().catch(() => {});
    if (this.wall) return false;
    if (await this.runs(5)) return !this.deaf;
    if (c.setSinkId) { void c.setSinkId({ type: 'none' }).catch(() => {}); void c.resume().catch(() => {}); if (await this.runs(2)) { this.deaf = true; return false; } }
    this.wall = { at: c.currentTime, t: performance.now() }; this.sampler.off = true;
    return false;
  }
  /** Does the clock move? Time spent in another tab doesn't count: the sound sleeps there. */
  private async runs(secs: number): Promise<boolean> {
    const from = this.ctx.currentTime;
    for (let n = 0; n < secs * 20; ) { if (this.ctx.currentTime > from) return true; await new Promise((r) => setTimeout(r, 50)); if (!document.hidden) n++; }
    return false;
  }

  loudness(): number {
    const d = new Float32Array(this.meter.fftSize);
    this.meter.getFloatTimeDomainData(d);
    let e = 0;
    for (const v of d) e += v * v;
    return Math.sqrt(e / d.length);
  }

  setPlace(p: Echo): void { this.place = p; this.setSize(this.size); }

  setSize(size: SizeId): void {
    this.size = size;
    const secs = ECHO[this.place].seconds[size], name = this.place + size;
    if (!this.responses.has(name)) this.responses.set(name, hallResponse(this.ctx, secs, this.place));
    this.room.buffer = this.responses.get(name)!;
    this.send.gain.setTargetAtTime(ECHO[this.place].wet, this.now, 0.1);
    this.master.gain.setTargetAtTime(db([3.5, 1.5, 0, -1][size]), this.now, 0.2);
    for (const s of this.sections.values()) this.seat(s);
  }

  setScore(score: Score): void {
    this.silence(0.05);
    for (const s of this.sections.values()) { s.dry.disconnect(); s.wet.disconnect(); }
    this.sections.clear();
    this.score = score;
    const c = this.ctx;
    for (const { inst, notes } of score.parts) {
      const bus = c.createGain(), tone = c.createBiquadFilter(), dry = c.createGain(), wet = c.createGain();
      tone.type = 'lowpass';
      tone.Q.value = 0.3;
      tone.frequency.value = 9000;
      bus.connect(tone);
      tone.connect(dry).connect(this.master);
      tone.connect(wet).connect(this.send);
      const s: Section = { inst, bus, tone, dry, wet, players: [], next: 0, live: [], whole: GROUP[inst].endsWith('strings') && notes.every((n) => n.desk === 0), lift: 0 };
      this.sections.set(inst, s);
      this.seat(s);
    }
  }

  private seat(s: Section): void {
    const { pan, far, trim } = PLACE[s.inst];
    const n = LAYERS[s.inst]?.[this.size] ?? 1;
    const wide = [0.6, 0.8, 0.95, 1][this.size];
    s.dry.gain.value = db(trim - 5.5 * far);
    s.wet.gain.value = db(trim - 9 + 4.5 * far) * [0.7, 0.85, 1, 1.1][this.size];
    s.players = Array.from({ length: Math.max(n, 2) }, (_, i) => {
      const out = this.ctx.createStereoPanner();
      const spread = n > 1 ? (i / (n - 1) - 0.5) * 0.3 : i ? 0.08 : 0;
      out.pan.value = Math.max(-1, Math.min(1, pan * wide + spread));
      out.connect(s.bus);
      const k = [0, 1, -1][i % 3];
      return { out, cents: k * 6.5 + (i ? 1.5 : 0), late: i === 0 ? 0 : 0.006 + 0.007 * i, gain: 1 / Math.sqrt(n), shift: k * 2 };
    });
  }

  /** Articulations a piece needs, by recording file. */
  static arts(score: Score): Map<string, Set<string>> {
    const m = new Map<string, Set<string>>();
    for (const p of score.parts) for (const n of p.notes) {
      const f = fileOf(p.inst);
      if (!m.has(f)) m.set(f, new Set());
      m.get(f)!.add(n.art);
    }
    return m;
  }

  rewind(): void {
    for (const s of this.sections.values()) { s.next = 0; s.live = []; }
  }

  /** Goes to a place in the middle of the piece. */
  seek(pos: number): void {
    for (const s of this.sections.values()) {
      const notes = this.score!.parts.find((p) => p.inst === s.inst)!.notes, i = notes.findIndex((n) => n.t >= pos - 1e-3);
      s.next = i < 0 ? notes.length : i; s.live = [];
    }
  }

  /** Plays everything due in the next moment. Call often. */
  tick(f: Pick<Follower, 'state' | 'rate' | 'waitingAt' | 'pos' | 'limit'>, ahead = 0.1): void {
    if (!this.score) return;
    const now = this.now;
    this.shape(now);
    if (f.state === 'waiting') return;
    const rate = Math.max(0.05, f.rate);
    const running = f.state === 'playing' && f.waitingAt === null;
    const until = running ? Math.min(f.pos + rate * ahead, f.limit) : f.pos;
    const when = (t: number) => now + 0.012 + Math.max(0, (t - f.pos) / rate);

    for (const s of this.sections.values()) {
      const notes = this.score.parts.find((p) => p.inst === s.inst)!.notes;
      while (s.next < notes.length && notes[s.next].t < until - 1e-6) {
        const n = notes[s.next++];
        if (n.t < f.pos - 0.75) continue; // skipped while the page was asleep
        this.strike(s, n, when(n.t), n.d / rate);
      }
      // a held note keeps sounding until the music moves past its end
      s.live = s.live.filter((l) => {
        if (l.end > until - 1e-6 && f.state !== 'ended') return true;
        l.voice.stop(f.state === 'ended' ? now : when(l.end));
        return false;
      });
    }
  }

  private strike(s: Section, n: Note, at: number, seconds: number): void {
    // short written notes sound best on short recordings
    let art = n.art;
    if (art === 'sus' && !n.slur && seconds < 0.17) art = 'stac';
    const loud = Math.max(0.08, Math.min(1, n.v + (this.level - 0.5) * 0.62));
    const layers = LAYERS[s.inst]?.[this.size] ?? 1;
    const both = n.desk === 9 && layers === 1 && this.size > 0 ? 2 : layers;
    const pitch = n.pitch + (s.inst === 'cym' || s.inst === 'bd' || s.inst === 'tri' ? 0 : this.key);
    for (let i = 0; i < both; i++) {
      const p = layers === 1 ? s.players[both === 2 ? i : n.desk % 2] : s.players[i];
      const voice = this.sampler.play(s.inst, { pitch, art, slur: n.slur }, loud, at + Math.random() * 0.006, p);
      if (voice) s.live.push({ end: n.t + n.d, voice });
    }
    this.onNote({ inst: s.inst, note: n, whole: s.whole, at, loud, seconds });
  }

  /** The conductor's hands on the sound that is already in the air. */
  private shape(now: number): void {
    const base = -4.5 + 10 * this.level, fade = Math.exp(-Math.min(0.2, now - this.shaped) / 1.2);
    this.shaped = now;
    for (const s of this.sections.values()) {
      const away = Math.abs(PLACE[s.inst].pan * 1.25 - this.aim);
      const near = Math.exp(-(away * away) / 0.26);
      const lean = this.pull * (near * 5.5 - (1 - near) * 9);
      s.lift *= fade;
      s.bus.gain.setTargetAtTime(db(base + lean + s.lift), now, 0.07);
      const bright = 1500 + 11500 * Math.pow(Math.max(0, Math.min(1, this.level + (lean > 0 ? 0.1 : -0.12 * this.pull))), 1.4);
      s.tone.frequency.setTargetAtTime(bright, now, 0.09);
    }
  }

  /** Players who were brought in play like it. */
  lift(insts: Inst[], by = 3): void { for (const i of insts) { const s = this.sections.get(i); if (s) s.lift = by; } }

  /** How much a group is being favoured right now, -1..1. */
  favour(inst: Inst): number {
    const away = Math.abs(PLACE[inst].pan * 1.25 - this.aim);
    const near = Math.exp(-(away * away) / 0.26);
    return this.pull * (near * 2 - 1);
  }

  silence(release = 0.25): void {
    for (const s of this.sections.values()) { for (const l of s.live) l.voice.stop(this.now, release); s.live = []; }
    this.hush(release);
  }

  /** The oboe gives an A, and everybody finds it. */
  tuneUp(): void {
    if (!this.score) return;
    this.hush();
    const has = (i: Inst) => this.sections.has(i);
    const t = this.now + 0.05;
    this.level = 0.42;
    this.shape(this.now);
    const say = (inst: Inst, pitch: number, at: number, secs: number, loud: number, off = 0) => {
      const s = this.sections.get(inst);
      if (!s) return;
      const v = this.sampler.play(inst, { pitch, art: 'sus', slur: false }, loud, at, { ...s.players[0], cents: off });
      if (v) { v.stop(at + secs, 0.5); this.tuning.push(v); }
      this.onNote({ inst, note: { t: 0, d: secs, pitch, v: loud, art: 'sus', slur: false, desk: 0 }, at, loud, seconds: secs });
    };
    const first: Inst = has('ob') ? 'ob' : has('svn') ? 'svn' : 'vn1';
    say(first, 69, t, 3.2, 0.5);
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const open: [Inst, number[]][] = [['vn1', [69, 76, 62]], ['vn2', [69, 62, 55]], ['va', [57, 62, 48]], ['vc', [57, 50, 43]], ['db', [45, 38, 33]], ['cl', [69, 57]], ['fl', [69, 81]], ['bn', [57, 45]], ['hn', [57, 62]], ['tpt', [69, 62]], ['tbn', [57, 50]]];
    for (const [inst, ps] of open) if (has(inst)) ps.forEach((p, i) => {
      say(inst, p, t + 1.5 + i * 1.5 + rnd(0, 0.9), rnd(1.4, 2.4), rnd(0.28, 0.42), rnd(-22, 10));
    });
  }

  hush(release = 0.35): void {
    for (const v of this.tuning) v.stop(this.now, release);
    this.tuning = [];
  }

  /** @param warmth 0..1 */
  applaud(warmth = 1, seconds = 9): void {
    this.clap ??= applause(this.ctx, 11, 210);
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), w = this.ctx.createGain();
    s.buffer = this.clap;
    g.gain.setValueAtTime(0.0001, this.now);
    g.gain.exponentialRampToValueAtTime(0.1 + 0.32 * warmth, this.now + 0.7);
    g.gain.setTargetAtTime(0, this.now + seconds - 2, 0.8);
    w.gain.value = 0.35;
    s.connect(g).connect(this.house);
    g.connect(w).connect(this.room);
    s.start(this.now, 0, seconds + 1.5);
  }

  private roar: { s: AudioBufferSourceNode; g: GainNode } | null = null;
  /** More cheering on top of the applause, for as long as it's asked for. 0 lets it die away. */
  cheer(k: number): void {
    if (k < 0.02) { if (this.roar) { this.roar.g.gain.setTargetAtTime(0, this.now, 0.5); this.roar.s.stop(this.now + 3); this.roar = null; } return; }
    if (!this.roar) {
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), w = this.ctx.createGain(); this.clap ??= applause(this.ctx, 11, 210);
      s.buffer = this.clap; s.loop = true; s.loopStart = 2; s.loopEnd = 7.5; g.gain.value = 0; w.gain.value = 0.35;
      s.connect(g).connect(this.house); g.connect(w).connect(this.room); s.start(this.now, 2); this.roar = { s, g };
    }
    this.roar.g.gain.setTargetAtTime(0.6 * k, this.now, 0.3);
  }

  /** Makes the applause ahead of time, so that it never interrupts the music. */
  prepareApplause(): void { this.clap ??= applause(this.ctx, 11, 210); }

  setMuted(m: boolean): void { this.speaker.gain.setTargetAtTime(m ? 0 : 1, this.now, 0.03); }
}
