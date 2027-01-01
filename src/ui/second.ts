import type { PageView } from '../page/view';
import type { Score } from '../types';

/** The score in a window of its own, to put on another screen. The hall's window draws into it, so both always show the same beat. */
export class SecondScreen {
  private win: Window | null = null; private doc: Document | null = null; private view: PageView | null = null; private shown = ''; private busy = false; 
  /** @param changed told when the window opens or goes away */
  constructor(private changed: (open: boolean) => void, private file: (f?: File) => void) { addEventListener('pagehide', () => this.win?.close()); }
  get open(): boolean { return !!this.win && !this.win.closed; }

  /** Call this from a press of a button, or the browser won't allow a window. @returns whether it opened */
  toggle(): boolean {
    if (this.open) { this.win!.close(); this.gone(); return true; }
    // beside the hall, as tall as the screen; the browser keeps it on a screen that exists
    const w = Math.min(1100, Math.round(screen.availWidth * 0.5)), h = screen.availHeight - 60;
    this.win = window.open('./score.html', 'semiconductor-score', `popup,width=${w},height=${h},left=${Math.max(0, screen.availWidth - w)},top=0`);
    if (!this.win) return false;
    this.win.focus(); this.changed(true); return true;
  }
  private gone(): void { this.win = this.doc = this.view = null; this.shown = ''; this.changed(false); }

  /** Sets the page up once it has loaded, and again if somebody reloads it. */
  private async furnish(d: Document): Promise<void> {
    this.busy = true; this.view = null; this.shown = '';
    try {
      const make = (tag: string, cls = '', text = '') => { const e = d.createElement(tag); e.className = cls; e.textContent = text; return e; };
      const sheet = make('div', 'sheet'), wait = make('div', 'wait'), full = make('button', '', 'Full screen');
      wait.append(make('h1', '', 'The score'), make('p', '', 'The music appears here as soon as you’re on the podium. Move this window to your other screen.'));
      full.addEventListener('click', () => { void (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen()).catch(() => undefined); });
      d.addEventListener('fullscreenchange', () => { d.body.classList.toggle('full', !!d.fullscreenElement); full.textContent = d.fullscreenElement ? 'Leave full screen' : 'Full screen'; full.blur(); });
      // the keys still conduct when this window is the one in front
      for (const type of ['keydown', 'keyup'] as const) d.addEventListener(type, (e) => { if (e.code === 'Escape' || e.code === 'Tab' || e.ctrlKey || e.metaKey || e.altKey || (e.target === full && (e.code === 'Space' || e.code === 'Enter'))) return; e.preventDefault(); dispatchEvent(new KeyboardEvent(type, { code: e.code, key: e.key, repeat: e.repeat, shiftKey: e.shiftKey, bubbles: true })); });
      d.addEventListener('dragover', (e) => e.preventDefault()); d.addEventListener('drop', (e) => { e.preventDefault(); this.file(e.dataTransfer?.files[0]); });
      for (const f of document.fonts) try { d.fonts.add(f); } catch { /* this browser keeps fonts to their own page; the system's own will do */ }
      d.body.replaceChildren(sheet, wait, full); d.body.className = 'waiting'; this.doc = d;
      const { PageView } = await import('../page/view'), v = await PageView.open(sheet); if (this.doc === d) this.view = v;
    } catch (e) { console.warn(e); }
    this.busy = false;
  }

  /** Called on every frame. Costs nothing while there's no window. */
  follow(score: Score | null, shift: number, pos: number, rate: number): void {
    if (!this.win) return;
    if (this.win.closed) return this.gone();
    let d: Document; try { d = this.win.document; } catch { return this.gone(); } // somebody went elsewhere in it
    if (d !== this.doc) { if (!this.busy && d.readyState === 'complete' && /score(\.html)?$/.test(d.location.pathname)) void this.furnish(d); return; }
    const on = !!score && !!this.view; if (d.body.classList.contains('waiting') === on) d.body.classList.toggle('waiting', !on);
    if (!on) return;
    const now = `${score.id}/${score.title}/${shift}`; if (this.shown !== now) { this.shown = now; this.view!.set(score, shift); d.title = `${score.title} · The score`; }
    this.view!.follow(pos, rate);
  }
}
