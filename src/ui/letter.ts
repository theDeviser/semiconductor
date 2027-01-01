import '@fontsource/im-fell-english/400.css';
import '@fontsource/im-fell-english/400-italic.css';
import '@fontsource/im-fell-dw-pica/400.css';
import { NAME } from '../brand';
import type { Letter } from '../note';

const BODY = "'IM Fell English', 'Noto Serif Devanagari', 'Kohinoor Devanagari', 'Noto Serif', serif", HEAD = "'IM Fell DW Pica', 'Noto Serif Devanagari', 'Kohinoor Devanagari', 'Noto Serif', serif", INK = '#38220f', RED = '#7d1620';
const rnd = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** Everything the letter says, for people who hear it instead of seeing it. */
export const spoken = (l: Letter): string => [l.from, l.to, ...l.body, `“${l.quote.words}” ${l.quote.who}, ${l.quote.where}.`, 'Given under our seal, Semiconductor, by Vedansh.', l.after].join('\n');

/** Writes the letter on old paper, folded in three and sealed with wax. One picture serves both to read and to keep. */
export async function write(l: Letter, narrow: boolean, address: string): Promise<HTMLCanvasElement> {
  await Promise.all([`400 40px 'IM Fell English'`, `italic 400 40px 'IM Fell English'`, `400 40px 'IM Fell DW Pica'`, `italic 400 40px 'Instrument Serif'`].map((f) => document.fonts.load(f)));
  const W = narrow ? 820 : 1240, M = narrow ? 74 : 138, S = narrow ? 36 : 35, LH = S * 1.42, c = document.createElement('canvas'), g = c.getContext('2d')!;
  const wrap = (text: string, font: string, width: number, first = 0, lines = 0): string[] => {
    g.font = font; const out: string[] = []; let row = '';
    for (const w of text.split(' ')) { const t = row ? `${row} ${w}` : w; if (row && g.measureText(t).width > width - (out.length < lines ? first : 0)) { out.push(row); row = w; } else row = t; }
    if (row) out.push(row); return out;
  };
  // lay it out first, to know how long the paper has to be
  type Row = { text: string; font: string; x: number; y: number; color: string; align: CanvasTextAlign; stretch?: number };
  const rows: Row[] = [], inner = W - M * 2; let y = M + 20;
  const put = (text: string, font: string, color: string, align: CanvasTextAlign = 'left', x = align === 'center' ? W / 2 : align === 'right' ? W - M : M, stretch?: number) => rows.push({ text, font, x, y, color, align, stretch });
  y += narrow ? 150 : 190; const crest = narrow ? 128 : 160;
  for (const t of wrap(l.from, `italic 400 ${S * 0.86}px ${BODY}`, inner)) { put(t, `italic 400 ${S * 0.86}px ${BODY}`, INK, 'center'); y += LH * 0.9; }
  y += LH * 0.9; for (const t of wrap(l.to, `400 ${S * 1.5}px ${HEAD}`, inner)) { put(t, `400 ${S * 1.5}px ${HEAD}`, INK); y += LH * 1.35; }
  y += LH * 0.3; let drop = { ch: '', y: 0, w: 0 };
  l.body.forEach((p, i) => {
    const font = `400 ${S}px ${BODY}`; let text = p, pad = 0, deep = 0;
    if (!i) { g.font = `400 ${S * 5}px ${HEAD}`; drop = { ch: p[0], y: y + LH * 2, w: g.measureText(p[0]).width + S * 0.34 }; text = p.slice(1); pad = drop.w; deep = 3; }
    const ls = wrap(text, font, inner, pad, deep);
    ls.forEach((t, k) => { const off = k < deep ? pad : 0; put(t, font, INK, 'left', M + off, k < ls.length - 1 ? inner - off : undefined); y += LH; });
    if (!i && ls.length < 3) y += LH * (3 - ls.length);
    y += LH * 0.42;
  });
  y += LH * 0.35; const rule = y - LH * 0.55; y += LH * 0.45;
  for (const t of wrap(`“${l.quote.words}”`, `italic 400 ${S * 1.16}px ${BODY}`, inner * 0.9)) { put(t, `italic 400 ${S * 1.16}px ${BODY}`, RED, 'center'); y += LH * 1.12; }
  for (const t of wrap(`${l.quote.who}, ${l.quote.where}`, `400 ${S * 0.76}px ${BODY}`, inner * 0.94)) { put(t, `400 ${S * 0.76}px ${BODY}`, INK, 'center'); y += LH * 0.84; }
  y += LH * 1.1; const seal = y + (narrow ? 62 : 74);
  put('Given under our seal,', `italic 400 ${S}px ${BODY}`, INK, 'right'); y += LH * 1.25;
  put(NAME, `400 ${S * 1.62}px ${HEAD}`, INK, 'right'); y += LH * 0.98; put('by Vedansh', `italic 400 ${S}px ${BODY}`, INK, 'right');
  y += LH * 2.5; for (const t of wrap(l.after, `italic 400 ${S * 0.84}px ${BODY}`, inner)) { put(t, `italic 400 ${S * 0.84}px ${BODY}`, INK, 'center'); y += LH * 0.9; }
  if (address) { y += LH * 0.1; put(address, `400 ${S * 0.66}px ${BODY}`, 'rgba(56,34,15,.72)', 'center'); y += LH * 0.5; }
  const H = Math.round(y + M * 0.62); c.width = W; c.height = H;
  paper(g, W, H);

  // a crest: a baton through a laurel
  g.save(); g.translate(W / 2, M + crest * 0.42); g.strokeStyle = g.fillStyle = RED; g.lineWidth = 3; g.globalAlpha = 0.88;
  for (const s of [-1, 1]) { g.beginPath(); g.arc(0, 0, crest * 0.44, Math.PI / 2 + s * 0.28, Math.PI / 2 + s * 2.3, s < 0); g.stroke(); for (let k = 0; k < 9; k++) { const a = Math.PI / 2 + s * (0.42 + k * 0.215), R = crest * 0.44; for (const o of [-1, 1]) { g.save(); g.translate(Math.cos(a) * R, Math.sin(a) * R); g.rotate(a + s * (Math.PI / 2) + o * 0.62 * s); g.beginPath(); g.ellipse(crest * 0.085, 0, crest * 0.095, crest * 0.032, 0, 0, 7); g.fill(); g.restore(); } } }
  g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `italic 400 ${crest * 0.62}px 'Instrument Serif'`; g.fillText('S', -crest * 0.02, crest * 0.2); g.restore();

  // the ink, never quite even
  const r = rnd(7); g.textBaseline = 'alphabetic';
  for (const t of rows) {
    g.font = t.font; g.fillStyle = t.color; g.textAlign = t.align; g.globalAlpha = 0.9 + r() * 0.1;
    const words = t.text.split(' ');
    if (t.stretch && words.length > 3 && g.measureText(t.text).width > t.stretch * 0.72) { const room = (t.stretch - words.reduce((n, w) => n + g.measureText(w).width, 0)) / (words.length - 1); let x = t.x; for (const w of words) { g.fillText(w, x, t.y + (r() - 0.5) * 0.8); x += g.measureText(w).width + room; } }
    else g.fillText(t.text, t.x, t.y);
  }
  g.globalAlpha = 1; g.textAlign = 'left'; g.fillStyle = RED; g.font = `400 ${S * 5}px ${HEAD}`; g.fillText(drop.ch, M, drop.y);
  g.strokeStyle = 'rgba(125,22,32,.6)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(W / 2 - 130, rule); g.bezierCurveTo(W / 2 - 60, rule - 20, W / 2 - 34, rule + 20, W / 2, rule); g.bezierCurveTo(W / 2 + 34, rule - 20, W / 2 + 60, rule + 20, W / 2 + 130, rule); g.stroke();
  wax(g, M + (narrow ? 96 : 130), seal, narrow ? 74 : 92);
  return c;
}

