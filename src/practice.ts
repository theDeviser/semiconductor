import type { Follower } from './conduct/follower';
import type { Frame, Group, Inst, Note, Score } from './types';
import type { Reading } from './conduct/gestures';
import type { Way } from './ui/ui';

/**
 * A few minutes with the players before the first performance. One gesture at a time:
 * it moves on when the person has really done it, helps if they struggle, and never traps anyone.
 */
export type Lesson = 'beat' | 'loud' | 'soft' | 'left' | 'right' | 'hold' | 'close';
const ORDER: Lesson[] = ['beat', 'loud', 'soft', 'left', 'right', 'hold', 'close'];

interface Words { head: string; sub: string; help: string; done: string }
type Book = Record<Lesson, Words>;
const HANDS: Book = {
  beat: { head: 'Beat time: up, then down.', sub: 'Keep going, like a slow bounce. The players move at your speed.', help: 'Let your hand drop as if it lands on a drum. The low point is the beat.', done: 'They’re with you.' },
  loud: { head: 'Now make it bigger.', sub: 'Big, high strokes ask for a big sound.', help: 'Use your whole arm, up past your head.', done: 'Hear that?' },
  soft: { head: 'And now tiny.', sub: 'Small, low strokes. They’ll play as softly as you move.', help: 'Only your wrists, down near your waist.', done: 'A whisper.' },
  left: { head: 'Reach to the left, to the violins.', sub: 'They glow when they’re about to come in. Keep beating, with both hands on their side.', help: 'Lean your body too, as if you were handing them something.', done: 'You brought them in.' },
  right: { head: 'Now to the right, to the cellos.', sub: 'Any section you reach for steps into the light.', help: 'Carry both hands across to the right and lean.', done: 'You can do that whenever you like.' },
  hold: { head: 'One beat down, then keep still.', sub: 'They hold the note for as long as you do.', help: 'Bring your hands down once, then freeze.', done: 'They’re holding for you.' },
  close: { head: 'Bring your hands together to end it.', sub: 'Or give one more small beat.', help: 'Sweep both hands in and stop.', done: 'Silence. That was you.' },
};
const POINTER = (tool: string): Book => ({
  beat: { ...HANDS.beat, head: `Move ${tool} up, then down.`, sub: 'Keep going, like a slow bounce. The players move at your speed.', help: 'Make it a smooth up and down. The low point is the beat.' },
  loud: { ...HANDS.loud, help: 'Sweep nearly from the bottom of the screen to the top.' },
  soft: { ...HANDS.soft, sub: 'Small strokes, low on the screen.', help: 'Move only a little, near the bottom.' },
  left: { ...HANDS.left, head: 'Move left, to the violins.', sub: 'They glow when they’re about to come in. Keep beating over on their side.', help: 'Go further left, and keep the bounce.' },
  right: { ...HANDS.right, head: 'Now right, to the cellos.', help: 'Go further right, and keep the bounce.' },
  hold: { ...HANDS.hold, help: 'Move down once, then stop.' },
  close: { ...HANDS.close, head: 'One small beat ends it.', sub: 'Up a little, and down.', help: 'Up a little, and down.' },
});
const KEYS: Book = {
  beat: { ...HANDS.beat, head: 'Tap the space bar in time.', sub: 'Steady taps. The players move at your speed.', help: 'About one tap a second is a good start.' },
  loud: { ...HANDS.loud, head: 'Press the up arrow a few times.', sub: 'Keep tapping the beat while the sound grows.', help: 'Up arrow, four or five times.' },
  soft: { ...HANDS.soft, head: 'Now the down arrow.', sub: 'All the way to a whisper.', help: 'Down arrow, until they’re very quiet.' },
  left: { ...HANDS.left, head: 'Press the left arrow, for the violins.', sub: 'They glow when they’re about to come in.', help: 'Left arrow, twice.' },
  right: { ...HANDS.right, head: 'Now the right arrow, for the cellos.', help: 'Right arrow, until the light crosses over.' },
  hold: { ...HANDS.hold, head: 'Tap once, then wait.', help: 'One tap, then hands off.' },
  close: { ...HANDS.close, head: 'Tap once more to end it.', sub: '', help: 'Space bar, once.' },
};

