// Everything the film says. Change a line here and render again.
export const NAME = ['Semi', 'conductor'];
export const TAGLINE = new URLSearchParams(location.search).get('tag') || 'Wave your arms. Conduct an orchestra, right in your browser.';
export const CREDIT = 'A revival of Google Creative Lab’s 2018 experiment, by Vedansh';
export const LINK = 'semiconductor.vedansh.cv';                       // the web address, in the box under the tagline
import { T, OLD, LIFT, DOWN } from './cut.js';
// [from, to, text, options]
export const LINES = [
  [4.85, 7.68, 'You waved your arms, and an orchestra played.', { old: 1 }],
  [8.02, 9.1, 'Then the music stopped.', { old: 2 }],
  [LIFT + 0.45, T.g - 0.02, 'Raise your hands.', {}],
  [T.dum1 + 0.02, T.f - 0.1, 'Wake the orchestra.', { quick: 1 }],
  [T.dum2 + 0.1, T.run - 0.08, 'All you need is a webcam.', { quick: 1 }],
  [T.run + 0.15, T.runB - 0.02, 'Your hands set the tempo.', { quick: 1 }],
  [T.runB + 0.04, T.runB + 1.09, 'Cue the violins.', { quick: 1 }],
  [T.runB + 1.27, T.swell - 0.02, 'Follow the score.', { quick: 1, paper: 1 }],
  [T.swell + 0.04, T.hit3 - 0.02, 'Three great stages.', { quick: 1 }],
  [T.last + 0.06, T.c[4] + 0.2, 'From twelve players', { quick: 1 }],
  [T.cheer + 0.05, T.bow - 0.05, 'Raise your arms. They cheer louder.', { quick: 1 }],
  [T.bow + 0.1, T.bow + 1.8, 'And keep the film.', { quick: 1 }],
  [T.c[4] + 0.3, T.pen - 0.06, 'to a full symphony.', { quick: 1 }],
];
