import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/instrument-sans';
import './style.css';
import type { PieceInfo, SizeId } from '../types';
import { SIZES } from '../types';
import { PLACES } from '../places';
import type { PlaceId } from '../places';
import type { Shape } from '../clip';

export const NAME = 'Tutti';
export type Way = 'camera' | 'pointer' | 'keys';
export type Screen = 'door' | 'house' | 'ready' | 'play' | 'after' | 'watch' | 'clip' | 'none';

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
  place(p: PlaceId): void; name(n: string): void; practise(): void; skipPractice(): void;
  view(): void; start(): void; listen(): void; stop(): void; mute(): void; again(): void; watch(): void; clip(s?: Shape): void; home(): void; skip(): void;
}

/** Everything on screen that isn't the hall. */
export class Ui {
  private at: Record<Exclude<Screen, 'none'>, HTMLElement>;
  private rows = new Map<string, HTMLButtonElement>();
  private $ = {
    players: el('span'), sizeName: el('b'), slider: el('input'), key: el('b'), ways: new Map<Way, HTMLButtonElement>(), private: el('p', 'fine'),
    head: el('h2'), sub: el('p'), bar: el('i'), barBox: el('div', 'bar'), readySkip: null as HTMLButtonElement | null,
    through: el('i'), piece: el('b'), feel: el('span'), mark: el('div', 'mark'), say: el('div', 'say'), pKey: el('span'), pSize: el('span'), mute: null as HTMLButtonElement | null, view: null as HTMLButtonElement | null,
    bravo: el('h2'), line: el('p', 'line'), facts: el('div', 'facts num'), acts: el('div', 'acts'), replay: null as HTMLButtonElement | null, clip: null as HTMLButtonElement | null,
  };
  private film = { frame: el('div', 'frame'), head: el('h3'), sub: el('p', 'fine'), bar: el('i'), acts: el('div', 'acts') };
  private url = '';
  private who = { input: el('input'), row: el('p', 'who-row'), name: el('b'), change: null as HTMLButtonElement | null };
  private where = { ways: new Map<PlaceId, HTMLButtonElement>(), line: el('p', 'fine') };
  private learn = { dots: el('div', 'dots'), skip: null as HTMLButtonElement | null };
  private by = el('p', 'by');
  private hush = 0;