function paper(g: CanvasRenderingContext2D, W: number, H: number): void {
  const r = rnd(41), b = g.createLinearGradient(0, 0, W * 0.3, H); b.addColorStop(0, '#f2e2bd'); b.addColorStop(0.5, '#ecd8ab'); b.addColorStop(1, '#e2c892'); g.fillStyle = b; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * H, R = 60 + r() * 260, s = g.createRadialGradient(x, y, 0, x, y, R), dark = r() < 0.6; s.addColorStop(0, dark ? 'rgba(150,100,40,.055)' : 'rgba(255,246,220,.10)'); s.addColorStop(1, dark ? 'rgba(150,100,40,0)' : 'rgba(255,246,220,0)'); g.fillStyle = s; g.fillRect(x - R, y - R, R * 2, R * 2); }
  for (let i = 0; i < 5200; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,55,20,.07)' : 'rgba(255,250,232,.10)'; const l = 1 + r() * 7; g.fillRect(r() * W, r() * H, l, 1); }
  for (const k of [1, 2]) { const y = (H * k) / 3, f = g.createLinearGradient(0, y - 26, 0, y + 26); f.addColorStop(0, 'rgba(90,50,10,0)'); f.addColorStop(0.46, 'rgba(90,50,10,.13)'); f.addColorStop(0.5, 'rgba(70,40,10,.24)'); f.addColorStop(0.54, 'rgba(255,248,225,.34)'); f.addColorStop(1, 'rgba(255,248,225,0)'); g.fillStyle = f; g.fillRect(0, y - 26, W, 52); }
  for (const [x0, y0, x1, y1] of [[0, 0, W * 0.09, 0], [W, 0, W * 0.91, 0], [0, 0, 0, 90], [0, H, 0, H - 90]]) { const e = g.createLinearGradient(x0, y0, x1, y1); e.addColorStop(0, 'rgba(112,64,18,.42)'); e.addColorStop(0.3, 'rgba(120,70,20,.14)'); e.addColorStop(1, 'rgba(120,70,20,0)'); g.fillStyle = e; g.fillRect(0, 0, W, H); }
}

