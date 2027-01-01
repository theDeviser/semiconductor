/** A small heart of our own, for the ways to support. */
export function heart(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.classList.add('heart'); p.setAttribute('d', HEART); s.append(p); return s;
}
export const HEART = 'M12 21C5.5 16 2.5 12.6 2.5 8.7 2.5 5.6 4.8 3.4 7.6 3.4c1.9 0 3.5 1 4.4 2.7.9-1.7 2.5-2.7 4.4-2.7 2.8 0 5.1 2.2 5.1 5.3 0 3.9-3 7.3-9.5 12.3Z';
