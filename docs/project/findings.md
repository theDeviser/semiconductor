# Findings and first plan

> Written on 30 December 2026, before anything was built. It's kept as it was, so some of it has been overtaken:
> the name is Semiconductor and not Tutti, no recordings from the University of Iowa were used in the end, and the
> sounds came to 29 MB, not 50 to 70. For how things are now, see [DESIGN.md](../../DESIGN.md), [CREDITS.md](../../CREDITS.md)
> and [decisions.md](decisions.md).

**It can be built, with real recorded instruments and at least 12 famous pieces, and all of it can legally live in your repository.** I suggest writing it fresh instead of patching Google’s code: the original only had strings, one 42-second piece and a rough sense of tempo.

Lines marked *My view* are my judgment. Everything else is something I read, ran or measured.

## The plan in short

- **What:** you walk up, raise your arms, and a dark hall of musicians wakes up and follows you. The hall applauds when you finish.
- **Pieces:** 12 are ready to use, and two more are worth writing out by hand.
- **Orchestra size:** a slider from a small chamber group to a full symphony, with players walking on and off.
- **Key:** up to six semitones up or down, during the music.
- **Sounds:** VSCO 2 Community Edition as the base, which is public domain, with gaps filled from two other free sets.
- **Camera:** body tracking for the big gestures, and a mouse, touch or keyboard baton for anyone without a camera.
- **Built with:** TypeScript, three.js for the stage, the browser’s own audio engine, and MediaPipe for tracking. Everything runs in the browser, so no video leaves the device.

## What made the original special

The video was watched as still frames, muted, up to 1:10 of 1:14. So the sound, and how tightly the music follows the hands, were not checked.

1. **Almost no setup.** Someone opens an ordinary laptop, steps back, and holds both arms out to match a body outline.
2. **Instant proof that it sees you.** The outline becomes a stick figure and gives a thumbs-up.
3. **People loosen up.** They start small and careful, watching the screen. Then they reach high, crouch for quiet, sweep sideways and start to smile. One laughs out loud.
4. **It turns into play.** By the end they are lunging and nearly dancing.
5. **It applauds you.** Arms go up, roses rain down, and they take a bow.

*My view:* the wow is the person changing from self-conscious to performing. The graphics only support that.

