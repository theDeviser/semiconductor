// Everything the film says. Change a line here and render again.
export const NAME = ['Semi', 'conductor'];
export const TAGLINE = 'Raise your hands. Wake the orchestra.';
export const CREDIT = 'A revival of Google’s 2018 experiment, by Vedansh';
export const LINK = '';                       // the web address, once there is one. Shown under the credit line.
import { T, OLD, LIFT, DOWN } from './cut.js';
// [from, to, text, options]
export const LINES = [
  [0.05, 1.6, '2018.', { big: 1, old: 1 }],
  [1.95, 4.35, 'Google let anyone conduct an orchestra.', { old: 1 }],
  [4.75, LIFT + 0.05, 'Then the music stopped.', { old: 2 }],
  [LIFT + 0.45, T.g - 0.02, 'Raise your hands.', {}],
  [T.dum1 + 0.02, T.f - 0.1, 'Wake the orchestra.', { quick: 1 }],
  [T.dum2 + 0.1, T.run - 0.08, 'All you need is a webcam.', { quick: 1 }],
  [T.run + 0.15, T.runB - 0.02, 'Your hands set the tempo.', { quick: 1 }],
  [T.runB + 0.04, T.runB + 1.09, 'Cue the violins.', { quick: 1 }],
  [T.runB + 1.27, T.swell - 0.02, 'Follow the score.', { quick: 1, paper: 1 }],
  [T.swell + 0.04, T.hit3 - 0.02, 'Three great stages.', { quick: 1 }],
  [T.last + 0.06, T.c[4] + 0.2, 'From twelve players', { quick: 1 }],
  [T.c[4] + 0.3, T.pen - 0.06, 'to a full symphony.', { quick: 1 }],
];
