# The trailer

| File | For | Size |
| --- | --- | --- |
| [wide.mp4](wide.mp4) | Full screen: X, LinkedIn, YouTube | 1920 by 1080 |
| [phone.mp4](phone.mp4) | Upright: Reels, Shorts, Stories | 1080 by 1920 |
| [still.jpg](still.jpg) | A cover picture | |

Both run 29.8 seconds, 30 frames a second. They're kept out of `public/`, so the website doesn't carry them.

## The story

It connects both stories without using a frame of Google's film.

1. **2018.** A plain stick figure on a laptop conducts Mozart's Eine kleine Nachtmusik, thin and small.
2. **Then the music stops.** The tape runs down. Dark.
3. **Raise your hands.** One hand rises, and the stick figure fills with light.
4. **Wake the orchestra.** The first four notes of Beethoven's Fifth, and the hall is there.
5. **What you can do.** Your own hands, cueing the violins, the score, three stages, from twelve players to a full
   symphony.
6. **The bow.** Roses, the name, the tagline and the byline.

The music is the app's own orchestra. It makes sense without sound too.

A real shot of Vedansh conducting would fit at 11.55 to 13.77 seconds, on "Your hands set the tempo". The web
address can go under the byline once there is one.

**Checked:** frames all the way through, text at phone size, loudness (about -13.5 LUFS), and big chords landing with
the picture to about a tenth of a second. **Not checked:** nobody has listened to it yet.

## Making it again

[source/](source/) holds the film as a web page that draws one frame at a time with the app's own stage, plus scripts
that photograph each frame and join them. Everything it makes lands in `media/trailer/out`, which git ignores.

| File | Holds |
| --- | --- |
| `cut.js` | The clock: every moment, in seconds. Sound, picture and words read it |
| `words.js` | Every line on screen. `LINK` is the web address, empty until there is one |
| `film.js` | The shots, the score and the title |
| `move.js`, `old.js` | The hands and bodies, and the 2018 drawing |
| `sound.html`, `tools/sound.mjs`, `tools/mix.py` | Plays the app's orchestra into files, then mixes them |
| `data/` | What the picture needs from the sound: which notes, when, and how loud |

You need the repository's own packages (`npm install`), ffmpeg, and a browser for the scripts:
`npm install --no-save playwright && npx playwright install chromium`. Then, from `media/trailer/source`:

```
npx vite --config vite.config.mjs                             # leave this running
node tools/sound.mjs old && node tools/sound.mjs fresh        # the two orchestras
python3 tools/mix.py                                          # needs numpy and scipy, makes out/mix.wav
node tools/shoot.mjs wide 1 ../out/wide 0 893                 # every frame, 0 to 893. Or tall
tools/join.sh wide "Semiconductor trailer.mp4"                # the finished film, in out/
```

After changing the music, copy `out/old.json`, `out/fresh.json` and `out/loud.json` to `source/data/`.

**Only the words changed?** Film the hall once without them, then lay words over it as often as you like:
`tools/all.sh wide`, then add `comp` to the end of the `shoot.mjs` line. The hall takes about 40 minutes a format
without a graphics card, and the words about a second a frame. With a graphics card, set `GPU=1`.

The filmed hall without words is about 300 MB, too much for a repository. Vedansh has it with the project's files, as
`plates-wide.mp4` and `plates-tall.mp4`. Its first frame is number 197:
`ffmpeg -i plates-wide.mp4 -q:v 2 -start_number 197 out/plates/wide/%04d.jpg`.

This copy was tried after it moved here: three frames, from the 2018 drawing and two halls, came out right. The sound and
the whole film weren't made again from here.
