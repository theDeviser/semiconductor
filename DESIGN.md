# Design notes

The point is how it feels: people start shy, loosen up, laugh, and end with a bow. Conducting
comes first, sound second, pictures third. When they compete for time on a slow machine,
drawing gives way.

## Rules for the feel

- The orchestra predicts the next beat and leans toward the conductor. It never jumps.
- Left and right on screen always match the person's own, in every view used while conducting.
- One voice on screen, never chatty: a hint, a cue or a joke, with room between them. Jokes are
  about the players, never the person. None in the first seconds or near the end.
- Applause is always warm. There is no score to fail.
- Nobody is trapped: setup, practice and naming can all be skipped, and move on by themselves.
- Wording never assumes who the conductor is.

## Techniques, and why each is or isn't here

| Technique | Decision | How it's used |
| --- | --- | --- |
| Procedural modelling | Yes | No model files at all. Halls, seats, organ, statues, instruments and bodies are built from numbers, so a bigger orchestra gets a bigger room. Bodies are smooth surfaces grown over a skeleton (`stage/flesh.ts`) |
| PBR materials | Yes, for matter only | Varnish, brass, silver, copper, limestone, boards. Players stay pure light, so real instruments in glowing hands is the contrast that makes the picture |
| Instancing | Yes, everywhere | One draw call per kind of player, chair, pipe, statue or listener. About 80 to 115 draw calls for a full stage |
| Global illumination | A lighter form | Full bounced light is too heavy beside body tracking. Three cheap parts stand in: a light probe for reflections, soft shadows painted once onto the floor, and seven soft lamps that are the sections themselves, so wood and brass pick up the colour of whoever is playing |
| Shaders | Yes | Bodies, sky, fire, petals and beat ripples. The conductor is one continuous body found by ray marching, so joints never show |
| Volumetrics | Yes, faked | Beams are single cones, bright where you look along them, with drifting haze on strong machines. True marched fog cost too much for what it added |
| Particles | Yes | A spark for every note (higher notes climb higher), grains around each player, dust in the beams, petals. Roses are real objects that land and stay |
| Camera paths | Yes, but not while conducting | A curve carries you in through each place, out at the curtain, and between angles when you watch yourself. During the music the camera only breathes slowly |

Reduced motion in the system settings turns the flights off.

## No flashing

Flashes faster than three a second can harm people with photosensitive epilepsy, and fast music invites them. So players
hold their glow through quick repeated notes, bows get shorter, and beat rings that follow each other closely are
fainter (`CALM_GAP` in `stage/stage.ts`). The glow around bright things has a ceiling, because a single stray pixel
thousands of times too bright once bloomed into a white flash. Test any new light with five chords a second.

## Quality

`TIERS` in `stage/stage.ts` has three levels: full (laptops), balanced, and light (phones). If
frames fall below about 42 a second for a while, the stage steps down by itself: resolution,
haze, glow, resolution again, dust.

## Places

Each file in `src/places` returns a `Hall`: its shapes, its mood (light, sky, beams), the camera
spots that depend on it, and the way in. `kit.ts` holds what they share. Only the chosen place is
downloaded. Echoes live in `audio/hall.ts`.

- Golden hall: 48.8 by 19.1 by 17.75 m in the original, a long narrow box with gilded figures along
  the walls, a coffered ceiling, an organ, and about two seconds of echo when full.
- Stone theatre: a round floor about 20 m across, 34 rows below the walkway and 21 above in the
  original, gateways at both sides, and very little echo. Sound returns from the floor and the rows.

## The company

`src/company.ts` holds how the players behave. Sections glow for about three beats before an entry worth a
gesture, and answer with light and a little more sound when you bring them in. They put up with one mad dash.
They only mutter when it keeps happening, and forgive within a few seconds. No line is said twice in an
evening, and nobody speaks for players who aren't on stage.

## The score

`src/ui/second.ts` can also show it in a window of its own. That window runs no code: the hall's window draws
into it, so both show the same beat, and the keys work in either.

`src/page` writes the full score: `notation.ts` turns notes into signs, `engrave.ts` lays out and draws pages,
`view.ts` follows the music. A page is drawn once, and only a light moves over it. Parts are written as they
sound, and say so. Notes that came from MIDI say that details are a guess, and show no slurs. On small screens
the busiest staves win.

## Files from outside

`src/open` reads MIDI and MusicXML. Files are treated as hostile: sizes and note counts are capped, the XML
reader knows no outside entities, and damaged files give what they can or a plain reason. Nothing is uploaded.

## Weight

The first screen is under 1 MB. A piece then brings 5 to 14 MB of sound, and the camera about 10 MB more.
Second takes of the same note arrive after the music has begun, and phones do without them. Keep it that way:
hosting is paid by the gigabyte.

## The camera window, the ending and the film

- **The camera window** shows your picture with your arms drawn on it. It starts top left, goes where you drag it, and never covers
  the buttons (`src/ui/eye.ts`).
- **The ending** puts you on the whole screen, with your name, a title and roses. Raised arms make the hall cheer louder. Without a
  camera, the figure of light takes the bow (`src/ui/bow.ts`).
- **Stopping early** asks first, and the music and the camera rest meanwhile. A bow then gives the same ending, letter and film as
  a whole performance. The film ends just after the last beat, so nobody sees the walk to the button. Time spent asking is left out of
  the take and of your own picture alike, which keeps the two in step (`away` in `src/main.ts`, `at()` in `src/self.ts`).
- **The film** comes in three styles: Concert, Cinematic and Quick cuts. Cuts wait for a beat, and no shot is shorter than 1.2
  seconds (`src/edit.ts`, `src/clip.ts`).

## The title and the curtain

- **One way in.** The title has a name, a button and one sentence: "Tonight: Ode to Joy in the wooden hall, conducted by you
  with bare hands." Each underlined word opens the one thing it names. Everything else stays out of sight.
- **A film, not a photograph.** Behind it the orchestra plays the chosen piece without a sound (`src/silent.ts`). A storyboard
  works out eleven shots from where the players really sit, with cuts, slow moves, a pull of focus and a lens that blurs what
  isn't sharp. The blur is the first thing to go on a slow machine. People who asked for less movement get one still shot.
- **The title never waits for the hall.** The graphics card prepares the hall by itself, the players are shaped one instrument at a time,
  and the hall fades in when it's ready (`warm()` and `prepare()` in `src/stage/stage.ts`).
- **The curtain is the loading screen.** It closes when you take the podium, everything arrives behind it, and it opens on
  the whole hall before the camera walks you to your place. The first time takes about ten seconds, later about four, and it
  can be skipped.
- **Your own eyes come first.** From behind and the score are one key away.
- **Where you look, the view goes.** A small turn or tilt of the head becomes up to 36° on a wide screen. Small movements are ignored,
  and it starts and stops gently. It learns where straight ahead is, because few people sit right in front of their camera. Looking leans
  the sound that way, but a beat still does the asking, so nobody comes in because you glanced at them. Off for people who
  prefer less motion, and by a switch (`src/conduct/gaze.ts`, `turnHead()` in `src/stage/stage.ts`).
- **The light of music.** What rises from a player is the note they just played: open for long ones, with a tail for quick ones,
  in the colour of their section. Some stay plain sparks, so that it never looks like confetti. Hearts join in for romantic
  pieces and whenever a performance is for somebody. A slow wave of light runs from each player's heart out to the hands.
