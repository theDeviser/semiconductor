# Credits

The program, the halls, the instruments' shapes and all other pictures are our own work.
[LICENSE.md](LICENSE.md) says how you may use it. What's listed below keeps its own licence.

## Sounds

- **VSCO 2 Community Edition** by Versilian Studios (Sam Gossner), with contributions from Simon
  Dalzell and Ivy Audio. CC0 1.0. All orchestral instruments. https://github.com/sgossner/VSCO-2-CE
- **Versilian Community Sample Library** (French harpsichord). CC0 1.0. https://github.com/sgossner/VCSL

We trimmed, tuned, looped and compressed the recordings. Echoes and applause are made by the program.

## Scores

The music itself is in the public domain. These are the editions our cuts and arrangements came from.

| Piece | Edition | Licence |
| --- | --- | --- |
| Beethoven: Symphony No. 5, Ode to Joy, Symphony No. 7. Bach: Brandenburg Concerto No. 3 | OpenScore Orchestra, Mark Gotham and contributors, https://github.com/MarkGotham/Hauptstimme | CC0 1.0 |
| Mozart: Eine kleine Nachtmusik. Handel: Hallelujah | Mutopia Project, https://github.com/MutopiaProject/MutopiaProject | CC0 1.0 |
| Vivaldi: Spring | Mutopia Project, Mutopia-2010/02/08-301, typeset by "Anonymous", https://www.mutopiaproject.org | **CC BY-SA 4.0**. Our cut, `public/scores/spring.json`, is cut and arranged by us and shared under the same licence, https://creativecommons.org/licenses/by-sa/4.0/ |
| Mozart: Figaro overture (MuseScore 6288887). Rossini: William Tell (2522981). Tchaikovsky: Swan Lake (5969235, rescored here from a wind band version). Bizet: Carmen (1251626). Dvořák: New World Symphony (1509896). Grieg: Mountain King (5606916, orchestrated here from a reduction). Forty-odd wrong notes in Carmen, William Tell and New World are corrected here; the list is `FIXES` in `tools/build_scores.py` | PDMX, a dataset of public domain scores | CC0 1.0 or Public Domain Mark |

The practice music was written for this project.

## Software and fonts

- three.js, MIT
- MediaPipe Tasks and the Pose Landmarker model, Google, Apache 2.0
- Instrument Serif and Instrument Sans, SIL Open Font License 1.1
- Google Sans, for the web address in the trailers (`media/trailer/source/fonts`), SIL Open Font License 1.1
- IM Fell English and IM Fell DW Pica, in the letter: Igino Marini's revival of types from the 1600s, SIL Open Font License 1.1
- The signs in the score view (`public/notes`) are cut from Bravura by Steinberg Media Technologies, SIL Open
  Font License 1.1. As that licence asks, our cut goes by another name, and `public/notes/OFL.txt` holds the licence

## Inspiration

[*Semi-Conductor*](https://experiments.withgoogle.com/semi-conductor) (2018) was built by **Rupert Parry**, **Melissa
Lu**, **Haylie Craig** and **Samantha Cordingley** from Google Creative Lab, Sydney. That's Google's own credit line, and
[their code](https://github.com/googlecreativelab/semi-conductor) is still public. They had the idea of
conducting an orchestra through a webcam. None of its code, artwork or
branding is used here, and Google has no part in this project. The golden hall is inspired by the
Musikverein in Vienna and the stone theatre by Epidaurus. Neither place is connected with this project.

The same list, shorter, is in `src/ui/credits.ts` for the page itself. Keep the two in step.