function wax(g: CanvasRenderingContext2D, x: number, y: number, R: number): void {
  const r = rnd(19), edge: number[] = Array.from({ length: 26 }, () => 1 + (r() - 0.35) * 0.17);
  const shape = (k: number) => { g.beginPath(); const P = (i: number) => { const a = (i / 26) * Math.PI * 2, d = R * edge[((i % 26) + 26) % 26] * k; return [x + Math.cos(a) * d, y + Math.sin(a) * d] as const; }; for (let i = 0; i < 26; i++) { const [ax, ay] = P(i), [bx, by] = P(i + 1), mx = (ax + bx) / 2, my = (ay + by) / 2; if (!i) g.moveTo(mx, my); else g.quadraticCurveTo(ax, ay, mx, my); } const [cx, cy] = P(26), [dx, dy] = P(27); g.quadraticCurveTo(cx, cy, (cx + dx) / 2, (cy + dy) / 2); g.closePath(); };
  g.save(); g.shadowColor = 'rgba(50,20,5,.55)'; g.shadowBlur = 18; g.shadowOffsetY = 8; shape(1); const b = g.createRadialGradient(x - R * 0.4, y - R * 0.5, R * 0.1, x, y, R * 1.15); b.addColorStop(0, '#d23a40'); b.addColorStop(0.5, '#a3181f'); b.addColorStop(1, '#690b12'); g.fillStyle = b; g.fill(); g.restore();
  for (const [w, c, o] of [[R * 0.07, 'rgba(255,170,160,.4)', -2], [R * 0.07, 'rgba(60,0,4,.55)', 2]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x + o, y + o, R * 0.72, 0, 7); g.stroke(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 400 ${R * 1.2}px 'Instrument Serif'`; g.fillStyle = 'rgba(255,175,165,.5)'; g.fillText('S', x - 4.5, y + R * 0.045 - 2.5); g.fillStyle = 'rgba(56,0,4,.72)'; g.fillText('S', x - 0.5, y + R * 0.045 + 2.5); g.fillStyle = '#9c1a21'; g.fillText('S', x - 2.5, y + R * 0.045);
  g.textBaseline = 'alphabetic';
}
