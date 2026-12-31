import type { Take } from './take';
import type { Entry } from './company';
import { deeds } from './baton';
import type { Score } from './types';

/**
 * After the bow: a few lines from the players about what this person really did, and one true line from
 * somebody who knew about music. The players' words are ours. The quotations are not, so each one has its
 * source here, and none may be added without one. Where the original isn't in English and no old translation
 * was at hand, the translation is ours, and it says so.
 */
export interface Quote { words: string; who: string; where: string; source: string; ours?: boolean }
const KERST_MOZART = 'https://www.gutenberg.org/ebooks/4042', KERST_BEETHOVEN = 'https://www.gutenberg.org/ebooks/3528';
export const QUOTES: Record<string, Quote> = {
  beethoven5: { words: 'I will boldly meet my fate, never shall it succeed in crushing me.', who: 'Ludwig van Beethoven', where: 'to his friend Franz Wegeler, 16 November 1801', source: 'https://www.gutenberg.org/ebooks/13065' },
  ode: { words: 'Do not stop him for little mistakes, but point them out at the end of the piece.', who: 'Ludwig van Beethoven', where: 'to Carl Czerny, who was teaching his nephew', source: KERST_BEETHOVEN },
  allegretto: { words: 'From the heart. May it go again to the heart.', who: 'Ludwig van Beethoven', where: 'written on his Missa solemnis', source: 'https://en.wikipedia.org/wiki/Missa_solemnis_(Beethoven)', ours: true },
  brandenburg: { words: 'The great and lofty art of this ancestral father of harmony.', who: 'Ludwig van Beethoven on Bach', where: 'to the publisher Hofmeister, January 1801', source: KERST_BEETHOVEN },
  nachtmusik: { words: 'The most necessary, most difficult and principal thing in music, that is time.', who: 'Wolfgang Amadeus Mozart', where: 'to his father, 23 October 1777', source: KERST_MOZART },
  figaro: { words: 'If there is no fire in the composition you will surely never get it in by hurrying it.', who: 'Wolfgang Amadeus Mozart', where: 'as Friedrich Rochlitz remembered it', source: KERST_MOZART },
  williamtell: { words: 'Not much science, a little heart, that’s all.', who: 'Gioachino Rossini', where: 'in a note to God at the end of his Petite messe solennelle, 1863', source: 'https://www.barenreiter.co.uk/prefaces/9790006552023.pdf', ours: true },
  carmen: { words: 'In some ten years, Carmen will be the most popular opera in the world.', who: 'Pyotr Tchaikovsky on Carmen', where: 'to Nadezhda von Meck, summer 1880', source: 'https://en.tchaikovsky-research.net/pages/Georges_Bizet', ours: true },
  swanlake: { words: 'A self-respecting artist must not fold his hands on the pretext that he is not in the mood.', who: 'Pyotr Tchaikovsky', where: 'to Nadezhda von Meck, 1878', source: 'https://www.gutenberg.org/ebooks/45259' },
  newworld: { words: 'Nothing must be too low or too insignificant for the musician.', who: 'Antonín Dvořák', where: 'in his essay Music in America, 1895', source: 'https://hogfiddle.blogspot.com/2009/10/anton-dvorak-music-in-america-1895.html' },
  hallelujah: { words: 'Handel is the greatest composer that ever lived.', who: 'Ludwig van Beethoven on Handel', where: 'as Johann Andreas Stumpff remembered it, 1823', source: KERST_BEETHOVEN },
  spring: { words: 'Spring has come, and the birds greet her with happy song.', who: 'From the sonnet printed with the concerto', where: '1725. Nobody knows for certain who wrote it', source: 'https://www.barenreiter.co.uk/prefaces/9790006204625_Innenansicht.pdf', ours: true },
  auldlangsyne: { words: 'There is an old song and tune which has often thrilled through my soul.', who: 'Robert Burns on this very song', where: 'to Frances Dunlop, 17 December 1788', source: 'https://electricscotland.com/history/articles/langsyne.htm' },
  happybirthday: { words: 'As God has given me a joyful heart, He will surely pardon me if I serve Him cheerfully.', who: 'Joseph Haydn', where: 'as Giuseppe Carpani remembered it', source: 'https://www.gutenberg.org/ebooks/49340' },
  mountainking: { words: 'I have made something for the hall of the Mountain King which I literally cannot bear to listen to.', who: 'Edvard Grieg', where: 'to his friend Frants Beyer', source: 'https://www.fib.no/en/articles/griegs-gynt', ours: true },
};
/** For music people bring themselves. */
const ANY: Quote = { words: 'Music, even in the most awful situations, must not offend the ear but always please.', who: 'Wolfgang Amadeus Mozart', where: 'to his father, 26 September 1781', source: KERST_MOZART };
export const quoteFor = (id: string): Quote => QUOTES[id] ?? ANY;

