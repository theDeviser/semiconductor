![Semiconductor: an orchestra of light on a concert stage, following a glowing conductor](docs/banner.jpg)

<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark) and (prefers-reduced-motion: reduce)" srcset="public/logo/still.svg">
    <source media="(prefers-color-scheme: dark)" srcset="public/logo/baton.svg">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/brand/still-light.svg">
    <img src="docs/brand/baton-light.svg" width="520" alt="Semiconductor">
  </picture>
</h1>

**Wave your arms. Conduct an orchestra, right in your browser.** A revival of Google's 2018 experiment, by Vedansh.

Semiconductor runs in the browser. Your webcam sees your arms, and up to 74 musicians made of light
play real recorded instruments at your speed, as loudly or as softly as you ask. At the end they
stand, the audience throws roses, and you take a bow.

![The orchestra playing under the conductor's hands](docs/moving.webp)

## Conduct

Stand where the camera sees your head and both hands. A short practice shows you everything, and you
can skip it.

| Your hands | The orchestra |
| --- | --- |
| Up, then down | Plays at your speed. The low point is the beat |
| Bigger or smaller, higher or lower | Louder or softer |
| Reach or lean to one side | That section steps forward. When it glows, it's about to come in |
| Keep still | They slow down and wait for you. Held notes last as long as you like |
| Bring your hands together | The held note ends |
| Both hands on your head | Changes the view |

You see the hall through your own eyes. A small box shows your camera picture with your arms drawn over
it, so you can tell that the app follows you, next to a figure that shows the move to make. Hide it whenever
you like. The picture never leaves your device.

No camera? Use the mouse, a finger, or the keyboard: space beats time, up and down change loudness,
left and right pick a side, V changes the view and Esc stops.

## What you can do

- **Fifteen famous pieces**, from Beethoven's Fifth to the Mountain King, with Auld Lang Syne and Happy Birthday for the right evenings.
- **Open your own music.** Drop a MIDI or MusicXML file anywhere on the page, and choose who plays what.
  A piano piece is shared out among the whole orchestra. The hall links to two open libraries, Mutopia and
  OpenScore.
- **Three places**: a wooden concert hall, a golden hall inspired by Vienna's Musikverein, and a stone
  theatre under the stars inspired by Epidaurus. Each has its own light and its own echo.
- **Any size and any key.** From one player to a part up to a full symphony, and six semitones either
  way, even while the music plays.
- **A second screen.** The full score opens in a window of its own. Move it to another monitor, make it
  full screen, and conduct through your own eyes on the first.
- **Three views.** From behind, through your own eyes, or with the full conductor's score open in
  front of you, turning its own pages.
- **Keep it.** Watch yourself back as the hall saw you, or make a film to save and share: calm, cinematic or cut to your beat,
  the best of it or the whole piece, tall or wide, and with your own camera picture in it if you said yes to that.

| Through your own eyes | With the score open |
| --- | --- |
| ![Your own glowing arms, the stand and the players, in the stone theatre](docs/own.jpg) | ![The conductor's score with the current bar lit, and the players above it](docs/score.jpg) |

After the bow, the house writes to you: what you really did, a line from the composer, and a wax seal.

<p align="center"><img src="docs/letter.jpg" width="420" alt="A letter on old paper under a wax seal, to Vedansh, Conductor"></p>

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer, and a recent Chrome, Edge, Safari or Firefox.

```
git clone https://github.com/theDeviser/semiconductor.git
cd semiconductor
npm install
npm run dev
```

Open the address it prints. Browsers only allow the camera on `localhost` or an `https` address.

`npm run build` makes a plain static site in `dist/` that any host can serve. Two are ready to go, and
both put every push to `main` live:

- **Cloudflare Pages:** connect the repository, with production branch `main`, build command
  `npm run build` and output directory `dist`. [Every step is here](docs/project/going-live.md).
- **Netlify:** import the repository. `netlify.toml` answers the rest.

Both read the camera, caching and search engine rules from `public/_headers`. With a domain of your own,
set `SITE_URL` to its full `https` address so shared links show their picture.

## How it works

1. **Seeing.** MediaPipe finds your shoulders, elbows and hands in the camera picture, about thirty
   times a second, on your own machine.
2. **Feeling the beat.** A beat is the lowest point of a downstroke. The orchestra doesn't jump to each
   one. Like real players it predicts the next, and leans toward you when the two disagree. The tests
   conduct every piece as twenty kinds of people: shy, uneven, rushing, one-handed, on a poor webcam.
3. **Playing.** Every note is a recording, chosen by pitch, loudness and way of playing, and placed
   where its player sits. The key changes without changing the speed.
4. **Showing.** three.js draws the halls, the instruments and the players. There are no model files:
   everything is built from numbers, and it draws less by itself on a slower machine.
5. **Writing it down.** The score view turns the same notes back into signs on staves with its own
   small engraver.

[DESIGN.md](DESIGN.md) explains the choices, and [tools/README.md](tools/README.md) how the sounds and
scores were made.

## Privacy

The camera picture is read in your browser and thrown away. Your name, your music files, your letter and
your films stay on your device too. Your camera picture is kept only if you ask to be in the film, and only until you leave. A security policy stops the page from talking to any other server.

Visitor counting is built in and switched off: it does nothing until `POSTHOG_KEY` is set where the site is built, and then only
after a visitor's yes. The page
`privacy.html` says exactly what is counted then, and changes with the settings.

## For developers

`npm test` runs the conducting, file and engraving tests. Useful address options:
`?piece=carmen&place=stone&size=3&key=-2&way=pointer&quality=light`. `dev/stage.html` shows the stage by
itself. The name, tagline and byline live in `src/brand.ts`; the two pictures with the name drawn in are
`docs/banner.jpg` and `public/preview.jpg`.

## Credits

Semiconductor is a revival of [Semi-Conductor](https://experiments.withgoogle.com/semi-conductor) (2018), by
**Rupert Parry, Melissa Lu, Haylie Craig and Samantha Cordingley** from Google Creative Lab, Sydney.
Their code is [still public](https://github.com/googlecreativelab/semi-conductor).
Everything here was written from nothing: it uses none of their code, artwork or branding. Google didn't
make it, doesn't endorse it and has no part in it.

The instruments are from VSCO 2 Community Edition and the Versilian Community Sample Library (CC0). The
scores come from OpenScore, the Mutopia Project and PDMX. Our arrangement of Vivaldi's *Spring* is shared
under CC BY-SA 4.0. The full list, with licences, is in [CREDITS.md](CREDITS.md).

## Licence

Open to read, learn from and build on, for non-commercial use. The code is under PolyForm Noncommercial 1.0.0, and the
artwork and text under CC BY-NC 4.0. What came from others keeps its own licence. [LICENSE.md](LICENSE.md) says which is which.

## The story behind it

The goals, decisions, open tasks and what has been checked are in [docs/project](docs/project/goals.md), and
the trailers in [media/trailer](media/trailer/README.md). If you're picking this up, or you're an agent, start with
[llms.txt](llms.txt).
