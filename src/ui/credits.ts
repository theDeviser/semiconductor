/** Who and what this stands on. Kept in step with CREDITS.md. */
type Line = string | [string, string];
export const CREDITS: { head: string; lines: Line[][] }[] = [
  { head: 'The idea', lines: [
    ['Semiconductor is a revival of ', ['Semi-Conductor', 'https://experiments.withgoogle.com/semi-conductor'], ', built in 2018 by Rupert Parry, Melissa Lu, Haylie Craig and Samantha Cordingley from Google Creative Lab, Sydney. It let anyone conduct an orchestra through a webcam. ', ['Their code', 'https://github.com/googlecreativelab/semi-conductor'], ' is still there to read.'],
    ['Everything here was made from nothing. Google didn’t make it, doesn’t endorse it and has no part in it.'],
  ] },
  { head: 'The players', lines: [
    ['Every note is a real recording from ', ['VSCO 2 Community Edition', 'https://github.com/sgossner/VSCO-2-CE'], ' by Versilian Studios, with Simon Dalzell and Ivy Audio. The harpsichord is from the ', ['Versilian Community Sample Library', 'https://github.com/sgossner/VCSL'], '. Both were given to everyone under CC0.'],
  ] },
  { head: 'The music', lines: [
    ['Beethoven and Bach: ', ['OpenScore Orchestra', 'https://github.com/MarkGotham/Hauptstimme'], ', Mark Gotham and contributors. CC0.'],
    ['Eine kleine Nachtmusik and Hallelujah: ', ['Mutopia Project', 'https://www.mutopiaproject.org'], '. CC0.'],
    ['Spring: typeset for the ', ['Mutopia Project', 'https://www.mutopiaproject.org'], ' (2010/02/08-301), cut and arranged here, and shared like the original under ', ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'], '.'],
    ['Figaro, William Tell, Swan Lake, Carmen, New World and the Mountain King: PDMX, a collection of public domain scores. Swan Lake and the Mountain King were orchestrated here.'],
    ['Auld Lang Syne, a Scottish tune first printed with these words in 1799, and Happy Birthday, from a song of 1893 by Mildred and Patty Hill. Both belong to everyone now, and both were arranged here.'],
  ] },
  { head: 'The places', lines: [['The golden hall is inspired by the Musikverein in Vienna, and the stone theatre by Epidaurus. Neither has anything to do with this project.']] },
  { head: 'The tools', lines: [
    [['three.js', 'https://threejs.org'], ' draws the light. ', ['MediaPipe', 'https://ai.google.dev/edge/mediapipe'], ' finds your hands. The type is Instrument Serif and Instrument Sans, and the notes are cut from Bravura by Steinberg, all under the SIL Open Font License.'],
  ] },
  { head: 'You', lines: [['Your camera picture never leaves this device. Neither do your name, your music files or your clips. ', ['What’s remembered and what’s counted', './privacy.html'], ', in plain words.']] },
];
