# Handoff, 1 January 2027

`main` holds everything that's finished and tested. What's below is still open. Read [AGENTS.md](../../AGENTS.md) first, above all the
commit rules.

```
git fetch && git switch main
npm install
npm test && npx tsc --noEmit && npm run build
npm run dev
```

## Finished, and waiting for a real camera and a real ear

Each was tried in a browser with a drawn figure as the camera: choosing the music on the title, the camera window, the full-screen ending,
and the film in three styles. [checks.md](checks.md) has the details. The heart button, Support my work, always shows. Its page gains the ways to give once a link is set.

## Open work, in order

**1. The last of the feedback.** The fixes are in. One question is left: is hand tracking needed? The app uses MediaPipe's pose model only,
33 body points. Measure the time per picture with and without hand tracking on a real laptop, and add it only if beats or cut-offs get better.

**Newer wishes from Vedansh, 1 January,** not yet placed in this order:
- **The key in plain words.** People who don't read music can't tell what "D major" with − and + does, or whether it will sound good.
  Measured for all 15 pieces: up to two steps either way, at most 3% of the notes leave an instrument's range. Further away it's up to 11%.
- **Which piece suits which moment.** Every piece already has a mood in `public/scores/index.json` that isn't shown.
- **A film of the performance: built.** Your camera and the orchestra together, in three styles (Concert, Cinematic, Quick cuts), the best of it or the
  whole piece, tall or wide. Still to do: a try with a real camera and in Safari, Firefox and on a phone.
  The styles and their cuts are in `src/edit.ts`, the picture is put together by `compose()` in `src/clip.ts`.

Seen while testing: in the first second after "Take the podium" the page stands still, and the players appear late. Look at it with the speed fixes.

**2. The two approved speed fixes.** Vedansh's condition: quick, little rework, noticeable. The first is in. For the second:
`git apply --check docs/project/patches/2-head-start.patch`, then without `--check`; with `--3way` if it doesn't fit. It starts
loading the piece at the title, 0.6 s after the first mouse move, press or key, not on touch devices or with data saving on.
**Somebody on a computer who moves the mouse and leaves can download up to 13 MB for nothing,** and nobody has tried it in a real
browser. Test from title to first note, and changing the piece at the title. Then apply patch 3 the same way and delete `patches/`.

**3. Support.** One setting for each link in `site.json`: `sponsor` (GitHub Sponsors, chosen) and `coffee` (Buy Me a Coffee, perhaps later).
Empty means hidden everywhere. Still to do: a support section in the README, and the `#` in `.github/FUNDING.yml` to take away once the
account is open. On GitHub: **Settings**, General, **Features**, tick **Sponsorships**, then **Set up sponsor button**.

**4. A guided lesson for every piece.** Today there's one general practice of seven moves (`src/practice.ts`). Wanted: somebody who shows
how this particular piece goes: where it starts softly, where it grows, who comes in, where a note is held. The scores already hold
entries, holds, loudness and tempo (`src/score.ts`, `src/company.ts`), so much of it can be worked out and then worded by hand.

**5. A help book in the app.** Every page and control explained, and links to trusted outside places about conducting, simple
ones first. Open and check each link before adding it.

**6. The GitHub page.** The description and the website are set. Before the repository goes public, check the authors once more:
`git log --all --format='%an %ae %cn %ce%n%B'`. Then set `repositoryOpen` in `site.json`.

**7. Going live.** [going-live.md](going-live.md) has every Cloudflare step. Nothing is published before Vedansh says yes. The licence
is in: [LICENSE.md](../../LICENSE.md), PolyForm Noncommercial 1.0.0 for the code and CC BY-NC 4.0 for artwork and text. Don't call it open source.

**An idea, not approved:** show the engine's live events (beat, tempo, loudness, entries) on the music stand and in the browser's console,
as the original's demo did.

## One plan for all projects

Vedansh, 1 January: every hosted project gets its own address under vedansh.cv, and all are followed in one PostHog. Semiconductor is first, at
`semiconductor.vedansh.cv`, then Clawdbar, then agentsys. The details below came from the session that looks after the CV site, the PostHog project and this plan:

- The shared PostHog project is called **Vedansh CV**. It was Clawdbar's, so its public token is the one in `docs/site.js` of `theDeviser/clawdbar`.
  This replaces the earlier rule here to use a new project. Check the token and the region in PostHog before it goes into the build settings.
- Every event says `site: semiconductor.vedansh.cv`, nothing is counted before a yes, `utm_` labels are kept, and no camera picture or typed name is sent. All of this is built.
- The link back to vedansh.cv is Vedansh's name, at the foot of the title screen and on the support page.
- None of this is a yes to going live.

## Visitor counting

Built, and on since 2 January 2027. `src/count.ts` sends nothing before a visitor's yes after the bow, and every event carries `site: semiconductor.vedansh.cv`.
Checked on the finished build with the real key and every request caught. The public token is in `site.json` and works only for semiconductor.vedansh.cv. A copy needs a key of its own in `POSTHOG_KEY`.
"Discard client IP data" is already on in that project.

## What only Vedansh can supply

| What | Where it goes |
| --- | --- |
| GitHub Sponsors address | `sponsor` in `site.json`, and `.github/FUNDING.yml` |
| Buy Me a Coffee address, if wanted | `coffee` in `site.json`, and `.github/FUNDING.yml` |
| PostHog public token (`phc_…`) and region address | `POSTHOG_KEY`, `POSTHOG_HOST` at Cloudflare |
| `SITE_URL` = `https://semiconductor.vedansh.cv`, and the domain's record | Cloudflare |
| Whether the contact addresses take films and partner mail: yes, since 2 January 2027 | `lettersOpen`, `contact` and `partners` in `site.json` |
| Yes to going live, and to a public repository | then `repositoryOpen` in `site.json` |
| A read of the research paper | then `researchOpen` in `site.json` |

## Never checked

A real person on a real camera, a real graphics card, real speakers or anyone's ear, Safari, Firefox, a real phone.
