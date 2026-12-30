import { GROUP } from '../types';
import type { Group, Inst } from '../types';
import { Q, signature } from './notation';
import type { Bar, Clef, Sheet, Sign, Staff } from './notation';

const FONT = 'Semiconductor Notes';
const G = {
  treble: '\uE050', alto: '\uE05C', tenor: '\uE05C', bass: '\uE062', drum: '\uE069', whole: '\uE0A2', half: '\uE0A3', black: '\uE0A4', up: ['', '\uE240', '\uE242', '\uE244'], down: ['', '\uE241', '\uE243', '\uE245'],
  acc: { '-2': '\uE264', '-1': '\uE260', '0': '\uE261', '1': '\uE262', '2': '\uE263' } as Record<string, string>, rest: { 1: '\uE4E3', 2: '\uE4E4', 4: '\uE4E5', 8: '\uE4E6', 16: '\uE4E7', 32: '\uE4E8' } as Record<number, string>,
  dyn: { ppp: '\uE52A', pp: '\uE52B', p: '\uE520', mp: '\uE52C', mf: '\uE52D', f: '\uE522', ff: '\uE52F', fff: '\uE530' } as Record<string, string>, hold: '\uE4C0', dot: '\uE1E7', trem: '\uE222', top: '\uE003', bottom: '\uE004',
  met: { 0.5: '\uECA7', 1: '\uECA5', 2: '\uECA3' } as Record<number, string>, metDot: '\uECB7',
};
/** Line number of the middle line of the staff, counted like Head.line: middle C is 35. */
const MIDDLE: Record<Clef, number> = { treble: 41, alto: 35, tenor: 33, bass: 29, drum: 34 };
/** Where the sharps and flats of a key sit, as steps above the middle line of the treble staff. */
const SHARP = [4, 1, 5, 2, -1, 3, 0], FLAT = [0, 3, -1, 2, -2, 1, -3], KEY_DROP: Record<Clef, number> = { treble: 0, alto: -1, tenor: 1, bass: -2, drum: 0 };
const FAMILY: Group[][] = [['woodwinds'], ['brass'], ['percussion'], ['harp'], ['high strings', 'low strings']];
const familyOf = (i: Inst): number => (i === 'hpsi' ? 3 : FAMILY.findIndex((f) => f.includes(GROUP[i])));

export interface System { from: number; to: number; staves: Staff[]; /** Width asked for by each bar, in staff spaces. */ wants: number[]; cols: Map<number, number>[] }
export interface Placed { bar: number; x: number; y: number; w: number; h: number; /** Horizontal place of each moment in the bar. */ cols: [number, number][] }
export interface Leaf { from: number; to: number; systems: System[]; sp: number }

export async function loadNotes(url: string): Promise<void> {
  if ([...document.fonts].some((f) => f.family.includes(FONT))) return;
  const f = new FontFace(FONT, `url(${JSON.stringify(url)})`); await f.load(); document.fonts.add(f);
}

function clefOf(s: Staff, from: number, to: number): Clef {
  if (s.inst === 'tri' || s.inst === 'cym' || s.inst === 'bd') return 'drum';
  if (s.half === 1) return 'bass';
  const m = s.mid.slice(from, to).filter((x) => !Number.isNaN(x)).sort((a, b) => a - b), mid = m[m.length >> 1] ?? 0;
  if (s.inst === 'va') return mid > 73 ? 'treble' : 'alto';
  if (s.inst === 'vc' || s.inst === 'bn' || s.inst === 'tbn') return mid > 68 && s.inst === 'vc' ? 'treble' : mid > 60 ? 'tenor' : 'bass';
  if (s.inst === 'hn') return m.length && mid < 48 ? 'bass' : 'treble';
  return s.inst === 'db' || s.inst === 'tba' || s.inst === 'timp' ? 'bass' : 'treble';
}

