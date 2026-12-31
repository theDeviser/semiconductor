# The look

Style 1, the concert programme, chosen by Vedansh from three (30 December 2026). [options.jpg](options.jpg) shows them.

| Style | Idea | Why it was or wasn't chosen |
| --- | --- | --- |
| **1. Concert programme** | *Semi* slanted in brass, "conductor" upright in cream, on near black | Chosen. It already suited the halls, and stands apart from the original |
| 2. Warm revival | Heavy rounded serif, coral and plum | Closest in spirit to the original, so also the closest to its branding |
| 3. Modern stage | Plain sans, lilac and white | Clean, but colder than the experience |

- **Type:** Instrument Serif for the name, titles and voices. Instrument Sans for controls.
- **Colours:** cream `#f8ecd9`, brass `#ffc26e`, near black `#0a0605`. The light in each place brings the rest.
- **Tagline:** "Raise your hands. Wake the orchestra." Not confirmed by Vedansh yet.
- **Byline:** "A revival of Google's 2018 experiment, by Vedansh". Always near the name where someone first meets it.
- **Keep away from the original:** its geometric lettering, and its pairing of coral and indigo.

## The moving name

A wave runs through the letters, one turn every 3 seconds, like a beat passing through. It's on the page's loading screen, the
programme and the README.

- `public/logo/wave.svg` and `wave-light.svg` here: sharp at any size, for dark and light backgrounds.
- `public/logo/still.svg` and `still-light.svg` here: for people who ask for less motion.
- [wave-dark.gif](wave-dark.gif) and [wave-light.gif](wave-light.gif): only for places that take nothing else.
- Under about 150 pixels wide, use the plain name.

The name, tagline and byline live in `src/brand.ts`. The page, the clip and the link preview read them from there.
`docs/banner.jpg` and `public/preview.jpg` are pictures, so they have to be made again if the words change.
