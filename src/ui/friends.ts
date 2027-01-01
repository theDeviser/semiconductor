import { FUN, MOST } from '../baton';
import type { Friend, List, Prize } from '../baton';
import type { Letter } from '../note';
import { spoken, write } from './letter';
import { SITE_LINKS } from '../site';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '', ...kids: Node[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; e.append(...kids); return e;
};
const btn = (cls: string, text: string, f: () => void): HTMLButtonElement => { const b = el('button', cls, text); b.type = 'button'; b.onclick = f; return b; };
const said = (text: string, cls = ''): HTMLElement => { const x = el('b', cls, text); x.dir = 'auto'; return x; };

export interface FriendHooks { gather(f: Friend[]): void; leave(): void; taken(): void; fun(i: number): void; hire(i: number): void; again(): void; clip(): void; board(): void; closeNote(): void; share(): void; felt(i: number): void; count(yes: boolean): void }

/** The screens for passing the baton, and the note after the bow. */
export class FriendsUi {
  readonly gather = el('section', 'own gather'); readonly pass = el('section', 'pass'); readonly board = el('section', 'board'); readonly note = el('section', 'letter');
  private rows = el('div', 'names'); private more: HTMLButtonElement; private go: HTMLButtonElement;
  constructor(private h: FriendHooks) {
    this.more = btn('quiet', 'One more friend', () => { this.row(); this.count(); (this.rows.lastElementChild!.querySelector('input') as HTMLInputElement).focus(); });
    this.go = btn('go', 'Begin', () => { const f = this.friends(); if (f.length > 1) h.gather(f); });
    const form = el('form', 'panel', '', el('h3', '', 'Pass the baton'), el('p', 'fine', 'One piece, shared out among you. When your part is over the orchestra waits while you hand over. Nobody gets a score. Everybody gets a title.'), this.rows, this.more, el('div', 'acts', '', this.go, btn('pill', 'Cancel', () => h.leave())));
    form.onsubmit = (e) => { e.preventDefault(); this.go.click(); };
    this.gather.append(form);
  }
  private row(f: Friend = { name: '', first: true }): void {
    if (this.rows.children.length >= MOST) return;
    const n = this.rows.children.length + 1, name = el('input'), box = el('input'), l = el('label', 'first', '', box, el('span', '', 'First time'));
    name.type = 'text'; name.maxLength = 24; name.value = f.name; name.dir = 'auto'; name.autocomplete = 'off'; name.spellcheck = false; name.placeholder = `Friend ${n}`; name.setAttribute('aria-label', `Name of friend ${n}`); name.oninput = () => this.count();
    box.type = 'checkbox'; box.checked = f.first;
    this.rows.append(el('div', 'name', '', name, l)); this.count();
  }
  private friends(): Friend[] { return [...this.rows.children].map((r) => { const [a, b] = r.querySelectorAll('input'); return { name: a.value.replace(/\s+/g, ' ').trim().slice(0, 24), first: b.checked }; }).filter((f) => f.name); }
  private count(): void { this.go.disabled = this.friends().length < 2; this.more.style.display = this.rows.children.length >= MOST ? 'none' : ''; }
  open(known: Friend[], you: string): void {
    this.rows.replaceChildren();
    const f = known.length ? known : [{ name: you, first: false }, { name: '', first: true }]; f.forEach((x) => this.row(x)); this.count();
  }

