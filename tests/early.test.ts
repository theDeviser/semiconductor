import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { letter } from '../src/note';
import { Self } from '../src/self';
import { Take, type Moment } from '../src/take';
import type { Score } from '../src/types';

const moment = (t: number): Moment => ({ t, frame: null, pos: t * 2, rate: 2, limit: 99, state: 'playing', waitingAt: null, level: 0.5, aim: 0, pull: 0, key: 0, size: 'full', next: 0 } as unknown as Moment);

describe('stopping before the end', () => {
  it('ends the film soon after the last beat, without the walk to the button', () => {
    const t = new Take(); for (let i = 0; i <= 200; i++) t.moments.push(moment(i / 10)); for (let b = 0; b <= 12; b++) t.beats.push({ t: b, strength: 1 });
    t.trim(); expect(t.moments[t.moments.length - 1].t).toBeCloseTo(13.5); t.trim(); expect(t.moments[t.moments.length - 1].t).toBeCloseTo(13.5);
  });
  it('leaves the rest out of your own picture too', () => {
    class Recorder { static isTypeSupported = () => true; state = 'inactive'; mimeType = 'video/webm'; onstart: (() => void) | null = null; start() { this.state = 'recording'; this.onstart?.(); } stop() { this.state = 'inactive'; } pause() { this.state = 'paused'; } resume() { this.state = 'recording'; } }
    vi.stubGlobal('MediaRecorder', Recorder); vi.stubGlobal('MediaStream', class {});
    let now = 5; const s = new Self(() => now, () => {}); s.wanted = true; s.start({ active: true, getVideoTracks: () => [] } as unknown as MediaStream);
    now = 15; s.pause(true); now = 30; expect(s.at(now)).toBe(15); s.pause(true); s.pause(false); now = 40; s.pause(false); expect(s.at(now)).toBe(25); s.end(); expect(s.to).toBe(25); s.forget(); s.wanted = true; s.start({ active: true, getVideoTracks: () => [] } as unknown as MediaStream); expect(s.at(now)).toBe(40);
    vi.unstubAllGlobals();
  });
  it('tells them how far they came, and that it was their right', () => {
    const score = JSON.parse(readFileSync('public/scores/beethoven5.json', 'utf8')) as Score, e = { name: '', dear: '', piece: 'Symphony No. 5', by: 'Ludwig van Beethoven', hall: 'Wooden Hall', players: 46, when: new Date(2027, 0, 1), looked: false };
    const say = (part?: number) => letter(new Take(), score, [], { ...e, part }).body.join(' ');
    expect(say(0.1)).toContain('conducted the opening of Symphony No. 5'); expect(say(0.5)).toContain('the first part of'); expect(say(0.9)).toContain('most of'); expect(say(0.5)).toContain('laid down the baton');
    expect(say()).toContain('conducted Symphony No. 5'); expect(say(0)).not.toContain('laid down the baton');
  });
});
