# Decisions

Times are UTC, 30 December 2026 unless a date is given. **V** means Vedansh decided. **A** means that the assistant building it chose, and it stands
unless Vedansh says otherwise. The newest decision wins.

## The product

| Time | Decision | Why | Turned down |
| --- | --- | --- | --- |
| 11:46 | V: write it fresh, in a new private repository | The original had strings only, one 42 second piece, and read hand speed instead of beats | Patching Google's code |
| 11:46 | V: size the orchestra in both senses, number of players and musical key | "My answer is both" | One or the other |
| 11:46 | A: everything runs in the browser | Private, free to host, nothing to install | A server |
| 12:02 | V asked for eight visual techniques, A placed them. Seven are in, global illumination in a lighter form | Full bounced light is too heavy beside body tracking | See the table in [DESIGN.md](../../DESIGN.md) |
| 12:02 | TouchDesigner: only a question, nothing changed | It's a desktop tool, and people need a web page | |
| 12:31 | V: three places, "keep these three" | Wooden hall (invented), golden hall (after Vienna's Musikverein), stone theatre (after Epidaurus) | |
| 12:31 | V: ask the visitor's name, so they're the conductor | It carries through to the final bow. It stays on the device and can be skipped | |
| 12:39 | V: a guided practice that can be skipped, ending in "all set" | Seven moves, each passes by itself after a while so nobody gets stuck | |
| 12:42 | V: "add all five": the clip, players with personality, entry cues, more music, passing the baton | The last two wait until after launch, so that the first version isn't held up | |
| 12:44 | V: open your own MIDI files, and show the conductor's full score | "With actual music". Every instrument on real staves, following the beat. MusicXML opens too | A single melody line |
| 12:46 | V: first person and third person views, and the score as a third | | |
| 12:58 | V: it runs on the web, not as something to install | | |
| 13:14 | A: the shared clip shows a figure of light, never camera footage | "Your picture never leaves this device" has to stay true | Mixing in the webcam |
| 13:56 | A: 44 wrong notes mended by comparing players with each other | No printed score could be opened from the build machine | Leaving the scores as uploaded |

## The name and the look

| Time | Decision | Why | Turned down |
| --- | --- | --- | --- |
| 14:20 | V: it's called Semiconductor, everywhere | It had been asked for from the start. "Tutti" was only a working name | Tutti, Downbeat, Ictus, Podium |
| 14:27 | V: "Style 1", the concert programme | See [docs/brand](../brand/README.md) | Warm revival, Modern stage |
| 14:27 | A: tagline "Raise your hands. Wake the orchestra." | Replaced on 31 Dec by V's wish for a line like the original's: "Wave your arms. Conduct an orchestra, right in your browser." | "An orchestra that follows your hands." |
| 31 Dec | V: the name gets a motion like baton strokes that cut the letters at irregular moments | It should feel like conducting | One steady wave running through it |
| 14:27 | The byline is "A revival of Google's 2018 experiment, by Vedansh" | Credits the source without claiming a link with Google | |
| 14:20 | The original makers are credited by name, in Google's own words | Vedansh wants them clearly credited. See [CREDITS.md](../../CREDITS.md) | Listing anyone's email address |

## Hosting

| Time | Decision | Why | Turned down |
| --- | --- | --- | --- |
| 12:58 | V: Netlify instead of Vercel | The Vercel account may be full | Vercel |
| 14:08 | A suggests Cloudflare Pages, and V agreed to try it. The repository is ready for both | Netlify's free plan pauses sites when the month's credits run out, which a busy launch could do | |
| 16:50 | A suggests `semiconductor.vedansh.cv`, with `vedansh.cv/semiconductor` forwarding to it. **V hasn't chosen** | A busy day can't slow the CV site | Running the app inside the CV site |
| 12:56 | Search engines are kept out until V says otherwise | Launch is a decision of its own. Two places hold it: `public/_headers` and `index.html` | |

## The trailer

| Time | Decision | Why | Turned down |
| --- | --- | --- | --- |
| 14:28 | V: 25 to 30 seconds, in the spirit of the original film, connecting both stories | See [media/trailer](../../media/trailer/README.md) | |
| 14:29 | A: the 2018 part is drawn new | A tribute, and safe to post | Google's footage |
| 1 Jan | V: back to the longer first film, with the newer features placed inside it | It tells the whole story: the laptop in 2018, the music stopping, the closed page, the archived code, the thanks | The 29.8 second cut |
| 1 Jan | V: the phone film is rebuilt upright | There was no upright copy of the first film | Cropping the wide one |

## Testing with agents and people

| Time | Decision | Why | Turned down |
| --- | --- | --- | --- |
| 15:49 | V: let agents who know nothing about it conduct, and record what they went through | The closest thing to watching a stranger walk up to it | |
| 15:51 | A: their words are used to improve the app, never as reviews | An AI can describe a reaction. That doesn't show it felt one | Quoting them at launch |
| 15:56 | V: "yes, do both": two agent experiments, and a question to visitors before anything is counted | Practice against none, and Beethoven's Fifth against a free choice, are the two that agents can help with | Counting visitors without asking |
| 31 Dec | A: what confused the first visitors was fixed at once. Changes to the design were left as suggestions | Eight were plain confusion. Five are matters of taste | |
| 31 Dec | V: today's effort goes to what matters most | The film with friends stays a script for now, and the current trailer is enough | |
| 16:02 | V: follow-up rounds are free to run, if each is announced first | At most three, sooner if a round shows nothing new | |

## 31 December: what the first use on a laptop changed

| Decision | Why | Turned down |
| --- | --- | --- |
| V: a title screen with one way in, the choices behind it | The first page was cluttered | Everything on one page |
| V: a curtain, the hall and its players, then into your own eyes | An evening should begin | |
| V: your own camera picture with your arms drawn on it is always there, with the move to make beside it | People have to see that they're followed | |
| V: playful lists for friends, no scores | It's for fun | Points and ranks |
| V: one letter at the end in an old royal style, "from the Semiconductor by Vedansh" | As dukes and kings once wrote to musicians | A plain note |
| A: nothing in the letter is made up. Its praise rests on what was measured, and its quotation has a source | It goes out with a name under it | |
| V: the score on a second screen | So the view isn't a choice between players and notes | |
| V: links to open music libraries | A. chose OpenScore (CC0) and Mutopia (terms on each page), since both state their licence | Libraries that don't say |
| A: Google DeepMind isn't named | The original's page credits Google Creative Lab, Sydney, and nothing found ties DeepMind to it | |
| V: semiconductor.vedansh.cv | | |
| V: no MIT licence. Free for play and creativity, not for making money | | |

## 1 January 2027: the film of a performance

| Decision | Why | Turned down |
| --- | --- | --- |
| V: a film with your own camera picture and the orchestra, in different lengths and styles | You want to see yourself conduct. This replaces "never camera footage" of 30 December | |
| A, agreed by V: it asks each time, off until you press it, and stays on the device | The camera promise has to stay true for everybody who doesn't ask for a film | Remembering the answer |
| A: no camera picture in films of an evening with friends | One person can't say yes for the others | |
| V: yes to three styles: Concert, Cinematic, Quick cuts | Each from the stage's own close-ups, with cuts on the conductor's beats | |
| A: a film is made by playing the performance again, so it takes as long as it lasts | The same picture and sound as on the stage, and every shape and length from one performance | |

## 1 January 2027: stopping early, and looking left and right

| Decision | Why | Turned down |
| --- | --- | --- |
| V: a question before stopping, and the film even when the piece isn't finished | Nobody should have to play to the end to keep their evening | |
| A: an evening with friends can only be continued or left | The ending is made for everybody's part | |
| A: a performance that was stopped isn't counted as one | The count should mean what it says | |
| V: the view turns with the head | So that you can face the players you're asking | |
| A: tilting works as well as turning, and a small movement goes a long way | Turn far, and you no longer see the screen | The same angle as the head |
| A: looking alone brings nobody in | A glance isn't a request | |

## 2 January 2027: visitors on a phone

| Decision | Why | Turned down |
| --- | --- | --- |
| V: a line on the title and one after the bow, only for somebody conducting with a finger | They could leave without knowing about the arms | A pop-up, or a "best on a desktop" banner: nobody should feel they came to the wrong place |

## 2 January 2027: open to search engines

Vedansh's word, once the site had its own address and they had conducted it themselves. Every page may be found but the score, which means
nothing without a performance beside it. The site answers at two addresses, so each page names semiconductor.vedansh.cv as the one that counts.

## 1 January 2027: the licence

| Decision | Why | Turned down |
| --- | --- | --- |
| V: yes to a licence that lets people use and learn from it, but not make money from it | Free for play and creativity | MIT |
| A: PolyForm Noncommercial 1.0.0 for the code, CC BY-NC 4.0 for the artwork and text | Creative Commons itself advises against its licences for code | CC BY-NC-SA, which would also make others share their changes the same way |

## This repository

| Time | Decision | Why | Turned down |
| --- | --- | --- | --- |
| 11:46 | V: commits carry only the owner's name | A wish for this project | |
| 16:54 | V: the repository holds the whole context, the tasks and the trailers | So that anyone, or any agent, can pick it up | |
| 16:55 | A: a summary with short quotes, not the raw chat | The chat is long and personal, and the repository may become public one day | |
| 16:56 | V: an `llms.txt` as the start here file | | |

## Still open

- When to make the repository public. The licence is in.
- Whether to make a Google AI Studio edition. It could please Google's team, but it would be a second version to
  keep up. Nothing is planned.
