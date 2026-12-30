import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/instrument-sans';
import './style.css';
import type { PieceInfo, SizeId } from '../types';
import { SIZES } from '../types';

export const NAME = 'Tutti';
export type Way = 'camera' | 'pointer' | 'keys';
export type Screen = 'house' | 'ready' | 'play' | 'after' | 'watch' | 'none';

const TONES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const toneOf = (tonic: string): number => ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 })[tonic[0] as 'C']! + (/[♯#]/.test(tonic) ? 1 : /[♭b]/.test(tonic.slice(1)) ? -1 : 0);
export const keyName = (p: PieceInfo, shift: number): string => `${TONES[(toneOf(p.tonic) + shift + 24) % 12]} ${p.mode}`;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '', ...kids: Node[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  e.append(...kids);
  return e;
};
const btn = (cls: string, text: string, f: () => void, label = ''): HTMLButtonElement => {
  const b = el('button', cls, text); b.type = 'button'; b.onclick = f; if (label) b.setAttribute('aria-label', label); return b;
};

export interface Hooks {
  pick(id: string): void; size(s: SizeId): void; key(by: number): void; way(w: Way): void;
  start(): void; listen(): void; stop(): void; mute(): void; again(): void; watch(): void; home(): void; skip(): void;
}

/** Everything on screen that isn't the hall. */
export class Ui {
  private at: Record<Exclude<Screen, 'none'>, HTMLElement>;
  private rows = new Map<string, HTMLButtonElement>();
  private $ = {
    players: el('span'), sizeName: el('b'), slider: el('input'), key: el('b'), ways: new Map<Way, HTMLButtonElement>(), private: el('p', 'fine'),
    head: el('h2'), sub: el('p'), bar: el('i'), barBox: el('div', 'bar'), readySkip: null as HTMLButtonElement | null,
    through: el('i'), piece: el('b'), feel: el('span'), mark: el('div', 'mark'), say: el('div', 'say'), pKey: el('span'), pSize: el('span'), mute: null as HTMLButtonElement | null,
    bravo: el('h2'), line: el('p', 'line'), facts: el('div', 'facts num'), acts: el('div', 'acts'), replay: null as HTMLButtonElement | null,
  };
  private hush = 0;

  constructor(root: HTMLElement, pieces: PieceInfo[], h: Hooks, touch: boolean) {
    const $ = this.$;
    // programme
    const list = el('div', 'scroll');
    for (const p of pieces) {
      const b = btn('piece', '', () => h.pick(p.id));
      b.append(el('span', 'who', p.composer), el('span', 'what', p.title), el('span', 'long num', `${Math.floor(p.seconds / 60)}:${String(p.seconds % 60).padStart(2, '0')}`), el('span', 'note', '', el('span', '', '', el('span', '', p.note))));
      this.rows.set(p.id, b);
      list.append(b);
    }
    // the orchestra
    const s = $.slider; s.type = 'range'; s.min = '0'; s.max = '3'; s.step = '1'; s.setAttribute('aria-label', 'Size of the orchestra');
    s.oninput = () => h.size(+s.value as SizeId);
    const sizes = el('div', 'sizes', '', el('div', 'row', '', $.sizeName, $.players), s);
    const key = el('div', 'row', '', el('span', '', 'Key'), el('div', 'step', '', btn('', '−', () => h.key(-1), 'Lower the key'), $.key, btn('', '+', () => h.key(1), 'Raise the key')));
    key.style.alignItems = 'center';
    const ways = el('div', 'ways');
    for (const [w, t] of [['camera', 'Camera'], ['pointer', touch ? 'Touch' : 'Mouse'], ['keys', 'Keyboard']] as [Way, string][]) {
      if (w === 'keys' && touch) continue;
      const b = btn('', t, () => h.way(w)); $.ways.set(w, b); ways.append(b);
    }
    const panel = el('div', 'panel', '', sizes, key, ways, btn('go', 'Take the podium', () => h.start()), el('div', 'last', '', $.private, btn('quiet', 'Just listen', () => h.listen())));
    const house = el('section', 'house', '', el('header', 'title', '', el('h1', '', NAME), el('p', '', 'An orchestra that follows your hands.')), el('div', 'programme', '', list), panel);
    // getting ready
    $.barBox.append($.bar);
    $.readySkip = btn('quiet', 'Use the mouse instead', () => h.skip());
    const ready = el('section', 'ready', '', el('div', '', '', $.head, $.sub, $.barBox, $.readySkip));
    $.head.setAttribute('aria-live', 'polite');
    // performance
    $.mute = btn('tool text', 'Mute', () => h.mute());
    const tools = el('div', 'tools', '', el('div', 'tool num', '', btn('', '−', () => h.key(-1), 'Lower the key'), $.pKey, btn('', '+', () => h.key(1), 'Raise the key')), el('div', 'tool num', '', btn('', '−', () => h.size(-1 as SizeId), 'Fewer players'), $.pSize, btn('', '+', () => h.size(9 as SizeId), 'More players')), $.mute, btn('tool text', 'Stop', () => h.stop()));
    const play = el('section', 'play', '', el('div', 'through', '', $.through), el('div', 'now', '', $.piece, $.feel), $.mark, tools);
    // curtain
    $.replay = btn('go', 'Watch yourself', () => h.watch());
    $.acts.append($.replay, btn('pill', 'Conduct again', () => h.again()), btn('pill', 'Back to the programme', () => h.home()));
    const after = el('section', 'after', '', el('div', 'card', '', $.bravo, $.line, $.facts), $.acts);
    const watch = el('section', 'watch', '', el('div', 'cap', '', el('b', '', 'You, as the hall saw you'), btn('pill', 'Done', () => h.stop())));
    $.say.setAttribute('role', 'status');
    this.at = { house, ready, play, after, watch };
    root.append(...Object.values(this.at), $.say);
  }

  show(s: Screen): void { for (const [k, e] of Object.entries(this.at)) { e.classList.toggle('on', k === s); (e as any).inert = k !== s; } if (s !== 'play' && s !== 'after') this.quiet(); (document.activeElement as HTMLElement | null)?.blur?.(); }

  pick(p: PieceInfo): void {
    for (const [id, b] of this.rows) b.setAttribute('aria-pressed', String(id === p.id));
    this.rows.get(p.id)!.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    this.$.piece.textContent = p.title;
  }
  orchestra(size: SizeId, players: number): void {
    const $ = this.$; $.slider.value = String(size); $.slider.style.setProperty('--k', `${(size / 3) * 100}%`); $.slider.setAttribute('aria-valuetext', `${SIZES[size].name}, ${players} players`);
    $.sizeName.textContent = SIZES[size].name; $.players.textContent = players === 1 ? 'one player' : `${players} players`; $.pSize.textContent = `${players} players`;
  }
  key(name: string): void { this.$.key.textContent = name; this.$.pKey.textContent = name; }
  way(w: Way): void {
    for (const [k, b] of this.$.ways) b.setAttribute('aria-pressed', String(k === w));
    this.$.private.textContent = w === 'camera' ? 'Your camera picture stays on this device.' : w === 'keys' ? 'Space beats time. Arrows shape the sound.' : 'Move up and down to beat time.';
  }
  ready(head: string, sub = '', skip = ''): void { const $ = this.$; if ($.head.textContent !== head) $.head.textContent = head; $.sub.textContent = sub; $.readySkip!.textContent = skip; $.readySkip!.style.visibility = skip ? 'visible' : 'hidden'; }
  load(k: number | null): void { this.$.barBox.style.opacity = k === null ? '0' : '1'; if (k !== null) this.$.bar.style.transform = `scaleX(${k})`; }
  playing(through: number, feel: string, mark: string): void { const $ = this.$; $.through.style.transform = `scaleX(${through})`; if ($.feel.textContent !== feel) $.feel.textContent = feel; if ($.mark.textContent !== mark) $.mark.textContent = mark; }
  muted(m: boolean): void { this.$.mute!.textContent = m ? 'Unmute' : 'Mute'; }
  say(text: string, secs = 4.2): void { clearTimeout(this.hush); this.$.say.textContent = text; this.$.say.classList.add('on'); this.hush = window.setTimeout(() => this.quiet(), secs * 1000); }
  quiet(): void { this.$.say.classList.remove('on'); }
  bravo(head: string, line: string, facts: [string, string][], replay: boolean): void {
    const $ = this.$; $.bravo.textContent = head; $.line.textContent = line; $.facts.replaceChildren(...facts.map(([k, v]) => el('span', '', `${k} `, el('b', '', v)))); $.replay!.style.display = replay ? '' : 'none';
  }
}