export class Practice {
  readonly score: Score;
  readonly last: Score;
  private i = 0;
  private since = 0;
  private good = 0;
  private beats: number[] = [];
  private praise = 0;
  private helped = false;
  private book: Book;
  private passed = false;
  /** How each move ended: really done, or let through after a while. */
  readonly record: { move: Lesson; how: 'done' | 'let through'; seconds: number }[] = [];
  constructor(base: Score, way: Way, touch: boolean) {
    this.score = vamp(base);
    this.last = chord(base);
    this.book = way === 'camera' ? HANDS : way === 'keys' ? KEYS : POINTER(touch ? 'your finger' : 'the mouse');
  }

  get lesson(): Lesson { return ORDER[Math.min(this.i, ORDER.length - 1)]; }
  /** Who is waiting to be brought in right now. */
  get glowing(): Group | null { return this.praise ? null : this.lesson === 'left' ? 'high strings' : this.lesson === 'right' ? 'low strings' : null; }
  get over(): boolean { return this.i >= ORDER.length; }
  get step(): number { return ['beat', 'loud', 'left', 'hold'].indexOf({ soft: 'loud', right: 'left', close: 'hold' }[this.lesson as string] ?? this.lesson); }
  begin(now: number): void { this.since = now; }
  heard(t: number): void { this.beats.push(t); if (this.beats.length > 5) this.beats.shift(); }

  words(now: number): { head: string; sub: string; done: boolean } {
    const w = this.book[this.lesson];
    if (this.praise) return { head: this.passed ? 'That comes with time. On we go.' : w.done, sub: '', done: true };
    this.helped ||= now - this.since > 9;
    return { head: w.head, sub: this.helped ? w.help : w.sub, done: false };
  }

  /** @returns true when it is time for a new lesson, which may need other music */
  update(now: number, dt: number, r: Reading, f: Follower, closed: boolean): boolean {
    if (this.over) return false;
    if (this.praise) { if (now < this.praise) return false; this.praise = 0; this.i++; this.since = now; this.good = 0; this.helped = false; this.beats = []; return true; }
    let ok = false, need = 0.6;
    switch (this.lesson) {
      case 'beat': { const g = this.beats.slice(1).map((t, i) => t - this.beats[i]), mean = g.reduce((a, b) => a + b, 0) / (g.length || 1); ok = g.length >= 4 && g.every((x) => Math.abs(x - mean) < mean * 0.4) && now - this.beats[this.beats.length - 1] < 2; need = 0; break; }
      case 'loud': ok = r.level > 0.66; break;
      case 'soft': ok = r.level < 0.33; break;
      case 'left': ok = r.aim < -0.3 && r.pull > 0.4; break;
      case 'right': ok = r.aim > 0.3 && r.pull > 0.4; break;
      case 'hold': ok = f.waitingAt !== null && f.waitingAt < 2.1 && !r.moving; need = 1.1; break;
      case 'close': ok = closed || f.waitingAt === null; need = 0; break;
    }
    this.good = ok ? this.good + dt : Math.max(0, this.good - dt * 2);
    const patience = this.lesson === 'close' ? 14 : 24; // nobody is held back
    if ((ok && this.good >= need) || now - this.since > patience) {
      this.praise = now + (this.lesson === 'hold' ? 1.4 : 1.7); this.passed = !(ok && this.good >= need);
      this.record.push({ move: this.lesson, how: this.passed ? 'let through' : 'done', seconds: +(now - this.since).toFixed(1) });
    }
    return false;
  }

  /** The held chord went by without being held: the players start it again. */
  again(f: Follower): boolean { return !this.praise && this.lesson === 'hold' && f.pos > 2.05; }

