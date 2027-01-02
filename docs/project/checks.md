# What has been checked, and what hasn't

Last updated 1 January 2027. Rows without a date are from 30 and 31 December 2026. Add to it, with the date and how you checked.

## Checked

| What | How | Result |
| --- | --- | --- |
| Conducting | Tests that conduct every piece as 20 kinds of simulated people | All pass, after three fixes: bouncing batons, lost hands, sudden stops |
| Full performances | A real browser, by mouse, keyboard and listening | First screen to curtain |
| Camera | A test video and a drawn figure as the camera | Follows at about the video's 120 beats a minute |
| Opening files | 13 real MIDI and MusicXML files | All open |
| Layout | Six laptop and phone sizes, all three places | Fits |
| Choosing the music on the title | 1 January, in one browser at seven window sizes: all 15 pieces by the arrows, both ends, the whole list, and a choice kept on the way back | Works. On a phone on its side the name was pushed off the top; now all fits, down to 568 by 320 |
| The camera window | 1 January, in one browser with a drawn figure as the camera: dragged, sized, all four corners while the orchestra plays, guide and window hidden and back, reload, and two phone sizes | It slid away while being sized, jumped at the middle, and covered Stop at the top right. All three fixed |
| The full-screen ending | 1 January, in one browser: a drawn figure as the camera, mouse, keyboard, listening, Escape, "Go on", doing nothing, a long name on a phone. The sound was measured, not heard | A wave wasn't seen, and a low camera could count as a bow. Both are now measured against your own posture. Raised arms double the level of the applause |
| The film styles | 1 January, same browser and drawn figure: one short film in each style, looked at in twelve pictures each. The choices on a laptop and a phone, upright and sideways | Cinematic cut off the top of the head in the wide shape: fixed. Cuts wait for a beat, and no shot is shorter than 1.2 seconds, checked by tests |
| The film with your camera | 1 January, in one browser, a drawn figure as the camera: a tall short one of 19 seconds and a wide whole one of 39 seconds, both finished, with picture and sound. Stopping, cancelling, throwing away, conducting again, phone sizes | Your picture stayed within 0.05 seconds of the music in the short one. A slow device was never offered a film, because drawn pictures were counted and not seconds: fixed. Not tried: a real camera, Safari, Firefox, a real phone, a piece of several minutes |
| The new trailers | 1 January: length, loudness, flashes, every join and the small text, in both shapes | 46.7 seconds, -15.1 LUFS, at most two flashes a second |
| A fresh copy of `main` | 1 January: installed, tested and built from nothing | All pass, 128 files, none over 25 MB |
| The clip | Five made at a realistic frame rate, two at slowed speeds | Whole, with sound |
| Hosting | Cloudflare's own test tool, and a clean copy built from nothing | Headers, 404 page and camera all right. No request leaves the site |
| Weight | The finished build, compressed as a host does it, 1 January | First screen 0.4 MB, a piece 10 to 12 MB |
| Title film, curtain, notes, hearts and light in the bodies | The flash measurement again in all three places, hands still | At most 0.2% of the screen |
| The second screen | A real second window: keys pressed in it, reload, full screen, closing it, and a browser that refuses it | All right, in one browser |
| Counting | A whole visit in the finished build with a made-up key and every request caught: four typed names, a camera, friends, names hidden in the address, a yes, then a no; and the same with no key | Nothing before the yes, nothing after the no, nothing at all without a key. No name or picture in any request |
| The letter | Laptop and phone, for a real performance by keys | Reads well. Long names and other scripts only partly tried |
| Dropping a file while the orchestra plays | One MIDI file | The performance makes way, and the file opens |
| Scores | The five from uploaders, by comparing players with each other | 44 corrections, a few of them judgement |
| Flashing lights | The whole orchestra striking 3.6, 5 and 8 chords a second, filmed frame by frame, in all three places. Our rule: no more than three flashes a second over a tenth of the screen | Before, about 17% of the screen flashed at five a second. Now under 1% in every view while the conductor's hands are still |
| Your own hands, seen through your own eyes | The same, with both arms beating five times a second | 15 to 19% changes that fast, all of it the arms themselves. That's 300 beats a minute with full strokes, more than people can keep up |
| The white flash | Four stray pixels far too bright, put in on purpose | 16% of the screen went white before, nothing now |
| The first visits' eight fixes | Tests in `tests/visitors.test.ts`, and one visit played through by a script: practice, a silent section, the ending | All hold. No fresh visitor has tried them yet |
| Slow computers | The camera slowed until most beats were missed | The orchestra plays on while the arms move. It can't follow a speed that it doesn't see |
| The app's own work per frame | Measured without drawing | About 3 ms |
| Stopping early | Whole visits with a drawn figure and by keys: after 3 and 14 seconds, going on twice, the page hidden meanwhile, walking away and coming back, upright, among friends, leaving | All right. Before and after a rest, your own picture is within a tenth of a second of the music |
| Looking left and right | The same figure turning and tilting its head, the mouse, the keys, and `tests/gaze.test.ts` | Turning reaches 25 to 35°, tilting 11 to 18°, and it comes back to the middle. The drawn face is hard to read, so a real one still has to be tried, for comfort above all |
| Lighthouse, 2 January | The finished build, served compressed on a laptop, as a phone and as a desktop, the title three times each | Title: speed 97 on desktop and 88 on a phone (middle of three; before, 50 and 35). Every other page 100. Accessibility and best practices 100 everywhere. Search 63, only because we keep search engines out until launch; 100 with those marks taken away. A busy computer lowers the title's speed by up to 30 points, so run it several times |
| The live site, 2 January | All 127 files compared with a fresh build, every page, a whole performance with a drawn figure as the camera and a film, Lighthouse | All the same as `main`, and no request reached another server. Title: speed 98 on desktop and 78 on a phone. Wrong addresses opened the title, which `wrangler.jsonc` puts right |
| A real person | 2 January: Vedansh played it on a laptop, with their own camera and sound, and watched both trailers with sound | "It's so good." One person on one laptop, so other people, rooms and cameras are still to come |
| The curtain that stayed shut | 2 January: a visitor on Windows 11 never got past it. Ten causes acted out in Chrome on a Mac, before and after the repair: no answer about the camera, a camera in use, one kept off by Windows, one without a picture, a body tracker, sound or recordings that never arrive, an error while drawing, a lost graphics card, and no graphics card at all | Before, six of them kept it shut without a word. Now it opens in all but one; without the recordings it says so and offers the way back. **Which one the visitor had isn't known, and no real Windows computer has tried the repair** |

## Not checked by anyone

- **A real graphics card**, so also the real frame rate and how it looks in motion.
- **Safari and Firefox**, and the Share button on a phone.
- **Printed scores.** The corrections haven't been compared with an edition.
- **The name.** No trademark search has been done, and there's an artist duo called Semiconductor.
- **Whether it feels the way we hope.** That needs people.
