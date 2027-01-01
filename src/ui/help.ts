const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** One small bubble for the whole app. It shows on hover, on keyboard focus, and for a moment after a tap, and screen readers hear it too. */
let bubble: HTMLElement | null = null, late = 0, no = 0;
export function explain(target: HTMLElement, text: string, below = true): void {
  const id = `help${++no}`, hidden = el('span', '', text); hidden.id = id; hidden.hidden = true; target.after(hidden);
  for (const b of target.matches('button') ? [target] : target.querySelectorAll('button')) b.setAttribute('aria-describedby', id);
  const show = (wait: number, stay = 0) => {
    clearTimeout(late);
    late = window.setTimeout(() => {
      if (!bubble) { bubble = el('div', 'tip'); bubble.setAttribute('aria-hidden', 'true'); document.getElementById('ui')!.append(bubble); }
      bubble.textContent = text; bubble.classList.add('on');
      const r = target.getBoundingClientRect(), w = Math.min(270, innerWidth - 24); bubble.style.width = `${w}px`;
      bubble.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2))}px`;
      const h = bubble.offsetHeight, under = below && r.bottom + 10 + h < innerHeight; bubble.style.top = `${under ? r.bottom + 10 : Math.max(8, r.top - h - 10)}px`;
      if (stay) late = window.setTimeout(hide, stay);
    }, wait);
  };
  const hide = () => { clearTimeout(late); bubble?.classList.remove('on'); };
  target.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(350); });
  target.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  target.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') show(0, 3600); });
  target.addEventListener('focusin', (e) => { if ((e.target as HTMLElement).matches(':focus-visible')) show(0); });
  target.addEventListener('focusout', hide);
}

/** What the keys do. The codes are the ones src/conduct/pointer.ts and src/main.ts listen for. */
export const KEYS: { codes: string[]; caps: string[]; what: string }[] = [
  { codes: ['Space'], caps: ['space'], what: 'The beat' },
  { codes: ['ArrowUp', 'ArrowDown'], caps: ['↑', '↓'], what: 'Louder, softer' },
  { codes: ['ArrowLeft', 'ArrowRight'], caps: ['←', '→'], what: 'Violins, cellos' },
  { codes: ['KeyV'], caps: ['V'], what: 'Change the view' },
  { codes: ['Escape'], caps: ['esc'], what: 'Stop' },
];
/** Pictures of the keys that go down when you press them. */
export class KeyMap {
  readonly box = el('div', 'keymap'); private caps = new Map<string, HTMLElement>();
  constructor(live = true) {
    for (const k of KEYS) {
      const row = el('div', 'k'), caps = el('span', 'caps');
      k.codes.forEach((code, i) => { const c = el('kbd', code === 'Space' ? 'wide' : '', k.caps[i]); this.caps.set(code, c); caps.append(c); });
      row.append(caps, el('span', 'what', k.what)); this.box.append(row);
    }
    if (!live) return;
    addEventListener('keydown', (e) => this.caps.get(e.code)?.classList.add('down'));
    addEventListener('keyup', (e) => this.caps.get(e.code)?.classList.remove('down'));
    addEventListener('blur', () => this.caps.forEach((c) => c.classList.remove('down')));
  }
  /** Lights up the keys that matter right now. */
  want(codes: string[]): void { this.box.classList.toggle('asks', codes.length > 0); this.caps.forEach((c, code) => c.classList.toggle('want', codes.includes(code))); }
}
