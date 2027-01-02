/** A small heart of our own, built from square pixels, for the ways to support. */
export function heart(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
  s.setAttribute('viewBox', BOX); s.setAttribute('shape-rendering', 'crispEdges'); s.setAttribute('aria-hidden', 'true'); s.classList.add('heart'); p.setAttribute('d', HEART); s.append(p); return s;
}
/** Nine squares wide and eight high. */
export const BOX = '0 0 9 8';
export const HEART = 'M1 0h2v1h-2zM6 0h2v1h-2zM0 1h4v1h-4zM5 1h4v1h-4zM0 2h9v2h-9zM1 4h7v1h-7zM2 5h5v1h-5zM3 6h3v1h-3zM4 7h1v1h-1z';
