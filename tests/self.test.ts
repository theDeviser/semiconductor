import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Self } from '../src/self';
import { FRAME, stageSize } from '../src/clip';

let made: FakeRecorder[] = [];
class FakeRecorder {
  static isTypeSupported = () => true;
  state = 'inactive'; mimeType = 'video/webm'; onstart: (() => void) | null = null; onstop: (() => void) | null = null; ondataavailable: unknown = null; onerror: unknown = null;
  constructor() { made.push(this); }
  start() { this.state = 'recording'; this.onstart?.(); }
  stop() { this.state = 'inactive'; this.onstop?.(); }
  pause() { this.state = 'paused'; } resume() { this.state = 'recording'; }
}
const camera = { active: true, getVideoTracks: () => [] } as unknown as MediaStream;

describe('keeping your own picture', () => {
  beforeEach(() => { made = []; vi.stubGlobal('MediaRecorder', FakeRecorder); vi.stubGlobal('MediaStream', class {}); vi.useFakeTimers(); });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  const self = () => new Self(() => 5, () => {});

  it('records nothing without a yes', () => { const s = self(); s.start(camera); expect(made.length).toBe(0); expect(s.filming).toBe(false); });
  it('records after a yes, on the clock of the hall', () => { const s = self(); s.wanted = true; s.start(camera); expect(s.filming).toBe(true); expect(s.from).toBe(5); s.start(camera); expect(made.length).toBe(1); });
  it('forgets the yes together with the picture', () => { const s = self(); s.wanted = true; s.start(camera); s.forget(); expect(made[0].state).toBe('inactive'); expect(s.wanted).toBe(false); s.start(camera); expect(made.length).toBe(1); });
  it('stops while the page is hidden', () => { const s = self(); s.wanted = true; s.start(camera); s.pause(true); expect(made[0].state).toBe('paused'); s.pause(false); expect(made[0].state).toBe('recording'); });
  it('never goes on for longer than ten minutes', () => { const s = self(); s.wanted = true; s.start(camera); vi.advanceTimersByTime(600_000); expect(s.filming).toBe(false); expect(made[0].state).toBe('inactive'); });
  it('leaves the lower half of a tall film to you', () => { expect(stageSize({ shape: 'tall', whole: false, me: true })).toEqual([720, 640]); expect(stageSize({ shape: 'tall', whole: false, me: false })).toEqual(FRAME.tall); expect(stageSize({ shape: 'wide', whole: true, me: true })).toEqual(FRAME.wide); });
});