/** What the players write to you. Every sentence rests on something that happened. */
export function letter(take: Take, score: Score, entries: Entry[], looked: boolean, name = ''): { to: string; lines: string[]; from: string } {
  const m = take.moments, d = deeds(m, take.beats, score, { t0: m[0]?.t ?? 0, t1: m[m.length - 1]?.t ?? 0, first: false }, entries, looked), out: [number, string][] = [];
  const add = (k: number, s: string) => { if (k > 0) out.push([k, s]); };
  add((d.fast / Math.max(1, d.slow) - 1.12) * 1.4, `You took us from ${d.slow} to ${d.fast} beats a minute. We like a conductor who goes somewhere.`);
  add(d.loud - d.quiet - 0.35, 'You went from almost nothing to everything we have. That takes nerve.');
  add(d.loud > 0.8 && d.quiet > 0.45 ? 0.35 : 0, 'You kept us loud nearly all the way. The brass want you to know that they’re available any evening.');
  add(d.loud < 0.45 ? 0.35 : 0, 'You kept us so soft that we could hear each other think. That’s harder than it looks.');
  add(d.entries.length ? 0.3 + d.entries.length * 0.1 : 0, d.entries[0] === 'everyone' ? 'You looked up just before we all came in. You wouldn’t believe how much that helps.' : `You turned to the ${d.entries[0]} just before they came in. They noticed. They always notice.`);
  add(d.hold > 1 ? Math.min(0.6, 0.2 + d.hold / 10) : 0, `Once you kept us on a note for ${Math.round(d.hold) < 2 ? 'a good second' : `${Math.round(d.hold)} seconds`}. Nobody blinked.`);
  add((d.steady ?? 0) > 0.75 ? 0.4 : 0, 'Your beat was as steady as a good walk. We could have played it with our eyes shut.');
  add(d.steady !== null && d.steady < 0.35 ? 0.3 : 0, 'No two of your beats were alike, so we watched you closely. That’s no bad thing in a conductor.');
  add(d.left > 0.18 ? d.left : 0, 'You spent a lot of the evening with the violins. The cellos understand.');
  add(d.right > 0.18 ? d.right : 0, 'You spent a lot of the evening with the cellos. The violins are pretending not to mind.');
  add(d.pace > 1.22 ? 0.4 : 0, 'You took it faster than it’s written. We arrived together, a little out of breath.');
  add(d.pace < 0.8 ? 0.4 : 0, 'You took it slower than it’s written, and we heard things in it that we usually run past.');
  const lines = out.sort((a, b) => b[0] - a[0]).slice(0, 2).map((x) => x[1]);
  if (!lines.length) lines.push('You stood up in front of us and began. Most people never do.');
  const next = !d.tried.includes('called on the violins') && !d.tried.includes('called on the cellos') ? 'Next time, lean toward one side of us and see who looks up.' : !d.tried.includes('made them whisper') ? 'Next time, try hardly moving at all. We’ll come down with you.' : !d.tried.includes('left them hanging on a note') ? 'Next time, stop in the middle and make us wait. We rather enjoy it.' : !looked ? 'Next time, put both hands on your head. Trust us.' : 'Come back soon. We’re here all evening.';
  return { to: name ? `Dear ${name},` : 'Dear conductor,', lines: [...lines, next], from: 'Your orchestra' };
}