const spread = (dt: number) => 1.35 + 1.5 * Math.log2(1 + dt / 7);
/** How much room one bar needs, and where each moment falls in it. */
function columns(bar: Bar, i: number, staves: Staff[]): { want: number; cols: Map<number, number> } {
  const at = new Set<number>([0]), sharp = new Map<number, number>();
  for (const s of staves) for (const v of s.bars[i].voices) for (const n of v) { if (n.bar) continue; at.add(n.at); const k = n.heads.filter((h) => h.mark !== null).length; if (k) sharp.set(n.at, Math.max(sharp.get(n.at) ?? 0, k > 1 ? 1.9 : 1.1)); }
  const list = [...at].sort((a, b) => a - b), cols = new Map<number, number>(); let x = 1.1;
  list.forEach((a, k) => { x += sharp.get(a) ?? 0; cols.set(a, x); x += spread((list[k + 1] ?? bar.len) - a); });
  return { want: x + 0.2, cols };
}

/** Room at the left for names, clef and key. */
const LEFT = 9.5;
const headRoom = (sheet: Sheet, bar: number) => 3.4 + Math.abs(sheet.fifths) * 1.0 + (bar === 0 || changed(sheet, bar) ? 2.4 : 0);
const changed = (s: Sheet, b: number) => b === 0 || s.bars[b].beats !== s.bars[b - 1].beats || s.bars[b].unit !== s.bars[b - 1].unit;

const GAP = 5.4, FAM = 1.6, TOP = 7.6, FOOT = 5;
const tallOf = (staves: Staff[]) => staves.reduce((h, s, i) => h + 4 + GAP + (i && familyOf(s.inst) !== familyOf(staves[i - 1].inst) ? FAM : 0), TOP + FOOT - GAP);

/**
 * Lays the whole piece out in pages for paper of this size.
 * Players who are silent for a whole line are left out of it, as in most printed scores.
 */
export function paginate(sheet: Sheet, w: number, h: number, smallest = 4): Leaf[] {
  const n = sheet.bars.length, all = sheet.staves;
  let sp = Math.min(9.5, Math.max(smallest, h / tallOf(all)));
  // a small band leaves room for a second line
  if (h / tallOf(all) > 10.5) { const two = (h / tallOf(all)) / 2; if (two >= 6) sp = Math.min(9.5, two); }
  // room for two or three bars at least
  sp = Math.max(smallest * 0.8, Math.min(sp, w / (w < 600 ? 66 : 46)));
  const measured = sheet.bars.map((b, i) => columns(b, i, all));
  const lines: System[] = []; const wide = w / sp - LEFT - 1.5;
  for (let a = 0; a < n; ) {
    let z = a, sum = headRoom(sheet, a);
    while (z < n && (z === a || sum + measured[z].want * 0.86 + (z > a && changed(sheet, z) ? 2.4 : 0) <= wide)) { sum += measured[z].want * 0.86; z++; }
    let staves = all.filter((s) => s.empty.slice(a, z).some((e) => !e) || (s.half === 1 && all.some((o) => o.inst === s.inst && o.half === 0 && o.empty.slice(a, z).some((e) => !e))) || (s.half === 0 && all.some((o) => o.inst === s.inst && o.half === 1 && o.empty.slice(a, z).some((e) => !e))));
    if (!staves.length) staves = all.filter((s) => GROUP[s.inst].endsWith('strings')); if (!staves.length) staves = all.slice(0, 1);
    // on a small screen the busiest lines win
    const fits = Math.max(1, Math.floor((h / sp - TOP - FOOT + GAP) / (4 + GAP + 0.4)));
    if (staves.length > fits) { const busy = (s: Staff) => s.bars.slice(a, z).reduce((c, b) => c + b.voices.reduce((d, v) => d + v.filter((x) => x.heads.length).length, 0), 0) + (s.inst === 'vn1' ? 1e3 : s.inst === 'vc' ? 500 : 0); const keep = new Set([...staves].sort((x, y) => busy(y) - busy(x)).slice(0, fits)); staves = staves.filter((s) => keep.has(s)); }
    lines.push({ from: a, to: z, staves, wants: measured.slice(a, z).map((m) => m.want), cols: measured.slice(a, z).map((m) => m.cols) });
    a = z;
  }
  const leaves: Leaf[] = []; let room = 0;
  for (const s of lines) {
    const need = tallOf(s.staves) * sp, last = leaves[leaves.length - 1];
    if (last && need <= room) { last.systems.push(s); last.to = s.to; room -= need; } else { leaves.push({ from: s.from, to: s.to, systems: [s], sp }); room = h - need; }
  }
  return leaves;
}