  /** The teacher: a figure of light that shows the move. */
  show(t: number): Frame {
    const p = (t * 1.15) % 1, bounce = p < 0.5 ? Math.sin(p * Math.PI) : 1 - (2 * p - 1) ** 2, L = this.lesson;
    const size = L === 'loud' ? 1.65 : L === 'soft' ? 0.24 : 0.85, mid = L === 'loud' ? 0.35 : L === 'soft' ? -0.85 : -0.05, dx = L === 'left' ? -0.95 : L === 'right' ? 0.95 : 0;
    let y = mid + (bounce - 0.5) * size, x = 0.62;
    if (L === 'hold') { const q = (t * 0.32) % 1; y = q < 0.12 ? 0.7 : q < 0.2 ? 0.7 - ((q - 0.12) / 0.08) * 0.75 : -0.05; }
    if (L === 'close') { const q = (t * 0.42) % 1; x = q < 0.4 ? 0.75 : Math.max(0.12, 0.75 - ((q - 0.4) / 0.12) * 0.63); y = -0.05; }
    return { t, left: { x: -x + dx, y: y * 0.92, seen: true }, right: { x: x + dx, y, seen: true }, crouch: 0, lean: dx * 0.22 };
  }
}

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const root = (s: Score) => { const t = PC[s.tonic[0]] + (/[♯#]/.test(s.tonic) ? 1 : /[♭b]/.test(s.tonic.slice(1)) ? -1 : 0); return t > 6 ? t - 12 : t; };
const shell = (base: Score, length: number, parts: Map<Inst, Note[]>, holds: Score['holds']): Score => ({ ...base, bpm: 84, pulse: 1, inbar: 4, length, bars: Array.from({ length: Math.ceil(length / 4) }, (_, i) => ({ t: i * 4, beats: 4, unit: 4 })), tempo: [{ t: 0, f: 1 }], holds, cues: [], parts: [...parts].map(([inst, notes]) => ({ inst, notes })) });
const note = (t: number, d: number, pitch: number, v = 0.55, slur = false): Note => ({ t, d, pitch, v, art: 'sus', slur, desk: 9 });

/** A gentle round of four chords in the key of the piece, with a tune for the violins and an answer for the cellos. Written for this. */
function vamp(base: Score): Score {
  const k = root(base), minor = base.mode === 'minor', third = minor ? 3 : 4, sixth = minor ? 8 : 9;
  const chords = [[0, third, 7], [sixth, sixth + (minor ? 4 : 3), sixth + 7], [5, 5 + third, 12], [7, 11, 14]];
  const tune = [[12 + 7, 12 + third, 12 + 5, 12 + 7], [12 + sixth, 12 + 7, 12 + 5, 12 + third], [12 + 5, 12 + 5 + third, 24, 12 + 5 + third], [12 + 11, 12 + 14, 12 + 11, 12 + 7]];
  const parts = new Map<Inst, Note[]>([['vn1', []], ['vn2', []], ['va', []], ['vc', []], ['db', []]]), bars = 96;
  for (let b = 0; b < bars; b++) {
    const c = chords[b % 4], t = b * 4, low = (p: number, from: number) => { while (p + 60 + k > from + 11) p -= 12; while (p + 60 + k < from) p += 12; return p + 60 + k; };
    tune[b % 4].forEach((p, i) => parts.get('vn1')!.push(note(t + i, 1, 60 + k + p, 0.6, i % 2 === 1)));
    for (let i = 0; i < 4; i++) { parts.get('vn2')!.push(note(t + i, 0.95, low(c[1], 62), 0.42)); parts.get('va')!.push(note(t + i, 0.95, low(c[2], 55), 0.42)); }
    const walk = [c[0], c[1], c[2], c[1]]; walk.forEach((p, i) => parts.get('vc')!.push(note(t + i, 1, low(p, 43), 0.58, i % 2 === 1)));
    parts.get('db')!.push(note(t, 2, low(c[0], 31) + 0, 0.5), note(t + 2, 2, low(c[0], 31), 0.45));
  }
  return shell(base, bars * 4, parts, []);
}

function chord(base: Score): Score {
  const k = root(base), third = base.mode === 'minor' ? 3 : 4, parts = new Map<Inst, Note[]>();
  for (const [inst, p] of [['vn1', 72 + third], ['vn2', 67], ['va', 60], ['vc', 48], ['db', 36]] as [Inst, number][]) parts.set(inst, [note(0, 2, p + k, 0.6)]);
  return shell(base, 4, parts, [{ t: 0, end: 2 }]);
}