  private ask(head: string, last: string, then: (i: number) => void, answers: readonly string[] = FUN): HTMLElement {
    const box = el('div', 'ask'), q = el('p', 'q', head); q.dir = 'auto';
    box.append(q, el('div', 'chips', '', ...answers.map((t, i) => { const b = btn('chip', t, () => { for (const x of box.querySelectorAll('.chip')) x.setAttribute('aria-pressed', String(x === b)); then(i); }); b.dir = 'auto'; return b; })));
    if (last) box.append(el('p', 'fine', last));
    return box;
  }
  /** Between two friends. */
  handover(from: string, to: string, camera: boolean): void {
    const h = el('h2', '', '', document.createTextNode('Pass the baton to '), said(to)), p = el('p', 'line', `Lovely, ${from}. They’re waiting.`); p.dir = 'auto';
    const b = btn('go', `${to} has the baton`, () => this.h.taken()); b.dir = 'auto';
    this.pass.replaceChildren(el('div', 'card', '', p, h, this.ask(`${from}, how was that?`, '', (i) => this.h.fun(i)), b, el('p', 'fine', camera ? 'Then step back, so that the camera sees only you.' : 'The orchestra begins again on your first beat.')));
  }
  /** After the bow: the last friend's answer, then the room's choice. */
  verdict(name: string): void { this.pass.replaceChildren(el('div', 'card', '', this.ask(`${name}, how was that?`, '', (i) => this.h.fun(i)))); }
  hire(names: string[], given: number): void {
    this.pass.replaceChildren(el('div', 'card', '', this.ask('Who should the orchestra hire?', 'Everyone may choose once, and yes, you may choose yourself.', (i) => this.h.hire(i), names), el('p', 'fine votes', given ? `${given} of ${names.length} have chosen.` : ''), btn('pill', given ? 'Enough, show us' : 'Skip', () => this.h.board())));
  }
  show(piece: string, people: { name: string; first: boolean; prize: Prize; tried: string[] }[], lists: List[], film: boolean): void {
    const cards = el('div', 'people', '', ...people.map((p) => { const t = el('p', 'tried', p.tried.length ? p.tried.map((x, i) => (i ? x : x.replace(/^./, (c) => c.toUpperCase()))).join(', ') + '.' : 'Kept everyone guessing.'); return el('article', '', '', el('div', 'top', '', said(p.name), ...(p.first ? [el('span', 'tag', 'first time')] : [])), el('h3', '', p.prize.title), el('p', 'why', p.prize.why), t); }));
    const all = el('div', 'lists', '', ...lists.map((l) => el('div', '', '', el('h4', '', l.head), el('ol', '', '', ...l.rows.map((r) => el('li', '', '', said(r.name), el('span', '', r.said)))), el('p', 'fine', l.note))));
    this.board.replaceChildren(el('div', 'roll', '', el('p', 'over', piece), el('h2', '', 'What an evening.'), cards, all, el('div', 'acts', '', btn('go', 'Again, new order', () => this.h.again()), ...(film ? [btn('pill', 'Make a clip', () => this.h.clip())] : []), btn('pill', 'Back to the programme', () => this.h.leave())), el('p', 'fine', 'This lives only on this screen. It’s gone when you leave.')));
    this.board.scrollTop = 0;
  }

  /** The letter from the house, and under it the few things that are theirs to do. */
  async letter(l: Letter, ask: () => boolean): Promise<void> {
    const narrow = innerWidth < 700, here = /^(localhost|127\.|\[)/.test(location.hostname) ? '' : location.host, sheet = el('div', 'sheet-of'), a = el('a', '', 'Where the quotation is from'); a.href = l.quote.source; a.target = '_blank'; a.rel = 'noopener noreferrer';
    sheet.setAttribute('role', 'img'); sheet.setAttribute('aria-label', spoken(l));
    const keep = btn('go', 'Keep the letter', () => {
      const c = sheet.querySelector('canvas'); if (!c) return;
      c.toBlob((blob) => { if (!blob) return; const url = URL.createObjectURL(blob), d = el('a'); d.href = url; d.download = 'Letter from Semiconductor.png'; d.click(); setTimeout(() => URL.revokeObjectURL(url), 20000); keep.textContent = 'Saved'; setTimeout(() => (keep.textContent = 'Keep the letter'), 3500); }, 'image/png');
    }); keep.disabled = true;
    const after = el('div', 'after-fun'), may = el('div', 'may');
    const scroll = el('div', 'desk', '', sheet, el('div', 'acts', '', keep, btn('pill', 'Back to the applause', () => this.h.closeNote())), el('p', 'fine', '', a, document.createTextNode(l.quote.ours ? '. Our translation.' : '')),
      this.ask('And how was it for you?', '', (i) => {
        this.h.felt(i);
        if (ask()) may.replaceChildren(el('p', 'fine', 'May we count your visit? The piece, the hall, camera or mouse, your answer above, which link brought you, and presses on our support links. Never your name or your picture.'), el('div', 'chips', '', ...['Yes, count it', 'No, thanks'].map((t, k) => btn('chip', t, () => { this.h.count(!k); may.replaceChildren(el('p', 'fine', k ? 'Fine. Nothing is sent.' : 'Thank you. You can change your mind on the privacy page.')); }))));
        const links = SITE_LINKS.filter((x) => (i < 2 ? x.id === 'idea' : x.id === 'support')).map((x) => { const k = el('a', 'quiet', x.text); k.href = x.href; return k; });
        after.replaceChildren(el('p', 'fine', i < 2 ? 'Thank you for being honest. That’s the most useful answer there is.' : i < 4 ? 'We’re glad. Do you know somebody who should stand up there too?' : 'The orchestra is already back in its seats.'), el('div', 'acts', '', ...(i >= 2 ? [btn('pill', 'Tell a friend', () => this.h.share())] : []), ...links));
      }), after, may); scroll.tabIndex = 0; this.note.replaceChildren(scroll); scroll.scrollTop = 0;
    const c = await write(l, narrow, here); sheet.replaceChildren(c); keep.disabled = false;
  }
  told(text: string): void { const f = this.note.querySelector('.after-fun .fine'); if (f) f.textContent = text; }
}
