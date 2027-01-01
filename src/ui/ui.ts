import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/instrument-sans';
import './style.css';
import type { PieceInfo, SizeId } from '../types';
import { NAME as PLAYERS, SIZES } from '../types';
import type { Inst } from '../types';
import type { Role } from '../open/arrange';
import { PLACES } from '../places';
import { CREDITS } from './credits';
import type { PlaceId } from '../places';
import type { Want } from '../clip';
import { NAME, TAGLINE } from '../brand';
import { asset } from '../score';
import type { Eye } from './eye';
import { SITE } from '../site';
import { Bow } from './bow';
import { heart } from './heart';
import { explain, KeyMap } from './help';
import { FriendsUi } from './friends';
import type { FriendHooks } from './friends';

export type Way = 'camera' | 'pointer' | 'keys';
export type Screen = 'door' | 'house' | 'music' | 'hall' | 'hands' | 'dear' | 'ready' | 'play' | 'after' | 'watch' | 'clip' | 'own' | 'credits' | 'gather' | 'pass' | 'board' | 'note' | 'bow' | 'halt' | 'none';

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

const PAGES: [string, string][] = [['Support', 'support.html'], ['Community', 'community.html'], ['What comes next', 'next.html'], ['Privacy', 'privacy.html']];
/** The name, written by a baton that moves in time. It stands still for people who asked for less movement. */
const logo = (): HTMLElement => {
  const still = el('source'), img = el('img'); still.media = '(prefers-reduced-motion: reduce)'; still.srcset = asset('logo/still.svg'); img.src = asset('logo/baton.svg'); img.alt = NAME;
  return el('picture', '', '', still, img);
};