  private hooks: Hooks;
  constructor(root: HTMLElement, pieces: PieceInfo[], h: Hooks, touch: boolean) {
    this.hooks = h;
    const $ = this.$;
    // the door
    const { who, where, learn } = this;
    who.input.type = 'text'; who.input.maxLength = 60; who.input.autocomplete = 'given-name'; who.input.spellcheck = false; who.input.dir = 'auto'; who.input.enterKeyHint = 'go'; who.input.setAttribute('aria-label', 'Your name'); who.input.placeholder = 'Your name';
    const form = el('form', 'door-form', '', who.input, btn('go', 'Come in', () => form.requestSubmit()));
    form.onsubmit = (e) => { e.preventDefault(); h.name(who.input.value); };
    const door = el('section', 'door', '', el('div', '', '', el('p', 'tonight', 'The players are warming up.'), el('h2', '', 'Who’s conducting tonight?'), form, el('p', 'fine', 'Your name stays on this device.'), btn('quiet', 'Skip', () => h.name(''))));
    who.change = btn('quiet', 'Change', () => { this.show('door'); who.input.select(); });
    who.row.append(el('span', '', 'Tonight’s conductor'), who.name, who.change);
    const halls = el('div', 'ways halls');
    for (const p of PLACES) { const b = btn('', p.name.replace('The ', '').replace(/^./, (x) => x.toUpperCase()), () => h.place(p.id)); where.ways.set(p.id, b); halls.append(b); }
    learn.skip = btn('quiet', 'Skip the practice', () => h.skipPractice());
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
    const panel = el('div', 'panel', '', el('div', 'hall-pick', '', halls, where.line), sizes, key, ways, btn('go', 'Take the podium', () => h.start()), el('div', 'last', '', btn('quiet', 'Practise first', () => h.practise()), btn('quiet', 'Just listen', () => h.listen())), $.private);
    const house = el('section', 'house', '', el('header', 'title', '', el('h1', '', NAME), el('p', '', 'An orchestra that follows your hands.'), who.row), el('div', 'programme', '', list), panel);
    // getting ready
    $.barBox.append($.bar);
    $.readySkip = btn('quiet', 'Use the mouse instead', () => h.skip());
    const ready = el('section', 'ready', '', el('div', '', '', learn.dots, $.head, $.sub, $.barBox, $.readySkip, learn.skip));
    $.head.setAttribute('aria-live', 'polite');
    // performance
    $.mute = btn('tool text', 'Mute', () => h.mute());
    $.view = btn('tool text view', 'Your eyes', () => h.view(), 'Change the view');
    const tools = el('div', 'tools', '', $.view, el('div', 'tool num', '', btn('', '−', () => h.key(-1), 'Lower the key'), $.pKey, btn('', '+', () => h.key(1), 'Raise the key')), el('div', 'tool num', '', btn('', '−', () => h.size(-1 as SizeId), 'Fewer players'), $.pSize, btn('', '+', () => h.size(9 as SizeId), 'More players')), $.mute, btn('tool text', 'Stop', () => h.stop()));
    const play = el('section', 'play', '', el('div', 'through', '', $.through), el('div', 'now', '', $.piece, $.feel), $.mark, tools);
    // curtain
    $.replay = btn('go', 'Watch yourself', () => h.watch());
    $.clip = btn('pill', 'Make a clip', () => h.clip());
    $.acts.append($.replay, $.clip, btn('pill', 'Conduct again', () => h.again()), btn('pill', 'Back to the programme', () => h.home()));
    const after = el('section', 'after', '', el('div', 'card', '', $.bravo, this.by, $.line, $.facts), $.acts);
    const watch = el('section', 'watch', '', el('div', 'cap', '', el('b', '', 'You, as the hall saw you'), btn('pill', 'Done', () => h.stop())));
    const fm = this.film, clip = el('section', 'clip', '', fm.frame, el('div', 'side', '', fm.head, fm.sub, el('div', 'bar', '', fm.bar), fm.acts));
    fm.head.setAttribute('aria-live', 'polite');
    $.say.setAttribute('role', 'status');
    this.at = { door, house, ready, play, after, watch, clip };
    root.append(...Object.values(this.at), $.say);
  }

  /** The screen that is up. */
  on: Screen = 'none';
  show(s: Screen): void { this.on = s; for (const [k, e] of Object.entries(this.at)) { e.classList.toggle('on', k === s); (e as any).inert = k !== s; } if (s !== 'play' && s !== 'after') this.quiet(); (document.activeElement as HTMLElement | null)?.blur?.(); }