export interface Look { ink: string; soft: string; serif: string; title?: string; tempo?: (bar: number) => string | null; pulse?: number }

/** Draws one page. Returns where every bar went, so that a light can follow the music. */
export function drawLeaf(g: CanvasRenderingContext2D, sheet: Sheet, leaf: Leaf, w: number, h: number, look: Look): Placed[] {
  const { sp } = leaf, out: Placed[] = [], used = leaf.systems.reduce((a, s) => a + tallOf(s.staves) * sp, 0), extra = Math.max(0, h - used) / (leaf.systems.length + 1);
  // a page with few players gets more air between the staves
  let y = Math.min(extra, sp * 6);
  for (const s of leaf.systems) { const roomy = Math.min(sp * 2.4, extra / Math.max(1, s.staves.length)); out.push(...drawSystem(g, sheet, s, y, w, sp, roomy, look)); y += tallOf(s.staves) * sp + roomy * s.staves.length + Math.min(extra * 0.4, sp * 4); }
  return out;
}

function drawSystem(g: CanvasRenderingContext2D, sheet: Sheet, sys: System, y0: number, w: number, sp: number, roomy: number, look: Look): Placed[] {
  const { staves, from, to } = sys, thin = Math.max(0.7, sp * 0.12), left = LEFT * sp, right = w - 1.5 * sp, placed: Placed[] = [];
  g.fillStyle = g.strokeStyle = look.ink; g.textBaseline = 'alphabetic'; g.lineCap = 'butt';
  const glyph = (c: string, x: number, y: number, k = 1, align: CanvasTextAlign = 'left') => { g.font = `${4 * sp * k}px "${FONT}"`; g.textAlign = align; g.fillText(c, x, y); };
  const line = (x1: number, y1: number, x2: number, y2: number, wide = thin) => { g.lineWidth = wide; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };

  // staves
  const ys: number[] = []; let y = y0 + TOP * sp;
  staves.forEach((s, i) => { if (i && familyOf(s.inst) !== familyOf(staves[i - 1].inst)) y += FAM * sp; ys.push(y + 2 * sp); y += (4 + GAP) * sp + roomy; }); // the middle line
  const top = ys[0] - 2 * sp, bottom = ys[ys.length - 1] + 2 * sp, clefs = staves.map((s) => clefOf(s, from, to));
  staves.forEach((_, i) => { const drum = clefs[i] === 'drum'; for (let l = -2; l <= 2; l++) if (!drum || l === 0) line(left, ys[i] + l * sp, right, ys[i] + l * sp); });

  // names, brackets, braces
  staves.forEach((s, i) => {
    if (s.half === 1) return; const two = staves[i + 1]?.inst === s.inst, ny = two ? (ys[i] + ys[i + 1]) / 2 : ys[i];
    g.font = `${Math.max(9, sp * 2.15)}px ${look.serif}`; g.textAlign = 'right'; g.fillText(from === 0 && g.measureText(s.name).width < left - 2.3 * sp ? s.name : s.short, left - 1.9 * sp, ny + sp * 0.7);
    if (two) { const a = ys[i] - 2 * sp, b = ys[i + 1] + 2 * sp, m = (a + b) / 2, x = left - 0.4 * sp; g.lineWidth = thin * 2.4; g.beginPath(); g.moveTo(x, a); g.bezierCurveTo(x - 1.4 * sp, a + (m - a) * 0.5, x + 0.3 * sp, m - (m - a) * 0.4, x - 1.1 * sp, m); g.bezierCurveTo(x + 0.3 * sp, m + (m - a) * 0.4, x - 1.4 * sp, b - (b - m) * 0.5, x, b); g.stroke(); }
  });
  const blocks: [number, number][] = [];
  staves.forEach((s, i) => { const f = familyOf(s.inst); if (i && familyOf(staves[i - 1].inst) === f) blocks[blocks.length - 1][1] = i; else blocks.push([i, i]); });
  for (const [a, b] of blocks) if (b > a && familyOf(staves[a].inst) !== 3) { const x = left - 0.85 * sp; line(x, ys[a] - 2.2 * sp, x, ys[b] + 2.2 * sp, sp * 0.45); glyph(G.top, x - sp * 0.22, ys[a] - 2.2 * sp); glyph(G.bottom, x - sp * 0.22, ys[b] + 2.2 * sp); }
  line(left, top, left, bottom);

  // clefs and keys
  staves.forEach((_, i) => {
    const c = clefs[i], y = ys[i], x = left + 0.6 * sp;
    glyph(G[c], x, c === 'treble' ? y + sp : c === 'bass' ? y - sp : c === 'tenor' ? y - sp : y);
    if (c === 'drum') return;
    const seq = sheet.fifths > 0 ? SHARP : FLAT;
    for (let k = 0; k < Math.abs(sheet.fifths); k++) { let p = seq[k] + KEY_DROP[c]; if (c === 'tenor') p = sheet.fifths > 0 ? [-2, 2, -1, 3, 0, 4, 1][k] : seq[k] + 1; glyph(sheet.fifths > 0 ? G.acc['1'] : G.acc['-1'], x + (3.1 + k) * sp, y - (p * sp) / 2); }
  });

  // bars share the width that is left
  let x = left + headRoom(sheet, from) * sp; if (changed(sheet, from)) time(from, x - 2.3 * sp);
  const signs = sys.wants.map((_, i) => (i && changed(sheet, from + i) ? 2.4 * sp : 0)), free = right - x - signs.reduce((a, b) => a + b, 0), full = sys.wants.reduce((a, b) => a + b, 0), short = to === sheet.bars.length && full * sp * 1.7 < free, k = short ? 1.7 * sp : free / full;
  function time(b: number, tx: number): void { const { beats, unit } = sheet.bars[b], dig = (n: number) => [...String(n)].map((d) => String.fromCharCode(0xe080 + +d)).join(''); staves.forEach((_, i) => { if (clefs[i] === 'drum') { glyph(dig(beats), tx + sp, ys[i] - sp, 1, 'center'); glyph(dig(unit), tx + sp, ys[i] + sp, 1, 'center'); return; } glyph(dig(beats), tx + sp, ys[i] - sp, 1, 'center'); glyph(dig(unit), tx + sp, ys[i] + sp, 1, 'center'); }); }

  const slurs = staves.map(() => new Map<number, { x: number; y: number; up: boolean }>()), lowest = new Map<string, number>(), ties = staves.map(() => new Map<string, { x: number; y: number }>());
  for (let b = from; b < to; b++) {
    const i = b - from, bar = sheet.bars[b]; if (signs[i]) { time(b, x + 0.2 * sp); x += signs[i]; }
    const bw = sys.wants[i] * k, cols = sys.cols[i], cx = (at: number) => { const v = cols.get(at); if (v !== undefined) return x + v * k; let lo = 0, hi = bar.len, xl = 1.1, xh = sys.wants[i]; for (const [a, p] of cols) { if (a <= at && a >= lo) { lo = a; xl = p; } if (a > at && a < hi) { hi = a; xh = p; } } return x + (xl + ((xh - xl) * (at - lo)) / Math.max(1, hi - lo)) * k; };
    if (b > 0) { g.font = `${Math.max(8, sp * 1.75)}px ${look.serif}`; g.textAlign = 'left'; g.fillStyle = look.soft; g.fillText(String(b + 1), x + (i ? 0.1 : -headRoom(sheet, from) + 0.2) * sp, top - 2.1 * sp); g.fillStyle = look.ink; }
    const says = look.tempo?.(b); if (says) { g.font = `600 ${Math.max(10, sp * 2.5)}px ${look.serif}`; g.textAlign = 'left'; g.fillText(says, x, top - 4.9 * sp); }
    staves.forEach((s, si) => {
      const sb = s.bars[b], two = sb.voices.length > 1, mid = MIDDLE[clefs[si]], yOf = (l: number) => ys[si] - ((l - mid) * sp) / 2;
      if (!two) slurs[si].delete(1);
      sb.voices.forEach((v, vi) => drawVoice(v, two ? (vi ? -1 : 1) : 0, si, yOf, cx, bar, vi));
      for (const m of s.marks) if (m.bar === b) { const mx = cx(m.at), low = Math.max(ys[si] + 4.6 * sp, lowest.get(`${si}/${bar.t}/${m.at}`) ?? 0); if (m.dyn) glyph(G.dyn[m.text], mx, low, 0.92); else { g.font = `italic ${Math.max(9, sp * 2)}px ${look.serif}`; g.textAlign = 'left'; g.fillText(m.text, mx - 0.3 * sp, ys[si] - 3.3 * sp); } }
    });
    placed.push({ bar: b, x, y: top - 0.8 * sp, w: bw, h: bottom - top + 1.6 * sp, cols: [...cols].map(([a, p]) => [a, x + p * k] as [number, number]) });
    x += bw;
    const last = b === sheet.bars.length - 1;
    for (const [a, z] of blocks) { const up = clefs[a] === 'drum' ? 1 : 2, dn = clefs[z] === 'drum' ? 1 : 2; line(x, ys[a] - up * sp, x, ys[z] + dn * sp); if (last) { line(x + 0.55 * sp, ys[a] - up * sp, x + 0.55 * sp, ys[z] + dn * sp, sp * 0.5); } }
  }
  // slurs that run on into the next line
  slurs.forEach((m) => { for (const s of m.values()) arc(s.x, s.y, right, s.y, s.up, 1); });
  return placed;

  function arc(x1: number, y1: number, x2: number, y2: number, up: boolean, deep: number): void {
    const d = (up ? -1 : 1) * Math.min(2.2, 0.55 + ((x2 - x1) / sp) * 0.09) * sp * deep, w1 = x2 - x1;
    if (w1 < sp * 0.4) return;
    g.beginPath(); g.moveTo(x1, y1); g.bezierCurveTo(x1 + w1 * 0.25, y1 + d * 1.25, x2 - w1 * 0.25, y2 + d * 1.25, x2, y2); g.bezierCurveTo(x2 - w1 * 0.27, y2 + d * 1.02, x1 + w1 * 0.27, y1 + d * 1.02, x1, y1); g.fill(); g.lineWidth = thin * 0.6; g.stroke();
  }

  function drawVoice(v: Sign[], force: number, si: number, yOf: (l: number) => number, cx: (at: number) => number, bar: Bar, vi: number): void {
    const mid = MIDDLE[clefs[si]], nw = 1.18 * sp;
    if (!(v[0]?.slurIn && v[0].heads.length)) slurs[si].delete(vi); // nobody carried it over the bar line
    // which notes share a beam
    const groups: Sign[][] = []; let run: Sign[] = [];
    const shut = () => { if (run.length > 1) groups.push(run); run = []; };
    for (const s of v) { if (!s.heads.length || s.value < 8) { shut(); continue; } if (run.length && Math.floor(run[0].at / bar.beat) !== Math.floor(s.at / bar.beat)) shut(); run.push(s); }
    shut();
    const beamed = new Map<Sign, Sign[]>(); for (const gr of groups) for (const s of gr) beamed.set(s, gr);
    const wayOf = (ss: Sign[]) => { if (force) return force; const lo = Math.min(...ss.map((s) => s.heads[0].line)), hi = Math.max(...ss.map((s) => s.heads[s.heads.length - 1].line)); return hi - mid > mid - lo ? -1 : 1; };
    const tips = new Map<Sign, { way: number; tip: number }>();
    for (const gr of groups) {
      const way = wayOf(gr), sx = gr.map((s) => cx(s.at) + (way > 0 ? nw : 0)), end = gr.map((s) => (way > 0 ? yOf(s.heads[s.heads.length - 1].line) : yOf(s.heads[0].line)) - way * 3.4 * sp), deep = Math.max(...gr.map((s) => Math.log2(s.value) - 2));
      let slope = (end[end.length - 1] - end[0]) / Math.max(1, sx[sx.length - 1] - sx[0]); slope = Math.max(-0.22, Math.min(0.22, slope * 0.55));
      let base = way > 0 ? Infinity : -Infinity; gr.forEach((_, i) => { const at = end[i] - slope * (sx[i] - sx[0]) - way * Math.max(0, deep - 2) * 0.5 * sp; base = way > 0 ? Math.min(base, at) : Math.max(base, at); });
      const yb = (px: number) => base + slope * (px - sx[0]), thick = 0.48 * sp;
      const bar1 = (x1: number, x2: number, level: number) => { const o = way * level * 0.75 * sp; g.beginPath(); g.moveTo(x1, yb(x1) + o); g.lineTo(x2, yb(x2) + o); g.lineTo(x2, yb(x2) + o + way * thick); g.lineTo(x1, yb(x1) + o + way * thick); g.fill(); };
      for (let L = 0; L < deep; L++) for (let i = 0; i < gr.length; i++) {
        const has = (s?: Sign) => !!s && Math.log2(s.value) - 2 > L; if (!has(gr[i])) continue;
        if (has(gr[i + 1])) bar1(sx[i] - thin / 2, sx[i + 1] + thin / 2, L); else if (!has(gr[i - 1])) { const back = i > 0; bar1(sx[i] - (back ? 1.1 * sp : 0), sx[i] + (back ? 0 : 1.1 * sp), L); }
      }
      gr.forEach((s, i) => tips.set(s, { way, tip: yb(sx[i]) }));
      if (gr[0].triplet) { g.font = `italic ${Math.max(8, sp * 1.7)}px ${look.serif}`; g.textAlign = 'center'; g.fillText('3', (sx[0] + sx[sx.length - 1]) / 2, yb((sx[0] + sx[sx.length - 1]) / 2) + (way > 0 ? -0.5 * sp : 1.7 * sp)); }
    }
    for (const s of v) {
      const x = cx(s.at);
      if (!s.heads.length) {
        const push = force * 2 * sp; if (s.bar) { glyph(G.rest[1], (cx(0) + cx(bar.len)) / 2 - 0.5 * sp, ys[si] - (clefs[si] === 'drum' ? 0 : sp) - push); continue; }
        glyph(G.rest[s.value], x, ys[si] - (s.value === 1 ? sp : 0) - push); for (let d = 0; d < s.dots; d++) glyph(G.dot, x + (1.5 + d * 0.6) * sp, ys[si] - 0.5 * sp - push); continue;
      }
      const group = beamed.get(s), way = group ? tips.get(s)!.way : wayOf([s]), low = yOf(s.heads[0].line), high = yOf(s.heads[s.heads.length - 1].line), hw = (s.value === 1 ? 1.69 : 1.18) * sp;
      // ledger lines
      if (clefs[si] !== 'drum') { for (let l = mid + 6; l <= s.heads[s.heads.length - 1].line; l += 2) line(x - 0.4 * sp, yOf(l), x + hw + 0.4 * sp, yOf(l), thin * 1.2); for (let l = mid - 6; l >= s.heads[0].line; l -= 2) line(x - 0.4 * sp, yOf(l), x + hw + 0.4 * sp, yOf(l), thin * 1.2); }
      let prev = -99, side = 0, accX = 0, accLine = -99;
      s.heads.forEach((h) => {
        side = h.line - prev === 1 && !side ? 1 : 0; prev = h.line; const hy = yOf(h.line), hx = x + side * (way > 0 ? hw : -hw) * (h.line - prev === 1 ? 1 : 1);
        glyph(s.value === 1 ? G.whole : s.value === 2 ? G.half : G.black, hx, hy);
        if (h.mark !== null) { accX = h.line - accLine < 6 ? accX + 1 : 0; accLine = h.line; glyph(G.acc[String(Math.max(-2, Math.min(2, h.mark)))], x - (1.25 + accX * 1.05) * sp, hy); }
        for (let d = 0; d < s.dots; d++) glyph(G.dot, x + hw + (0.45 + d * 0.6) * sp, h.line % 2 === mid % 2 ? hy - 0.5 * sp : hy);
        const id = `${vi}/${h.line}`, was = ties[si].get(id);
        if (s.tieIn) { arc(was ? was.x : left + (headRoom(sheet, from) - 1) * sp, hy + (way > 0 ? 0.75 : -0.75) * sp, x - 0.1 * sp, hy + (way > 0 ? 0.75 : -0.75) * sp, way < 0, 0.8); ties[si].delete(id); }
        if (s.tieOut) ties[si].set(id, { x: x + hw + 0.1 * sp, y: hy });
      });
      let tip = way > 0 ? high : low;
      if (s.value > 1) {
        tip = group ? tips.get(s)!.tip : (way > 0 ? Math.min(high - 3.5 * sp, yOf(mid)) : Math.max(low + 3.5 * sp, yOf(mid))) - way * (s.value >= 32 ? 0.8 * sp : 0);
        const px = way > 0 ? x + hw - thin / 2 : x + thin / 2; line(px, (way > 0 ? low : high) - way * 0.16 * sp, px, tip, thin * 1.05);
        if (!group && s.value >= 8) glyph((way > 0 ? G.up : G.down)[Math.log2(s.value) - 2], px - thin / 2, tip);
        if (s.trem) glyph(G.trem, px, (tip + (way > 0 ? high : low)) / 2, 0.95);
      } else if (s.trem) glyph(G.trem, x + hw / 2, high - 1.8 * sp, 0.95);
      if (s.triplet && !group) { g.font = `italic ${Math.max(8, sp * 1.7)}px ${look.serif}`; g.textAlign = 'center'; g.fillText('3', x + hw / 2, way > 0 ? tip - 0.5 * sp : tip + 1.7 * sp); }
      const under = way > 0 ? low + sp : high - sp; // the side of the head without a stem
      if (s.stac) glyph(G.dot, x + hw / 2 - 0.2 * sp, under + (way > 0 ? 0.1 : -0.1) * sp);
      if (s.hold && vi === 0) glyph(G.hold, x + hw / 2 - 1.2 * sp, Math.min(ys[si] - 2.7 * sp, (way > 0 ? tip : high) - 0.9 * sp));
      // slurs go from the note before the first joined one to the last
      const open = slurs[si].get(vi), here = { x: x + hw / 2, y: under + (way > 0 ? 0.2 : -0.2) * sp, up: way < 0 };
      const next = v[v.indexOf(s) + 1], goes = next ? next.slurIn && next.heads.length > 0 : slurInNext(si, bar, vi);
      if (s.slurIn && open) { if (!goes) { const up = open.up, yy = up ? high - (way > 0 ? sp * 0.4 + (low - high > 0 ? 0 : 0) : sp * 0.8) : low + sp * 0.8; arc(open.x, open.y, here.x, up && way > 0 ? Math.min(yy, tip - 0.5 * sp) : !up && way < 0 ? Math.max(yy, tip + 0.5 * sp) : yy, up, 1); slurs[si].delete(vi); } }
      else if (s.slurIn && !open && !s.tieIn) { if (!goes) arc(left + (headRoom(sheet, from) - 1) * sp, here.y, here.x, here.y, here.up, 0.8); else slurs[si].set(vi, { ...here, x: left + (headRoom(sheet, from) - 1) * sp }); }
      else if (goes && !open) slurs[si].set(vi, here);
      if (!goes && open && !s.slurIn) slurs[si].delete(vi);
      if (vi === 0) lowest.set(`${si}/${bar.t}/${s.at}`, Math.max(low, way < 0 ? tip : low) + 2.4 * sp);
    }
  }
  function slurInNext(si: number, bar: Bar, vi: number): boolean {
    const i = sheet.bars.indexOf(bar) + 1; if (i >= to) return false;
    const v = staves[si].bars[i].voices[vi] ?? staves[si].bars[i].voices[0]; return !!v[0]?.slurIn && !!v[0].heads.length;
  }
}
/** Where the music is on the page right now, in pixels. */
export function placeAt(sheet: Sheet, placed: Placed[], pos: number): { bar: Placed; x: number } | null {
  const t = pos * Q, p = placed.find((q) => { const b = sheet.bars[q.bar]; return t >= b.t - 1e-3 && t < b.t + b.len; }); if (!p) return null;
  const at = t - sheet.bars[p.bar].t; let a = p.cols[0], b: [number, number] = [sheet.bars[p.bar].len, p.x + p.w];
  for (const c of p.cols) { if (c[0] <= at) a = c; else { b = c; break; } }
  return { bar: p, x: a[1] + ((b[1] - a[1]) * (at - a[0])) / Math.max(1, b[0] - a[0]) };
}
export { signature };
