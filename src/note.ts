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

export interface Evening { name: string; dear: string; piece: string; by: string; hall: string; players: number; when: Date; looked: boolean; /** How much of the piece was played, if they stopped before the end. */ part?: number }
export interface Letter { from: string; to: string; body: string[]; after: string; quote: Quote }
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const inWords = (n: number): string => (n < 20 ? COUNT[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? `-${COUNT[n % 10]}` : '') : String(n));

/** A letter as a court would once have sent to a musician. Every praise in it rests on something that happened, and nothing in it is a composer's but the quotation. */
export function letter(take: Take, score: Score, entries: Entry[], e: Evening): Letter {
  const m = take.moments, d = deeds(m, take.beats, score, { t0: m[0]?.t ?? 0, t1: m[m.length - 1]?.t ?? 0, first: false }, entries, e.looked), out: [number, string][] = [];
  const add = (k: number, s: string) => { if (k > 0) out.push([k, s]); };
  add((d.fast / Math.max(1, d.slow) - 1.12) * 1.4, `you led us from ${d.slow} beats a minute to ${d.fast}, and we followed gladly`);
  add(d.loud - d.quiet - 0.35, 'you took us from a whisper to a thunder that was felt in the last row');
  add(d.loud > 0.8 && d.quiet > 0.45 ? 0.35 : 0, 'you let us play with a full heart nearly all the way, for which the brass are for ever in your debt');
  add(d.loud < 0.45 ? 0.35 : 0, 'you held us to a hush so fine that we could hear the candles');
  add(d.entries.length ? 0.3 + d.entries.length * 0.1 : 0, d.entries[0] === 'everyone' ? 'you looked up just before we all came in, a kindness that few think of' : `you turned to the ${d.entries[0]} just before their entry, a courtesy they will speak of for years`);
  add(d.hold > 1 ? Math.min(0.6, 0.2 + d.hold / 10) : 0, `you kept us upon one note for ${Math.round(d.hold) < 2 ? 'a long second' : `${inWords(Math.round(d.hold))} seconds`}, and nobody dared to breathe`);
  add((d.steady ?? 0) > 0.75 ? 0.4 : 0, 'your beat was as steady as a good horse on a good road');
  add(d.steady !== null && d.steady < 0.35 ? 0.3 : 0, 'no two of your beats were alike, so that we never once took our eyes from you');
  add(d.left > 0.18 ? d.left : 0, 'you gave the violins your particular favour, and they have not stopped mentioning it');
  add(d.right > 0.18 ? d.right : 0, 'you gave the cellos your particular favour, and the violins are bearing it nobly');
  add(d.pace > 1.22 ? 0.4 : 0, 'you took it faster than it is written, and we arrived together, if a little out of breath');
  add(d.pace < 0.8 ? 0.4 : 0, 'you took it slower than it is written, and showed us things in it that we usually hurry past');
  add(e.part ? 0.45 : 0, 'you laid down the baton when you wished to, which is a conductor’s right, and left us wanting more');
  const best = out.sort((a, b) => b[0] - a[0]).slice(0, 2).map((x) => x[1]); if (!best.length) best.push('you stood up before us and began, which most people never do');
  const next = !d.tried.includes('called on the violins') && !d.tried.includes('called on the cellos') ? 'When you return, lean toward one side of us, and see who looks up.' : !d.tried.includes('made them whisper') ? 'When you return, try hardly moving at all. We shall come down with you.' : !d.tried.includes('left them hanging on a note') ? 'When you return, stop in the middle and make us wait. We rather enjoy it.' : !e.looked ? 'When you return, look about you: the view can be changed.' : 'Come back soon. We are here all evening.';
  const day = e.when.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return {
    from: `From the ${e.hall}, on the evening of ${day}`,
    to: e.name ? `To ${e.name}, Conductor` : 'To our Conductor',
    body: [
      `Be it known to all who love music that on this evening you took the podium before ${e.players === 1 ? 'a single player' : `${inWords(e.players)} players`}, and conducted ${e.part ? (e.part < 0.2 ? 'the opening of ' : e.part < 0.65 ? 'the first part of ' : 'most of ') : ''}${e.piece}${e.by ? ` by ${e.by}` : ''}${e.dear ? `, in honour of ${e.dear}` : ''}.`,
      `We set down here, so that it may not be forgotten, that ${best.join('; and that ')}. It was well done, and the players thank you for it.`,
      'This house was built for one purpose: that anyone who wishes may stand before an orchestra, and that creativity may spread a little further than it did yesterday. Thank you for trying it. If the evening gave you joy, you can help the next one come about.',
    ],
    after: next, quote: quoteFor(e.piece === score.title ? score.id : ''),
  };
}