People who tried it say the same. [A Japanese reviewer](https://www.itmedia.co.jp/news/article/2210/29/1221029038/2) got a pulse above 130, enjoyed the applause and roses, and struggled to hold a steady tempo. [GearBrain’s writer](https://www.gearbrain.com/google-artificial-intelligence-orchestra-conductor-2623637759.html) found it accurate and easy, but had only one piece to play.

### A museum exhibit that tested this

A [conducting exhibit in Vienna](https://apps.hci.rwth-aachen.de/borchers-old/publications/mmsj2003/borchers-orchestra-acm-mmsj.pdf) studied 30 visitors aged 9 to 67. These results should shape ours.

- **Tempo is obvious, sections are not.** 93% noticed they controlled tempo and 77% volume, but only 37% noticed they could bring out a section.
- **Humor was a big part of the appeal.** If you conducted badly, a player stood up and complained.
- **People skip instructions.** Many ignored the signs, so the team put one sentence on the idle screen.

## What the original was, technically

| Part | What I found in Google’s code |
| --- | --- |
| Status | The live site now sends you back to the info page. The [code](https://github.com/googlecreativelab/semi-conductor) is still public, under Apache 2.0. |
| Sounds | 66 sustained string recordings. The files themselves are missing from the code. |
| Music | One arrangement of Eine kleine Nachtmusik, 42 seconds at its written speed |
| Tempo | Average hand speed, not actual beats |
| Volume | Height of your highest hand |
| Sections | Three zones: left, center and right |
| Tracking | PoseNet from 2018, one person at a time |

**Where it falls short:**

- Waving fast is the same as conducting fast, so the tempo drifts and stops.
- There are no woodwinds, brass or percussion, and no short or plucked notes.
- Sections switch off completely instead of fading.
- There is no way in without a camera.

65 of the 66 sound file names match the free Sonatina library, so Google probably used it. That is an inference from the names.

## Sounds

Use VSCO 2 as the base. It is the only full orchestral set I found that is both complete enough and free of conditions.

| Library | Licence, read at the source | Use it? |
| --- | --- | --- |
| [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) | CC0, public domain | **Yes, the base.** Strings, woodwinds, brass, harp and percussion, with long, short and plucked notes. |
| [VCSL](https://github.com/sgossner/VCSL) | CC0, public domain | **Yes.** Extra timpani, bells, cymbals and harpsichord. |
| [University of Iowa](https://theremin.music.uiowa.edu/MIS.html) | “may be downloaded and used for any projects, without restrictions” | **Yes, for gaps:** solo viola and cello, bass clarinet, bass trombone. |
| [Sonatina](https://github.com/peastman/sso) | [CC Sampling Plus 1.0](https://creativecommons.org/licenses/sampling+/1.0/) | **No.** Whole copies can only be shared noncommercially, and the licence was retired in 2011. |
| [Philharmonia](https://philharmonia.co.uk/audio-sound-samples/) | Free to use, but not “as is” as samples | **No.** Files in a repository could count as exactly that. |

**Gaps to work around:**

- **Second violins:** none recorded separately. They can use neighboring recordings with slightly different timing and tuning, so the two groups sound distinct.
- **English horn and contrabassoon:** not in the sets above. They would be shifted from oboe and bassoon.
- **Double bass:** recorded as one player, so a section has to be layered.

**Download size:** the raw recordings run to gigabytes. I compressed a brass subset of 223 files from about 200 MB to about 13 MB. From that I estimate 50 to 70 MB for the whole orchestra, and 10 to 15 MB to start one piece. Phones need a lighter set, because sound takes far more memory once it is unpacked.

## Pieces

All these composers died by 1904, so the music is in the public domain in India, where the term is [60 years after death](https://copyright.gov.in/Copyright_Act_1957/chapter_v.html). The score file needs its own licence, and that is the third column.

| Piece | Why it is fun to conduct | Score file and licence |
| --- | --- | --- |
| Beethoven: Symphony No. 5, opening | The most famous four notes, with dramatic stops | OpenScore, CC0 |
| Beethoven: Ode to Joy | Grows from a whisper to everyone | OpenScore, CC0 |
| Beethoven: Symphony No. 7, Allegretto | Slow, steady build. Good for beginners. | OpenScore, CC0 |
| Bach: Brandenburg Concerto No. 3 | Small group, bright and steady | OpenScore, CC0 |
| Mozart: Eine kleine Nachtmusik | A nod to the original | Mutopia, CC0 |
| Mozart: Marriage of Figaro overture | Fast, quiet, then sudden bursts | PDMX, CC0 |
| Rossini: William Tell finale | A gallop. Big arms. | PDMX, CC0 |
| Bizet: Carmen prelude | Cymbals and swagger | PDMX, public domain |
| Tchaikovsky: Swan Lake, main scene | Long sweeping lines | PDMX, CC0. Has saxophone parts to clean out. |
| Dvořák: New World Symphony, finale | Full brass | PDMX, public domain |
| Handel: Hallelujah Chorus | Call and response between sections | Mutopia, CC0 |
| Vivaldi: Spring | Everyone knows it | Mutopia, CC BY-SA 4.0. Needs credit, and our edited score must carry the same licence. |

**Worth adding by hand:** Grieg’s In the Hall of the Mountain King and Strauss’s The Blue Danube. *My view:* Mountain King may be the best conducting piece of all, because it only gets faster. I found no clean, full orchestral file for either one, so I would write them out from old printed scores.

Sources: [OpenScore Orchestra](https://github.com/MarkGotham/Hauptstimme), [Mutopia](https://github.com/MutopiaProject/MutopiaProject), and [PDMX](https://zenodo.org/records/15571083) through [this selection](https://github.com/GCraftsman/pd-score-corpus). PDMX licences were declared by the people who uploaded the scores, so those five need checking against a printed score.

*My view:* use cuts of two to four minutes. Conducting is tiring, and people will want to try another piece.

## Reading your hands

| Option | Good for | Limits |
| --- | --- | --- |
| [MediaPipe Pose](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker) | Whole-body gestures from across a room. 33 body points. | No finger detail |
| [MediaPipe Hands](https://developers.google.com/edge/mediapipe/solutions/vision/gesture_recognizer) | Sitting close, or on a phone. Knows an open palm and a fist. Google measured 17 to 21 ms per frame on a Pixel 6. | You must be close to the camera |
| Mouse, touch or keyboard | No camera, or no permission | Less theatrical |

**How each gesture would work:**

- **Beat:** the lowest point of each downstroke, which is how the Vienna exhibit did it. The orchestra predicts your next beat, so it plays with you and not after you.
- **Volume:** the size of your gesture.
- **Sections:** lean or point toward a group and a light falls on it. It comes forward while the others soften.
- **Start, hold, stop:** raise both arms and the players lift their instruments. Keep still to hold a note. Close your hands to cut off.

**How reliable is it?** In [one student study](https://portfolios.cs.earlham.edu/wp-content/uploads/2016/12/Paper.pdf) with a depth camera, a simple beat detector was about 98% right, yet only 5 of 32 performances had no mistakes. So the default should be a helping mode that smooths your tempo, with a strict “Maestro” mode for people who want full control.

## Scale: size and key

**Number of players**

- Four settings on one slider: chamber group, small orchestra, classical orchestra and full symphony, from about 12 to 80 players.
- A small group uses solo recordings. A large one layers more recordings, each slightly out of step, as real players are.
- The echo and the stage grow with it. Phones would start on the smaller settings.

**Musical key**

- Notes are played from separate recordings, so changing key means choosing different notes. The tempo and the character of the instruments stay the same.
- Some notes then fall outside what an instrument can play. I tested seven of the scores against approximate instrument ranges, and those notes would move by an octave.

| Key change | Most notes affected in any of the seven |
| --- | --- |
| 2 semitones | 0.7% |
| 3 semitones | 1.8% |
| 4 semitones | 2.6% |
| 6 semitones | 7.6% |

Six is a sensible limit. Going higher is safer than going lower in most pieces.

## The wow factor

**What already exists:** [Orchestra](https://github.com/santiago-pan/orchestra) plays 18 pieces in detailed 3D halls with up to 72 moving musicians. It is beautiful, but you only listen: its notes say live conducting is outside what it does. It has no licence, so we can learn from it but not copy its code. Several small webcam conductors are also on GitHub. The four I read use uploaded or computer-made sound, or say nothing about their sound.

So the open space is a beautiful hall, real instruments and real conducting together.

**The look I suggest** (*my view*):

- A dark hall where every musician is drawn in light. Each one glows and moves with their own notes.
- You appear as a figure of light on the podium, and your baton leaves a trail.
- Each section has its own color, and changing key shifts the light of the whole hall.
- It looks nothing like Google’s flat coral and blue. Simple glowing figures should also run better on phones than realistic people.

**Moments that carry the feeling** (suggestions):

- The orchestra tunes, then goes silent as you raise your arms.
- The audience leans in, gasps and cheers in response to you.
- Players react when you rush, stop or show off.
- A curtain call where your bow is recognized and flowers land.
- A short replay of yourself conducting, which stays on your device unless you share it.

**What it costs in performance:** three.js still calls its newer WebGPU mode [experimental](https://threejs.org/manual/en/webgpurenderer), so I would start with the stable one. Tracking, 3D and sound compete for the same phone, so I would test on a real Android phone from the first week.

### Visual techniques, decided

Seven of the eight techniques you listed are built in. Global illumination is there in a lighter form.

| Technique | Decision | Why, and how it is used |
| --- | --- | --- |
| Procedural modelling | Yes | Halls, seats, instruments and players are built from numbers, so a bigger orchestra gets a bigger room. There are no model files to download. |
| PBR materials | Yes, for real objects | Varnish, brass, silver, copper and stone. The players stay pure light, and that contrast makes the picture. |
| Instancing | Yes, everywhere | About 80 to 115 drawing steps for a full stage with an audience, which phones can manage. |
| Global illumination | Lighter form | Full bounced light is too heavy beside body tracking. Reflections, floor shadows and seven soft lamps stand in for it. The lamps are the sections themselves, so wood and brass pick up the color of whoever plays. |
| Shaders | Yes | Players, sky, fire, petals and the ripple of each beat. |
| Volumetrics | Yes, simplified | Beams with drifting haze on laptops, plain beams on phones. |
| Particle systems | Yes | One spark for every note, dust in the beams, and petals. Roses are solid objects that land and stay. |
| Camera paths | Yes, but not while you conduct | They carry you in, out at the final bow, and between angles in the replay. During the music the camera only drifts slowly. |

**Name ideas:** Tutti (“everyone together”, my pick), Downbeat, Ictus (the instant of the beat) or Podium. I have not checked these for trademarks.

## Order of work

1. **Feel first:** one piece, plain visuals, camera and mouse. We only go on when conducting feels right.
2. **Full sound:** all instruments, orchestra size and key.
3. **The hall:** stage, light, audience, opening and curtain call.
4. **The programme:** all 12 pieces, then the two written by hand.
5. **Polish:** phones, loading, accessibility, and testing with people who have never conducted.

## GitHub

- **Creating the repository:** my access is signed in as theDeviser and should be able to create a private one. I have not tested that, because a test would create a real repository.
- **Commit author:** commits from here are signed as Claude by default. I would set you as the author, with no Claude co-author line, and check it on the first commit.
- **Email:** I would use the private no-reply address [GitHub gives each account](https://docs.github.com/en/account-and-profile/reference/email-addresses-reference), so your work email stays out. The commits may not show a “Verified” badge.

## Your decisions

Each has a default, so a plain yes is enough to start.

1. **Name:** Tutti, unless you prefer another.
2. **Main screen:** laptop first, because stepping back is part of the magic. Phones come next.
3. **Pieces:** the 12 above. Swap any you like.
4. **Length:** cuts of two to four minutes, not whole movements.

## What I couldn’t check

- How the original sounds, and how closely it follows the hands.
- How fast tracking, 3D and sound run together on your phone. Only a prototype can show that.
- Whether every score is free of wrong notes. Each needs a listen.
- Whether the 50 to 70 MB size estimate holds for strings and woodwinds.
