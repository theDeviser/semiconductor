# Handoff, 1 January 2027

Start from the branch **`handover`**. It's `next` plus unfinished work. `main` and `next` are at 8adcbc6: complete, tested, and without
any of the unfinished work below. Read [AGENTS.md](../../AGENTS.md) first, above all the commit rules.

```
git fetch && git switch handover
npm install
npm test && npx tsc --noEmit && npm run build
npm run dev
```

When a step works, merge it into `next`, and into `main` once it's tested. Two lasting branches, no more.

## State of what's on this branch

All of it compiles and the tests pass. **Only the parts marked as tried have been seen working in a browser**, so try each of the others by hand first.

| Part | Where | State |
| --- | --- | --- |
| Choosing the music on the title: a card with the piece, arrows either way, and "See all pieces" | `src/ui/ui.ts` (`bill`), `.bill` in `style.css` | **Tried in a browser on 1 January, and fixed** for a phone on its side. Waits for Vedansh's own try |
| Camera window: drag, corner button, size grip, top left at first, remembered | `src/ui/eye.ts`, `.eye` in `style.css` | **Tried in a browser on 1 January with a drawn figure as the camera, and fixed.** Waits for a real camera |
| Hiding the guide and bringing it back | `src/ui/eye.ts` | **Tried in a browser on 1 January with a drawn figure as the camera, and fixed.** Waits for a real camera |
| Full-screen ending with your camera, name, title, roses and a hint to bow; the figure of light instead when there's no camera | `src/ui/bow.ts`, `applause()` and `leaveBow()` in `src/main.ts`, `blind` in `src/stage/stage.ts` | **Tried in a browser on 1 January with a drawn figure, mouse and keyboard, and fixed.** Raised arms now make the cheering louder. Waits for a real camera and an ear. Friends' evenings skip it in the code, but none has been played through |
| Heart button for support, top right on the title and after the bow | `src/ui/heart.ts`, `.give` in `style.css`, `support.html` | Written, hidden until a link is set |
| The orchestra gets quieter sooner | `src/conduct/gestures.ts` | In and tested by the test suite, not by hand |
| The chosen piece loads at the title | `docs/project/patches/2-head-start.patch` | **Not applied** |
| Benchmark page and scripts | `docs/project/patches/3-benchmarks.patch` | **Not applied** |

Not yet updated for this work: README, DESIGN.md, decisions.md, tasks.md.

## Open work, in order

**1. Finish the feedback fixes.** Vedansh's wishes, after trying the app:
- A visitor should see at once that there are other pieces and how to choose one.
- The camera window can be moved and resized, and sits top left at first.
- The guide can be hidden, leaving only your own camera, so that you see how much of you is in the picture.
- Is MediaPipe Hands needed? Today the app uses MediaPipe's pose model only: 33 body points, among them the wrists and one point each for
  thumb, index and little finger. Measure first: time per picture with and without hand tracking on a real laptop, and whether beats
  or cut-offs get better. Add it only if they do.
- The ending: the person full screen from their own camera, with name and title, roses falling on them, and a hint to bow or make a
  gesture. The picture is only shown, never kept or sent. People without a camera get an ending that works too.

**New wishes from Vedansh, 1 January,** not started, and not yet placed in this order:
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

**6. The GitHub page.** Description and website field, both under the gear beside **About** on the repository's page:
- Description: *Wave your arms and conduct an orchestra, right in your browser. A revival of Google's 2018 experiment, with real recorded
  instruments, fifteen famous pieces and three halls. Made to spread creativity.*
- Website: `https://semiconductor.vedansh.cv`, once that address opens.

All 41 commits on `main` and `next` were checked on 1 January: every author and committer is Vedansh, with no co-author line and no AI
tool's name in any message. GitHub lists one contributor. Check again before the repository goes public: `git log --all --format='%an %ae %cn %ce%n%B'`.

**7. Going live.** [going-live.md](going-live.md) has every Cloudflare step. Nothing is published before Vedansh says yes. Remind them of the
licence first: free for play and creativity, not for making money. Suggested: PolyForm Noncommercial 1.0.0 for the code and a Creative
Commons non-commercial licence for artwork and text. Don't call it open source.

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

Built, on `main`, and off. `src/count.ts` sends nothing before a visitor's yes after the bow, and every event carries `site: semiconductor.vedansh.cv`.
Checked on the finished build with a made-up key and every request caught. It waits for the public token. It goes into the host's build settings as `POSTHOG_KEY` and `POSTHOG_HOST`, never into the repository.
"Discard client IP data" is already on in that project.

## What only Vedansh can supply

| What | Where it goes |
| --- | --- |
| GitHub Sponsors address | `sponsor` in `site.json`, and `.github/FUNDING.yml` |
| Buy Me a Coffee address, if wanted | `coffee` in `site.json`, and `.github/FUNDING.yml` |
| PostHog public token (`phc_…`) and region address | `POSTHOG_KEY`, `POSTHOG_HOST` at Cloudflare |
| `SITE_URL` = `https://semiconductor.vedansh.cv`, and the domain's record | Cloudflare |
| Whether the contact address takes ideas and partner mail | `lettersOpen` in `site.json` |
| Yes to going live, to the licence, and to a public repository | then `repositoryOpen` in `site.json` |
| A read of the research paper | then `researchOpen` in `site.json` |

## Never checked

A real person on a real camera, a real graphics card, real speakers or anyone's ear, Safari, Firefox, a real phone.
