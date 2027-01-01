![Semiconductor: an orchestra of light on a concert stage, following a glowing conductor](docs/banner.jpg)

<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark) and (prefers-reduced-motion: reduce)" srcset="public/logo/still.svg">
    <source media="(prefers-color-scheme: dark)" srcset="public/logo/baton.svg">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/brand/still-light.svg">
    <img src="docs/brand/baton-light.svg" width="520" alt="Semiconductor">
  </picture>
</h1>

<p align="center"><b>Wave your arms. Conduct an orchestra, right in your browser.</b><br>
A revival of Google's 2018 experiment, by <a href="https://vedansh.cv">Vedansh</a>.</p>

<p align="center"><b><a href="https://semiconductor.vedansh.cv">Take the podium</a></b> &nbsp;·&nbsp;
<a href="media/trailer/wide.mp4">Watch the trailer</a> &nbsp;·&nbsp; <a href="#run-it">Run it yourself</a></p>

You raise your hands. Up to 74 musicians made of light raise their bows. You bring your arms down, and Beethoven's Fifth begins,
at your speed and as loud as you dare. Nothing to install, nothing to learn first, and nobody fails. At the end there are roses.

![The orchestra playing under the conductor's hands](docs/moving.webp)

## How to conduct

Stand where your camera sees your head and both hands. A short practice shows you the rest, and you can skip it.

| You | The orchestra |
| --- | --- |
| Move your hands up, then down | Plays at your speed |
| Go big, or go small | Gets louder, or softer |
| Reach to one side | That section steps forward |
| Turn or tilt your head | You see the players on that side |
| Keep still | Waits for you, holding its breath |
| Bring your hands together | Ends the held note |
| Put both hands on your head | Changes your view |
| Raise your arms at the end | The hall cheers louder |

No need to finish the piece. **Stop** whenever you like, take your bow, and the film and the letter are yours all the same.

**No camera?** Use the mouse, a finger or the keyboard: space beats time, the arrows change loudness and side, V changes the view.

## What's on tonight

- **Fifteen famous pieces,** from Beethoven's Fifth to the Mountain King, plus Happy Birthday for when you need it.
- **Three places:** a wooden concert hall, a golden one inspired by Vienna, and a stone theatre under the stars.
- **Your own music.** Drop in a MIDI or MusicXML file, and the whole orchestra plays it.
- **Any size, any key.** From a handful of players to a full symphony.
- **The real score,** turning its own pages, on a second screen if you have one.
- **A film to keep.** Calm, cinematic or cut to your beat, with you in it if you like.
- **A letter after the bow,** under a wax seal, about what you really did.

| Through your own eyes | With the score open |
| --- | --- |
| ![Your own glowing arms, the stand and the players, in the stone theatre](docs/own.jpg) | ![The conductor's score with the current bar lit, and the players above it](docs/score.jpg) |

<p align="center"><img src="docs/letter.jpg" width="380" alt="A letter on old paper under a wax seal, to Vedansh, Conductor"></p>

## Your camera stays yours

The picture is read on your own device and never sent anywhere. Your name, your music, your letter and your films stay with you too.
Your camera picture is kept only if you ask to be in the film, and only until you leave. Visits are counted only after you say yes.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer and a recent browser.

```
git clone https://github.com/theDeviser/semiconductor.git
cd semiconductor
npm install
npm run dev
```

Open the address it prints. To put up your own copy, `npm run build` makes a plain website in `dist/`.
[These are the steps for Cloudflare Pages](docs/project/going-live.md), and Netlify works too.

## How it works

1. **It sees you.** MediaPipe finds your shoulders, elbows and hands about thirty times a second.
2. **It feels the beat.** A beat is the lowest point of your stroke. Like real players, the orchestra expects the next one and leans
   toward you when you disagree. The tests conduct every piece as twenty kinds of people: shy, rushing, one-handed, on a bad webcam.
3. **It plays.** Every note is a recording of a real instrument, placed where its player sits.
4. **It glows.** Every hall, violin and player is built from numbers with three.js. There isn't a single model file.

Curious? [DESIGN.md](DESIGN.md) explains the choices, and [llms.txt](llms.txt) is the map of the code.

## Join in

Ideas count as much as code: a piece you miss, a gesture that should do something, or "I didn't understand this part".
Most wanted right now: a try in Safari or Firefox, on a real phone, and from anyone who really conducts.
[Here's how to help](CONTRIBUTING.md).

## Thank you

To **Rupert Parry, Melissa Lu, Haylie Craig and Samantha Cordingley** of Google Creative Lab, Sydney, who made the first
[Semi-Conductor](https://experiments.withgoogle.com/semi-conductor) in 2018. This one was written from nothing and uses none of their
code, artwork or branding. Google didn't make it, doesn't endorse it and has no part in it.

To the people who recorded the instruments and shared the scores: VSCO 2, the Versilian Community Sample Library, OpenScore, the
Mutopia Project and PDMX. [Everyone is named in CREDITS.md](CREDITS.md).

## Licence

Free to play, read, learn from and build on, as long as it isn't to make money. The code is under PolyForm Noncommercial 1.0.0, and the
artwork and text under CC BY-NC 4.0. What came from others keeps its own licence. [LICENSE.md](LICENSE.md) says which is which.

The goals, the decisions and the story of how it was made are in [docs/project](docs/project/goals.md).
