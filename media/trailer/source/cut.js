// The whole film on one clock. Seconds. Everything else (sound, picture, words) reads from here.
export const FPS = 30, END = 29.8;
export const Q = 3.6;                       // quarter notes a second, Beethoven's own 108 to the bar
export const OLD = { from: 0.9, q: 2.4, stop: 4.18, dead: 5.35 };   // 2018: music starts, begins to die, is dead
export const LIFT = 6.55;                   // one hand rises out of the dark
export const DOWN = 8.0;                    // the first of the four notes
const h = 0.5 / Q;                          // an eighth note
// [film time, place in our cut of the score]. Between two rows the music runs evenly. 'hold' waits there.
export const FERMATA2 = 9.75, RUN = 11.55;
export const T = (() => {
  const t = {}; const three = 3 * h;
  t.g = DOWN; t.dum1 = DOWN + three;                     // GGG Eb
  t.f = FERMATA2; t.dum2 = FERMATA2 + three;             // FFF D
  t.run = RUN;                                           // the quiet answer
  t.runB = RUN + 8 / Q;                                  // it climbs
  t.swell = t.runB + 8 / Q;                              // everybody
  t.hit1 = t.swell + 1.5 / Q; t.hit2 = t.hit1 + 2 / Q; t.hit3 = t.hit2 + 2 / Q;   // and hold your breath
  t.last = t.hit3 + 1.62;                                // GGG again
  t.c = Array.from({ length: 9 }, (_, i) => t.last + (1.5 + i) / Q);              // chords, one a quarter
  t.pen = t.c[8] + 0.70; t.fin = t.pen + 0.82;  // the last two
  t.bow = t.fin + 0.85;
  return t;
})();
// pieces of the score that we play: [from, to) in quarters of the app's own cut
export const SLICES = [[0.5, 18.5], [26.5, 42], [750.5, 766]];
