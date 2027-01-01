# The trailer

| File | For | Size |
| --- | --- | --- |
| [wide.mp4](wide.mp4) | Full screen: X, LinkedIn, YouTube | 1920 by 1080 |
| [phone.mp4](phone.mp4) | Upright: Reels, Shorts, Stories | 1080 by 1920 |
| [still.jpg](still.jpg) | A cover picture | |

Both run 46.7 seconds, 30 frames a second. They're kept out of `public/`, so the website doesn't carry them.

They end on semiconductor.vedansh.cv, which opened on 2 January 2027. **Watch both once with sound before posting:** nobody has yet.

## The story

It connects both stories without using a frame of Google's film. The two pages are drawn again, with their real wording.

| Seconds | What happens |
| --- | --- |
| 0 to 4 | **2018.** A laptop beside a cup of coffee, and the page of the original Semi-Conductor with its makers' names |
| 4 to 9 | "You waved your arms, and an orchestra played." **Then the music stopped** |
| 9 to 13 | The launch button is grey, and the code is archived |
| 13 to 17 | **Raise your hands.** Light runs in from the right hand. The first four notes of Beethoven's Fifth, and the hall is there |
| 17 to 21 | All you need is a webcam: someone at a laptop, and how their hands are followed |
| 21 to 31 | The score, three stages, from twelve players to a full symphony |
| 31 to 35 | Raise your arms and they cheer louder. Then the film to keep |
| 35 to 40 | The name, the tagline and the address |
| 40 to 47 | Thanks to the four people who made the original |

The wide film is Vedansh's own first film, 43.7 seconds, with the newer scenes placed inside it. The phone film is
drawn from the start, upright, to the same clock and the same sound.

**Checked:** every join, text at phone size, loudness (-15.1 LUFS), and never more than two flashes a second.
**Not checked:** nobody has watched them play or listened yet.

## Making it again

[source/](source/) holds the film as a web page that draws one frame at a time with the app's own stage, plus scripts
that photograph each frame and join them. Everything it makes lands in `media/trailer/out`, which git ignores.

| File | Holds |
| --- | --- |
| `cut.js` | The clock: every moment, in seconds. Picture and words read it |
| `words.js` | Every line on screen, and the web address |
| `open.js` | The desk, the two pages and the thanks. Upright only |
| `film.js`, `hero.js` | The shots, the score and the title, and the person at the laptop |
| `move.js`, `old.js` | The hands and bodies, and the 2018 drawing |
| `data/` | What the picture needs from the sound: which notes, when, and how loud |
| `tools/wide.py`, `tools/cheer.py` | Put the new scenes, and the longer applause, into the first film |

You need the repository's own packages (`npm install`), ffmpeg, and a browser for the scripts:
`npm install --no-save playwright && npx playwright install chromium`. Then, from `media/trailer/source`:

```
npx vite --config vite.config.mjs        # leave this running
GPU=1 tools/make.sh phone                # every frame, then the film, in out/phone.mp4
```

`GPU=1` uses the graphics card, and takes a few minutes. Without one, leave it out and expect hours.

**The wide film** also needs the first film as `media/trailer/original.mp4`, and Python with numpy, scipy and pillow:
`GPU=1 tools/make.sh wide`. Vedansh has that file. It isn't in the repository.