  pick(p: PieceInfo): void {
    for (const [id, b] of this.rows) b.setAttribute('aria-pressed', String(id === p.id));
    this.rows.get(p.id)!.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    this.$.piece.textContent = p.title;
  }
  orchestra(size: SizeId, players: number): void {
    const $ = this.$; $.slider.value = String(size); $.slider.style.setProperty('--k', `${(size / 3) * 100}%`); $.slider.setAttribute('aria-valuetext', `${SIZES[size].name}, ${players} players`);
    $.sizeName.textContent = SIZES[size].name; $.players.textContent = players === 1 ? 'one player' : `${players} players`; $.pSize.textContent = `${players} players`;
  }
  name(n: string): void { this.who.name.textContent = n || 'You'; this.who.input.value = n; this.who.change!.textContent = n ? 'Change' : 'Add your name'; }
  focusName(): void { this.who.input.focus({ preventScroll: true }); }
  place(p: PlaceId): void { for (const [k, b] of this.where.ways) b.setAttribute('aria-pressed', String(k === p)); this.where.line.textContent = PLACES.find((x) => x.id === p)!.line; }
  /** Dots for the practice; null hides them. */
  practice(step: number | null, of = 4): void {
    const { dots, skip } = this.learn; skip!.style.display = step === null ? 'none' : ''; dots.style.display = step === null ? 'none' : '';
    this.at.ready.classList.toggle('learning', step !== null);
    if (step !== null) dots.replaceChildren(...Array.from({ length: of }, (_, i) => el('i', i < step ? 'done' : i === step ? 'now' : '')));
    this.$.readySkip!.style.display = step === null ? '' : 'none'; this.$.barBox.style.display = step === null ? '' : 'none';
  }
  key(name: string): void { this.$.key.textContent = name; this.$.pKey.textContent = name; }
  way(w: Way): void {
    for (const [k, b] of this.$.ways) b.setAttribute('aria-pressed', String(k === w));
    this.$.private.textContent = w === 'camera' ? 'Your camera picture stays on this device.' : w === 'keys' ? 'Space beats time. Arrows shape the sound.' : 'Move up and down to beat time.';
  }
  ready(head: string, sub = '', skip = ''): void { const $ = this.$; if ($.head.textContent !== head) $.head.textContent = head; $.sub.textContent = sub; $.readySkip!.textContent = skip; $.readySkip!.style.visibility = skip ? 'visible' : 'hidden'; }
  load(k: number | null): void { this.$.barBox.style.opacity = k === null ? '0' : '1'; if (k !== null) this.$.bar.style.transform = `scaleX(${k})`; }
  playing(through: number, feel: string, mark: string): void { const $ = this.$; $.through.style.transform = `scaleX(${through})`; if ($.feel.textContent !== feel) $.feel.textContent = feel; if ($.mark.textContent !== mark) $.mark.textContent = mark; }
  /** The button names the view it leads to. */
  view(next: string): void { this.$.view!.textContent = next; }
  muted(m: boolean): void { this.$.mute!.textContent = m ? 'Unmute' : 'Mute'; }
  say(text: string, secs = 4.2): void { clearTimeout(this.hush); this.$.say.textContent = text; this.$.say.classList.add('on'); this.hush = window.setTimeout(() => this.quiet(), secs * 1000); }
  quiet(): void { this.$.say.classList.remove('on'); }
  /** Filming, with the picture as it is being made. */
  filming(canvas: HTMLCanvasElement, shape: Shape): void {
    const f = this.film; this.dropClip();
    f.frame.className = `frame ${shape}`; f.frame.replaceChildren(canvas);
    f.head.textContent = 'Making your clip.'; f.sub.textContent = 'The best moments of your performance, then your bow. It is made here, on this device.';
    f.bar.parentElement!.style.display = ''; f.bar.style.transform = 'scaleX(0)';
    f.acts.replaceChildren(btn('pill', 'Cancel', () => this.hooks.stop())); this.show('clip');
  }
  filmed(k: number): void { this.film.bar.style.transform = `scaleX(${k})`; }
  clipReady(file: File, shape: Shape): void {
    const f = this.film, v = el('video'); this.url = URL.createObjectURL(file);
    Object.assign(v, { src: this.url, controls: true, loop: true, playsInline: true }); v.setAttribute('aria-label', 'Your clip');
    f.frame.replaceChildren(v); void v.play().catch(() => {});
    f.head.textContent = 'Your clip is ready.'; f.sub.textContent = 'Only you have it. It goes nowhere unless you share it.'; f.bar.parentElement!.style.display = 'none';
    const save = el('a', 'go', 'Save it'); save.href = this.url; save.download = file.name;
    const share = navigator.canShare?.({ files: [file] }) ? btn('pill', 'Share', () => { v.pause(); void navigator.share({ files: [file] }).catch(() => {}); }) : null;
    const other: Shape = shape === 'tall' ? 'wide' : 'tall';
    f.acts.replaceChildren(save, ...(share ? [share] : []), btn('pill', `Make a ${other} one`, () => this.hooks.clip(other)), btn('pill', 'Back', () => this.hooks.stop()));
  }
  clipFailed(): void { const f = this.film; f.frame.replaceChildren(); f.head.textContent = 'The clip didn’t work this time.'; f.sub.textContent = 'This browser stopped recording. Trying again often helps.'; f.bar.parentElement!.style.display = 'none'; f.acts.replaceChildren(btn('pill', 'Try again', () => this.hooks.clip()), btn('pill', 'Back', () => this.hooks.stop())); }
  dropClip(): void { this.film.frame.replaceChildren(); if (this.url) URL.revokeObjectURL(this.url); this.url = ''; }
  bravo(head: string, by: string, line: string, facts: [string, string][], replay: boolean, film = false): void {
    const $ = this.$; $.bravo.textContent = head; this.by.textContent = by; this.by.style.display = by ? '' : 'none'; $.line.textContent = line; $.facts.replaceChildren(...facts.map(([k, v]) => el('span', '', `${k} `, el('b', '', v)))); $.replay!.style.display = replay ? '' : 'none'; $.clip!.style.display = film ? '' : 'none';
  }
}