const away = (text: string, href: string): HTMLAnchorElement => { const a = el('a', '', text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };

export interface Hooks {
  /** Another screen is up. */
  shown?(s: Screen): void;
  pick(id: string): void; size(s: SizeId): void; key(by: number): void; way(w: Way): void;
  place(p: PlaceId): void; name(n: string): void; dear(n: string): void; practise(): void; skipPractice(): void;
  file(f: File): void; role(part: number, r: Role): void; from(bar: number): void; seat(ok: boolean): void;
  view(): void; bowed(): void; second(): void; toLaptop(): Promise<string>; cues(): void; gaze(): void; rest: { on(): void; bow(): void }; start(): void; listen(): void; stop(): void; mute(): void; again(): void; watch(): void; clip(): void; film(w: Want): void; filmMe(on: boolean): void; home(): void; skip(): void;
  friends: FriendHooks; pass(): void; letter(): void;
}

/** Everything on screen that isn't the hall. */
export class Ui {
  private at: Record<Exclude<Screen, 'none'>, HTMLElement>;
  private rows = new Map<string, HTMLButtonElement>();
  private $ = {
    players: el('span'), sizeName: el('b'), slider: el('input'), key: el('b'), ways: new Map<Way, HTMLButtonElement>(),
    head: el('h2'), sub: el('p'), bar: el('i'), barBox: el('div', 'bar'), readySkip: null as HTMLButtonElement | null,
    cues: el('span'), gaze: el('span'), through: el('i'), piece: el('b'), feel: el('span'), mark: el('div', 'mark'), say: el('div', 'say'), pKey: el('span'), pSize: el('span'), mute: null as HTMLButtonElement | null, view: null as HTMLButtonElement | null, second: null as HTMLButtonElement | null, secondEarly: null as HTMLButtonElement | null,
    bravo: el('h2'), line: el('p', 'line'), facts: el('div', 'facts num'), acts: el('div', 'acts'), replay: null as HTMLButtonElement | null, clip: null as HTMLButtonElement | null,
  };
  private film = { frame: el('div', 'frame'), head: el('h3'), sub: el('p', 'fine'), bar: el('i'), acts: el('div', 'acts') };
  private own = { pick: el('input'), row: null as HTMLButtonElement | null, head: el('h3'), sub: el('p', 'fine'), parts: el('div', 'parts'), when: el('div', 'when'), acts: el('div', 'acts') };
  private url = '';
  private who = { input: el('input') };
  private where = { ways: new Map<PlaceId, HTMLButtonElement>() };
  /** The words of the sentence on the title. */
  private bill = { over: el('small'), title: el('b'), by: el('small') }; private picked = '';
  private tonight = { hall: el('b'), name: el('b'), way: el('b'), dear: el('b') };
  private dearIn = el('input');
  private learn = { dots: el('div', 'dots'), skip: null as HTMLButtonElement | null };
  /** The keys, for people who play with them. */
  readonly keymap = new KeyMap();
  readonly bow = new Bow(() => this.hooks.bowed());
  /** Your own camera picture, if it's there. */
  /** The question whether they want to be in the film, and the button that stops it. */
  private ask = { box: el('div', 'askfilm'), yes: btn('pill', '', () => {}), note: el('p', 'fine'), stop: btn('tool text rec', 'Stop filming me', () => {}) };
  /** @param on null hides the question */
  askFilm(on: boolean | null, filming = false): void {
    const a = this.ask; a.box.hidden = on === null; a.stop.hidden = !filming; a.yes.setAttribute('aria-pressed', String(!!on)); a.yes.textContent = on ? 'You’ll be in the film' : 'Film me too';
    a.note.textContent = on ? 'Your picture is kept from when you begin until your bow, only on this device and only until you leave.' : 'So that you can make a film of you and the orchestra. Nothing is kept unless you say so.';
  }
  eye: Eye | null = null;
  watching(e: Eye): void { this.eye = e; const tools = this.at.play.querySelector('.tools')!; e.clear = () => (this.on === 'play' ? tools.getBoundingClientRect() : null); document.getElementById('ui')!.append(e.box); tools.prepend(e.toggle); e.tools.forEach(([b, help]) => explain(b, help)); explain(e.toggle, 'See yourself, with your arms drawn the way the app follows them.'); }
  /** Where the open score lies. */
  readonly sheet = el('div', 'sheet');
  private by = el('p', 'by');
  private hush = 0;
  /** Passing the baton, and the note after the bow. */
  readonly friends: FriendsUi;

  private hooks: Hooks;
  constructor(root: HTMLElement, pieces: PieceInfo[], h: Hooks, private touch: boolean) {
    this.hooks = h; this.friends = new FriendsUi(h.friends);
    const $ = this.$;
    // the door
    const { who, where, learn } = this;
    who.input.type = 'text'; who.input.maxLength = 60; who.input.autocomplete = 'given-name'; who.input.spellcheck = false; who.input.dir = 'auto'; who.input.enterKeyHint = 'go'; who.input.setAttribute('aria-label', 'Your name'); who.input.placeholder = 'Your name';
    const form = el('form', 'door-form', '', who.input, btn('go', 'Come in', () => form.requestSubmit()));
    form.onsubmit = (e) => { e.preventDefault(); h.name(who.input.value); };
    const door = el('section', 'door', '', el('div', '', '', el('p', 'tonight', 'The players are warming up.'), el('h2', '', 'Who’s conducting tonight?'), form, el('p', 'fine', 'Your name stays on this device.'), btn('quiet', 'Skip', () => h.name(''))));
    const halls = el('div', 'halls');
    for (const p of PLACES) { const b = btn('', '', () => h.place(p.id)); b.append(el('b', '', p.name.replace('The ', '').replace(/^./, (x) => x.toUpperCase())), el('span', '', p.line)); where.ways.set(p.id, b); halls.append(b); }
    learn.skip = btn('quiet', 'Skip the practice', () => h.skipPractice());
    // programme
    const list = el('div', 'scroll');
    for (const p of pieces) {
      const b = btn('piece', '', () => h.pick(p.id));
      b.append(el('span', 'who', p.composer), el('span', 'what', p.title), el('span', 'long num', `${Math.floor(p.seconds / 60)}:${String(p.seconds % 60).padStart(2, '0')}`), el('span', 'note', '', el('span', '', '', el('span', '', p.note))));
      this.rows.set(p.id, b);
      list.append(b);
    }
    // music from home
    const o = this.own; o.pick.type = 'file'; o.pick.accept = '.mid,.midi,.kar,.xml,.musicxml,.mxl,audio/midi,audio/x-midi,application/vnd.recordare.musicxml+xml,application/vnd.recordare.musicxml'; o.pick.hidden = true;
    o.pick.onchange = () => { const f = o.pick.files?.[0]; o.pick.value = ''; if (f) h.file(f); };
    o.row = btn('piece open', '', () => o.pick.click());
    o.row.append(el('span', 'what', 'Open your own music'), el('span', 'note', '', el('span', '', '', el('span', '', 'Drop a MIDI or MusicXML file anywhere, or press here.'))));
    const out = (t: string, u: string) => { const a = el('a', '', t); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
    const shelves = el('div', 'shelves', '', o.row, o.pick, el('p', '', '', document.createTextNode('Free files: '), out('OpenScore', 'https://musescore.com/openscore'), document.createTextNode(', and '), out('Mutopia', 'https://www.mutopiaproject.org/'), document.createTextNode(', where each piece has its own terms. Play only music you have the right to use.')));
    const own = el('section', 'own', '', el('div', 'panel', '', o.head, o.sub, o.when, o.parts, o.acts));
    o.head.setAttribute('aria-live', 'polite');
    // credits
    const roll = el('div', 'roll'); roll.tabIndex = 0;
    for (const { head, lines } of CREDITS) { roll.append(el('h4', '', head)); for (const l of lines) { const p = el('p'); for (const x of l) if (typeof x === 'string') p.append(x); else { const a = el('a', '', x[0]); a.href = x[1]; a.target = '_blank'; a.rel = 'noopener noreferrer'; p.append(a); } roll.append(p); } }
    const credits = el('section', 'own credits', '', el('div', 'panel', '', el('h3', '', 'Credits'), roll, el('div', 'acts', '', btn('go', 'Back', () => this.show('house')))));
    // the title: a name, one way in, and one sentence that can be changed
    const word = (b: HTMLElement, to: Screen, label: string) => { const x = btn('word', '', () => this.show(to)), q = el('span', 'unseen', `${label}: `); x.append(q, b); return x; };
    const { tonight } = this, send = btn('quiet', 'Send this to your laptop', () => void h.toLaptop().then((t) => { send.textContent = t; }));
    this.arms[1].append('Want to try it with both arms? ', send);
    const name = el('h1', '', '', logo());
    const keep = (w: HTMLElement, mark: string) => { const s = el('span', 'keep'); s.append(w, mark); return s; }; // a comma never begins a line
    // the music first, plainly something to choose: one step either way, or the whole list
    const go = (by: number) => { const ids = [...this.rows.keys()], i = ids.indexOf(this.picked); h.pick(ids[(Math.max(0, i) + by + ids.length) % ids.length]); };
    const what = btn('what-x', '', () => this.show('music')); what.append(this.bill.over, this.bill.title, this.bill.by);
    const bill = el('div', 'bill', '', btn('step-x', '‹', () => go(-1), 'The piece before'), what, btn('step-x', '›', () => go(1), 'The next piece'), btn('all', `See all ${pieces.length} pieces, or open your own`, () => this.show('music')));
    const line = el('p', 'tonight', '', document.createTextNode('Tonight in the '), keep(word(tonight.hall, 'hall', 'Choose the hall'), ','), document.createTextNode(' for '), keep(word(tonight.dear, 'dear', 'Choose who it’s for'), ','), document.createTextNode(' conducted by '), word(tonight.name, 'door', 'Change your name'), document.createTextNode(' with '), keep(word(tonight.way, 'hands', 'Choose how you conduct'), '.'));
    const support = () => { const a = el('a', 'give', ''); a.href = 'support.html'; a.append(heart(), 'Support'); return a; };
    const house = el('section', 'house', '', ...(SITE.give ? [support()] : []), el('div', 'open', '', name, el('p', 'tag', TAGLINE), bill, btn('go', 'Take the podium', () => h.start()), this.arms[0], line, el('p', 'more', '', btn('quiet', 'Play with friends', () => h.pass()), btn('quiet', 'Just listen', () => h.listen()))),
      el('footer', '', '', el('p', '', '', document.createTextNode('With thanks to '), away('Google Creative Lab', 'https://experiments.withgoogle.com/semi-conductor'), document.createTextNode(', who made the first one in 2018. This one is independent, by '), away('Vedansh', 'https://vedansh.cv/?utm_source=semiconductor.vedansh.cv&utm_medium=project'), document.createTextNode('.')), el('nav', '', '', ...PAGES.map(([t, to]) => { const a = el('a', '', t); a.href = to; return a; }), btn('quiet', 'Credits', () => this.show('credits')))));
    const d = this.dearIn; d.type = 'text'; d.maxLength = 60; d.dir = 'auto'; d.autocomplete = 'off'; d.spellcheck = false; d.enterKeyHint = 'done'; d.placeholder = 'Everyone'; d.setAttribute('aria-label', 'Who it’s for');
    const give = el('form', 'door-form', '', d, btn('go', 'For them', () => give.requestSubmit())); give.onsubmit = (e) => { e.preventDefault(); h.dear(d.value); };
    const dear = el('section', 'door', '', el('div', '', '', el('p', 'tonight', 'You can give this to somebody.'), el('h2', '', 'Who are you playing for?'), give, el('p', 'fine', 'Their name goes on the curtain and in the letter, and hearts rise with the music. It stays on this device.'), btn('quiet', 'For everyone', () => h.dear(''))));
    // what the sentence opens
    const sheet = (cls: string, head: string, ...kids: Node[]) => el('section', `drawer ${cls}`, '', el('div', 'panel', '', el('h2', '', head), ...kids, btn('go', 'Done', () => this.show('house'))));
    const s = $.slider; s.type = 'range'; s.min = '0'; s.max = '3'; s.step = '1'; s.setAttribute('aria-label', 'Size of the orchestra');
    s.oninput = () => h.size(+s.value as SizeId);
    const sizes = el('div', 'sizes', '', el('div', 'row', '', $.sizeName, $.players), s);
    const key = el('div', 'row', '', el('span', '', 'Key'), el('div', 'step', '', btn('', '−', () => h.key(-1), 'Lower the key'), $.key, btn('', '+', () => h.key(1), 'Raise the key')));
    key.style.alignItems = 'center';
    const music = sheet('music', 'The music', list, shelves, key);
    const hall = sheet('hall', 'The hall', halls, sizes);
    const ways = el('div', 'halls');
    for (const [w, t, l] of [['camera', 'Your hands', 'The camera sees your arms. The picture stays on this device.'], ['pointer', touch ? 'A finger' : 'The mouse', 'Up and down beats time.'], ['keys', 'The keyboard', 'Tap the beat, and shape the sound with the arrows.']] as [Way, string, string][]) {
      if (w === 'keys' && touch) continue;
      const b = btn('', '', () => h.way(w)); b.append(el('b', '', t), el('span', '', l)); $.ways.set(w, b); ways.append(b);
    }
    const hands = sheet('hands', 'How you conduct', ways, new KeyMap(false).box, el('p', 'fine cue', '', $.cues, btn('quiet', 'Change', () => h.cues(), 'Turn the glow before entries on or off')), el('p', 'fine cue', '', $.gaze, btn('quiet', 'Change', () => h.gaze(), 'Turn looking left and right on or off')), el('div', 'pair', '', btn('pill', 'Practise first', () => h.practise()), ($.secondEarly = btn('pill second', 'Score on another screen', () => h.second()))));
    // getting ready
    $.barBox.append($.bar);
    $.readySkip = btn('quiet', 'Use the mouse instead', () => h.skip());
    const ready = el('section', 'ready', '', el('div', '', '', learn.dots, $.head, $.sub, $.barBox, this.ask.box, $.readySkip, learn.skip));
    this.ask.box.append(this.ask.yes, this.ask.note); this.ask.yes.onclick = () => h.filmMe(this.ask.yes.getAttribute('aria-pressed') !== 'true');
    this.ask.stop.onclick = () => h.filmMe(false);
    $.head.setAttribute('aria-live', 'polite');
    // performance
    $.mute = btn('tool text', 'Mute', () => h.mute());
    $.view = btn('tool text view', 'Your eyes', () => h.view(), 'Change the view');
    $.second = btn('tool text second', 'Second screen', () => h.second(), 'The score on another screen');
    const tools = el('div', 'tools', '', $.view, $.second, el('div', 'tool num', '', btn('', '−', () => h.key(-1), 'Lower the key'), $.pKey, btn('', '+', () => h.key(1), 'Raise the key')), el('div', 'tool num', '', btn('', '−', () => h.size(-1 as SizeId), 'Fewer players'), $.pSize, btn('', '+', () => h.size(9 as SizeId), 'More players')), $.mute, btn('tool text', 'Stop', () => h.stop()));
    const [, , keyTool, sizeTool, , stop] = [...tools.children] as HTMLElement[];
    explain($.view, 'See the hall through your own eyes, from behind yourself, or read the full score.');
    tools.prepend(this.ask.stop); explain(this.ask.stop, 'Stops filming you, and throws away what was filmed. They play on.');
    explain($.second, 'Opens the full score in its own window. Move it to your other screen, and keep the hall on this one.');
    explain(keyTool, 'The key. The whole piece moves higher or lower. The tune stays the same, and it sounds a little brighter or darker.');
    explain(sizeTool, 'The orchestra. More players sound big and warm, fewer sound close and clear.');
    explain($.mute, 'Turns the sound off for you. They play on.');
    explain(stop, 'Pauses them, and asks. You can take a bow now and keep the film.');
    explain(key, 'The whole piece moves higher or lower. The tune stays the same, and it sounds a little brighter or darker.', false);
    const play = el('section', 'play', '', this.sheet, el('div', 'through', '', $.through), el('div', 'now', '', $.piece, $.feel), $.mark, tools);
    root.append(this.keymap.box);
    // curtain
    $.replay = btn('pill', 'Watch yourself', () => h.watch());
    $.clip = btn('pill', 'Make a film', () => h.clip());
    $.acts.append(btn('go', 'A letter for you', () => h.letter()), $.replay, $.clip, btn('pill', 'Conduct again', () => h.again()), btn('pill', 'Back to the programme', () => h.home()));
    const after = el('section', 'after', '', el('div', 'card', '', $.bravo, this.by, $.line, $.facts, this.arms[1]), $.acts, ...(SITE.give ? [support()] : []));
    const watch = el('section', 'watch', '', el('div', 'cap', '', el('b', '', 'You, as the hall saw you'), btn('pill', 'Done', () => h.stop())));
    const fm = this.film, clip = el('section', 'clip', '', fm.frame, el('div', 'side', '', fm.head, fm.sub, el('div', 'bar', '', fm.bar), fm.acts));
    fm.head.setAttribute('aria-live', 'polite');
    $.say.setAttribute('role', 'status');
    const { gather, pass, board, note } = this.friends;
    const bow = this.bow.box, halt = this.halt;
    this.at = { door, house, music, hall, hands, dear, ready, play, after, watch, clip, own, credits, gather, pass, board, note, bow, halt };
    root.append(...Object.values(this.at), $.say);
  }

  /** The screen that is up. */
  on: Screen = 'none';
  show(s: Screen): void { this.on = s; for (const [k, e] of Object.entries(this.at)) { e.classList.toggle('on', k === s); (e as any).inert = k !== s; } if (s !== 'play' && s !== 'after') this.quiet(); (document.activeElement as HTMLElement | null)?.blur?.(); this.hooks.shown?.(s); this.eye?.lay(); if (s === 'music') this.near(); }
  /** Brings the chosen piece into sight. */
  private near(): void { for (const b of this.rows.values()) if (b.getAttribute('aria-pressed') === 'true') b.scrollIntoView({ block: 'center' }); }

  pick(p: PieceInfo): void {
    for (const [id, b] of this.rows) b.setAttribute('aria-pressed', String(id === p.id));
    this.$.piece.textContent = this.bill.title.textContent = p.title; this.bill.title.dir = 'auto'; this.picked = p.id;
    const ids = [...this.rows.keys()], i = ids.indexOf(p.id); this.bill.over.textContent = i < 0 ? 'Your own music' : `Choose the music: ${i + 1} of ${ids.length}`; this.bill.by.textContent = i < 0 ? 'From your own file' : p.composer;
  }
  orchestra(size: SizeId, players: number): void {
    const $ = this.$; $.slider.value = String(size); $.slider.style.setProperty('--k', `${(size / 3) * 100}%`); $.slider.setAttribute('aria-valuetext', `${SIZES[size].name}, ${players} players`);
    $.sizeName.textContent = SIZES[size].name; $.players.textContent = players === 1 ? 'one player' : `${players} players`; $.pSize.textContent = `${players} players`;
  }
  name(n: string): void { this.tonight.name.textContent = n || 'you'; this.tonight.name.dir = 'auto'; this.who.input.value = n; }
  dear(n: string): void { this.tonight.dear.textContent = n || 'everyone'; this.tonight.dear.dir = 'auto'; this.dearIn.value = n; }
  focusName(): void { this.who.input.focus({ preventScroll: true }); }
  place(p: PlaceId): void { for (const [k, b] of this.where.ways) b.setAttribute('aria-pressed', String(k === p)); this.tonight.hall.textContent = PLACES.find((x) => x.id === p)!.name.replace('The ', '').toLowerCase(); }
  /** Dots for the practice; null hides them. */
  practice(step: number | null, of = 4): void {
    const { dots, skip } = this.learn; skip!.style.display = step === null ? 'none' : ''; dots.style.display = step === null ? 'none' : '';
    this.at.ready.classList.toggle('learning', step !== null);
    if (step !== null) dots.replaceChildren(...Array.from({ length: of }, (_, i) => el('i', i < step ? 'done' : i === step ? 'now' : '')));
    this.$.readySkip!.style.display = step === null ? '' : 'none'; this.$.barBox.style.display = step === null ? '' : 'none';
  }
  cues(on: boolean): void { this.$.cues.textContent = on ? 'Sections glow before they come in. ' : 'Sections come in without a glow. '; }
  gaze(on: boolean): void { this.$.gaze.textContent = on ? 'Your view turns when you look to one side. ' : 'Your view stays straight ahead. '; }
  private halt = el('section', 'pass halt');
  /** Stopped before the end: bow now, go on, or leave. @param bow whether there's something to bow for. @param film whether it's enough for a film, and with them in it. */
  stopping(bow: boolean, film: 'no' | 'short' | 'hall' | 'me'): void {
    const r = this.hooks.rest, on = btn(bow ? 'pill' : 'go', 'Keep conducting', () => r.on()), leave = btn('pill', 'Leave', () => this.hooks.home());
    const line = bow ? 'Take your bow for what you’ve played so far, or carry on from here.' : 'The evening isn’t over. If you leave now, it isn’t kept.';
    const fine = film === 'me' ? 'After the bow you can watch it, and make a film with you in it. If you leave, all of it is thrown away.' : film === 'hall' ? 'After the bow you can watch it and make a film. If you leave, all of it is thrown away.' : film === 'short' ? 'A film needs about ten seconds of music, so there isn’t one yet.' : '';
    this.halt.replaceChildren(el('div', 'card', '', el('h2', '', 'Stop here?'), el('p', 'line', line), el('div', 'acts', '', ...(bow ? [btn('go', 'Take a bow', () => r.bow())] : []), on, leave), el('p', 'fine', fine)));
    this.show('halt'); on.focus({ preventScroll: true });
  }
  key(name: string): void { this.$.key.textContent = name; this.$.pKey.textContent = name; }
  /** Only for somebody conducting with a finger: there's more to it on a laptop. Never in the way. */
  private arms = [el('p', 'arms', 'Conducting with a finger here. On a laptop, you can use both arms.'), el('p', 'arms')];
  way(w: Way): void {
    for (const a of this.arms) a.hidden = !this.touch || w !== 'pointer';
    for (const [k, b] of this.$.ways) b.setAttribute('aria-pressed', String(k === w));
    this.tonight.way.textContent = w === 'camera' ? 'bare hands' : w === 'keys' ? 'the keyboard' : matchMedia('(pointer: coarse)').matches ? 'a finger' : 'the mouse';
  }
  ready(head: string, sub = '', skip = ''): void { const $ = this.$; if ($.head.textContent !== head) $.head.textContent = head; $.sub.textContent = sub; $.readySkip!.textContent = skip; $.readySkip!.style.visibility = skip ? 'visible' : 'hidden'; }
  /** The words lie on the closed curtain, like the first page of a programme. */
  drawn(on: boolean): void { this.at.ready.classList.toggle('drawn', on); }
  load(k: number | null): void { this.$.barBox.style.opacity = k === null ? '0' : '1'; if (k !== null) this.$.bar.style.transform = `scaleX(${k})`; }
  playing(through: number, feel: string, mark: string): void { const $ = this.$; $.through.style.transform = `scaleX(${through})`; if ($.feel.textContent !== feel) $.feel.textContent = feel; if ($.mark.textContent !== mark) $.mark.textContent = mark; }
  /** The button names the view it leads to. */
  view(next: string, reading = false): void { this.$.view!.textContent = next; this.at.play.classList.toggle('reading', reading); this.at.play.classList.toggle('stand', next === 'The score'); }
  muted(m: boolean): void { this.$.mute!.textContent = m ? 'Unmute' : 'Mute'; }
  /** The score is open in a window of its own. */
  twoScreens(on: boolean): void { this.$.second!.textContent = on ? 'Close the score' : 'Second screen'; this.$.secondEarly!.textContent = on ? 'Close the score window' : 'Score on another screen'; }
  say(text: string, secs = 4.2): void { clearTimeout(this.hush); this.$.say.textContent = text; this.$.say.classList.add('on'); this.hush = window.setTimeout(() => this.quiet(), secs * 1000); }
  quiet(): void { this.$.say.classList.remove('on'); }
  /** Adds the person's own piece to the programme, or changes the one that is there. */
  ownPiece(p: PieceInfo): void {
    let b = this.rows.get(p.id);
    if (!b) { b = btn('piece', '', () => this.hooks.pick(p.id)); this.rows.set(p.id, b); this.own.row!.before(b); }
    b.replaceChildren(el('span', 'who', p.composer), el('span', 'what', p.title), el('span', 'long num', `${Math.floor(p.seconds / 60)}:${String(p.seconds % 60).padStart(2, '0')}`), el('span', 'note', '', el('span', '', '', el('span', '', p.note))));
    for (const x of b.querySelectorAll<HTMLElement>('.who, .what')) x.dir = 'auto';
    (this.own.row!.querySelector('.what') as HTMLElement).textContent = 'Open something else';
  }
  reading(name: string): void { const o = this.own; o.head.textContent = 'Reading the notes.'; o.sub.textContent = name; o.parts.replaceChildren(); o.when.replaceChildren(); o.acts.replaceChildren(btn('pill', 'Cancel', () => this.hooks.seat(false))); this.show('own'); }
  unreadable(why: string): void { const o = this.own; o.head.textContent = 'That one can’t go on the stand.'; o.sub.textContent = why; o.parts.replaceChildren(); o.when.replaceChildren(); o.acts.replaceChildren(btn('go', 'Try another file', () => o.pick.click()), btn('pill', 'Back', () => this.hooks.seat(false))); this.show('own'); }
  /** Who plays what, for the person to check. */
  casting(title: string, facts: string, parts: { name: string; notes: number; role: Role }[], long: { bars: number; at: number; label(bar: number): string } | null, fresh = true): void {
    const o = this.own; o.head.textContent = title; o.head.dir = 'auto'; o.sub.textContent = facts;
    if (!fresh) return;
    o.parts.replaceChildren(...parts.map((p, i) => {
      const s = el('select'), id = `part${i}`; s.id = id;
      const group = (label: string, rows: [Role, string][]) => { const g = el('optgroup'); g.label = label; g.append(...rows.map(([v, t]) => { const x = el('option', '', t); x.value = v; x.selected = v === p.role; return x; })); return g; };
      s.append(group('Shared out', [['all', 'the whole orchestra'], ['strings', 'the strings'], ['winds', 'the woodwinds'], ['brass', 'the brass'], ['drums', 'the percussion']]), group('One section', Object.entries(PLAYERS) as [Inst, string][]), group('Or', [['none', 'nobody']]));
      s.onchange = () => this.hooks.role(i, s.value as Role);
      const l = el('label', '', p.name || `Part ${i + 1}`); l.htmlFor = id; l.dir = 'auto';
      return el('div', 'part', '', l, s);
    }));
    o.when.replaceChildren();
    if (long) {
      const r = el('input'), t = el('b', 'num', long.label(long.at)); r.type = 'range'; r.min = '0'; r.max = String(long.bars); r.value = String(long.at); r.id = 'from';
      const paint = () => { t.textContent = long.label(+r.value); r.style.setProperty('--k', `${(+r.value / Math.max(1, long.bars)) * 100}%`); }; paint();
      r.oninput = paint; r.onchange = () => this.hooks.from(+r.value);
      const l = el('label', '', 'Start at '); l.htmlFor = 'from'; o.when.append(el('div', 'row', '', el('span', '', '', l), t), r);
    }
    o.acts.replaceChildren(btn('go', 'Put it on the stand', () => this.hooks.seat(true)), btn('pill', 'Cancel', () => this.hooks.seat(false)));
    this.show('own');
  }
  castable(ok: boolean): void { const b = this.own.acts.querySelector<HTMLButtonElement>('.go'); if (b) b.disabled = !ok; }
  /** What the film should be, with a picture of it. @param best seconds of a short one @param whole seconds of a long one, or 0 if there's no such choice */
  chooseFilm(preview: HTMLCanvasElement, w: Want, can: { me: boolean; best: number; whole: number }, change: (w: Want) => void, forget: () => void): void {
    const f = this.film, long = (s: number) => { const m = Math.round(s / 60); return s < 90 ? `${Math.round(s)} seconds` : `about ${m} minutes`; };
    this.dropClip(); f.frame.className = `frame ${w.shape}`; f.frame.replaceChildren(preview); f.head.textContent = 'Your film'; f.bar.parentElement!.style.display = 'none';
    const pick = (label: string, opts: [string, boolean, Partial<Want>][]) => { const g = el('div', 'ways'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); for (const [t, on, to] of opts) { const b = btn('', t, () => { const k = [...f.acts.querySelectorAll('button')].indexOf(b); change({ ...w, ...to }); f.acts.querySelectorAll('button')[k]?.focus(); }); b.setAttribute('aria-pressed', String(on)); g.append(b); } return g; };
    const secs = w.whole ? can.whole : can.best; f.sub.textContent = `${{ concert: 'Calm, with long shots of the whole hall.', cinematic: 'Slow close-ups, as in the cinema.', quick: 'Short shots that change on your beat.' }[w.style]} It lasts ${long(secs)}, and takes as long to make. Keep this page in front until it’s done.`;
    f.acts.replaceChildren(
      pick('Its style', [['Concert', w.style === 'concert', { style: 'concert' }], ['Cinematic', w.style === 'cinematic', { style: 'cinematic' }], ['Quick cuts', w.style === 'quick', { style: 'quick' }]]),
      ...(can.me ? [pick('Who is in it', [['You and the orchestra', w.me, { me: true }], ['Only the orchestra', !w.me, { me: false }]])] : []),
      ...(can.whole ? [pick('How long', [['The best of it', !w.whole, { whole: false }], ['The whole piece', w.whole, { whole: true }]])] : []),
      pick('Its shape', [['Tall', w.shape === 'tall', { shape: 'tall' }], ['Wide', w.shape === 'wide', { shape: 'wide' }]]),
      btn('go', 'Make it', () => this.hooks.film(w)), btn('pill', 'Back', () => this.hooks.stop()), ...(can.me ? [btn('quiet', 'Throw my picture away', forget)] : []));
    if (this.on !== 'clip') this.show('clip');
  }
  /** Filming, with the picture as it is being made. */
  filming(canvas: HTMLCanvasElement, w: Want): void {
    const f = this.film; this.dropClip();
    f.frame.className = `frame ${w.shape}`; f.frame.replaceChildren(canvas);
    f.head.textContent = 'Making your film.'; f.sub.textContent = `${w.whole ? 'The whole piece' : 'The best moments of your performance'}, then your bow. It’s made here, on this device. Keep this page in front until it’s done.`;
    f.bar.parentElement!.style.display = ''; f.bar.style.transform = 'scaleX(0)';
    f.acts.replaceChildren(btn('pill', 'Cancel', () => this.hooks.stop())); this.show('clip');
  }
  filmed(k: number): void { this.film.bar.style.transform = `scaleX(${k})`; }
  clipReady(file: File): void {
    const f = this.film, v = el('video'); this.url = URL.createObjectURL(file);
    Object.assign(v, { src: this.url, controls: true, loop: true, playsInline: true }); v.setAttribute('aria-label', 'Your film');
    f.frame.replaceChildren(v); void v.play().catch(() => {});
    f.head.textContent = 'Your film is ready.'; f.sub.textContent = 'Only you have it. It goes nowhere unless you share it.'; f.bar.parentElement!.style.display = 'none';
    const save = el('a', 'go', 'Save it'); save.href = this.url; save.download = file.name;
    save.onclick = () => { save.textContent = 'Saved'; f.sub.textContent = 'Look in your downloads. Only you have it.'; setTimeout(() => (save.textContent = 'Save it again'), 4000); };
    const share = navigator.canShare?.({ files: [file] }) ? btn('pill', 'Share', () => { v.pause(); void navigator.share({ files: [file] }).catch(() => {}); }) : null;
    f.acts.replaceChildren(save, ...(share ? [share] : []), btn('pill', 'Make another', () => this.hooks.clip()), btn('pill', 'Back', () => this.hooks.stop()));
  }
  clipFailed(): void { const f = this.film; f.frame.replaceChildren(); f.head.textContent = 'The film didn’t work this time.'; f.sub.textContent = 'This browser stopped recording. Trying again often helps.'; f.bar.parentElement!.style.display = 'none'; f.acts.replaceChildren(btn('pill', 'Try again', () => this.hooks.clip()), btn('pill', 'Back', () => this.hooks.stop())); }
  dropClip(): void { this.film.frame.replaceChildren(); if (this.url) URL.revokeObjectURL(this.url); this.url = ''; }
  bravo(head: string, by: string, line: string, facts: [string, string][], replay: boolean, film = false): void {
    const $ = this.$; $.bravo.textContent = head; this.by.textContent = by; this.by.style.display = by ? '' : 'none'; $.line.textContent = line; $.facts.replaceChildren(...facts.map(([k, v]) => el('span', '', `${k} `, el('b', '', v)))); $.replay!.style.display = replay ? '' : 'none'; $.clip!.style.display = film ? '' : 'none';
  }
}
