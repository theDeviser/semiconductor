// The whole film on one clock. Seconds. Everything else (sound, picture, words) reads from here.
export const FPS = 30, END = 1400 / 30;
export const Q = 3.6;                       // quarter notes a second, Beethoven's own 108 to the bar
export const OLD = { from: 4.71, q: 2.4, stop: 7.85, dead: 9.0 };   // 2018: music starts, begins to die, is dead
export const LIFT = 13.41667;                   // one hand rises out of the dark
export const DOWN = 14.86667;                    // the first of the four notes
const h = 0.5 / Q;                          // an eighth note
// [film time, place in our cut of the score]. Between two rows the music runs evenly. 'hold' waits there.
export const FERMATA2 = 16.61667, RUN = 18.41667;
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
  t.cheer = t.fin + 0.95;                                // arms up: the hall gets louder
  t.bow = t.cheer + 1.7;                                 // the film to keep
  t.title = t.bow + 1.95; t.over = 39.6;
  return t;
})();
// Your own shot. at, to: when it shows in the film. clip: where that begins in your video, in seconds. Set these to the takes you like.
export const YOU = [
  { at: T.f + .3, to: T.run, clip: 1.0 },          // the webcam window: hands up, one big stroke
  { at: T.run, to: T.runB, clip: 3.6 },            // beside the orchestra: small and steady
  { at: T.bow, to: T.bow + 2.2, clip: 7.4 }, // the film to keep: two big strokes, arms wide
];
