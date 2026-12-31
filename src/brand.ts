/** The name and its lines, in one place. The page's head, the clip and the banner read them from here too. */
export const SEMI = 'Semi', CONDUCTOR = 'conductor';
export const NAME = SEMI + CONDUCTOR;
export const TAGLINE = 'Wave your arms. Conduct an orchestra, right in your browser.';
export const REVIVAL = 'A revival of Google’s 2018 experiment, by Vedansh';

const face = "'Instrument Serif', 'Times New Roman', serif";
/** Draws the name on a canvas: "Semi" slanted and brass, "conductor" upright and cream. `x` is its left edge, or its middle. */
export function wordmark(g: CanvasRenderingContext2D, x: number, y: number, size: number, centre = false, brass = '#ffc26e', cream = '#f8ecd9'): number {
  const slant = `italic 400 ${size}px ${face}`, upright = `400 ${size}px ${face}`, tight = -size * 0.02;
  const width = (t: string, f: string) => { g.font = f; return g.measureText(t).width + t.length * tight; };
  const a = width(SEMI, slant), b = width(CONDUCTOR, upright), all = a + b;
  let at = centre ? x - all / 2 : x;
  g.textAlign = 'left';
  for (const [t, f, c] of [[SEMI, slant, brass], [CONDUCTOR, upright, cream]] as const) {
    g.font = f; g.fillStyle = c;
    for (let i = 0; i < t.length; i++) g.fillText(t[i], at + g.measureText(t.slice(0, i)).width + i * tight, y);
    at += g.measureText(t).width + t.length * tight;
  }
  return all;
}
