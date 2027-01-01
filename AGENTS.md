# Working on Semiconductor

The entry point for any agent, or person, who picks this up. Short on purpose: it tells you the whole idea and where the rest is.

**If you're continuing the work, read [docs/project/handoff.md](docs/project/handoff.md) next.** [llms.txt](llms.txt) is the map of every folder.

## The intent

Semiconductor is a web page where you wave your arms and an orchestra of light follows you. It revives Google's 2018 experiment
Semi-Conductor in Vedansh's own way, from nothing. It's judged by one thing: whether a slightly shy first-time visitor ends up
performing. So nobody fails, everything can be skipped, and the applause is always warm. More in [goals](docs/project/goals.md).

## The design technique

- **Everything is drawn from numbers.** No model files. Halls, instruments and players are built in code with three.js, so the page
  is light and the look is one thing. Players are bodies of light, because light can show loudness, section and mood.
- **The orchestra predicts.** A beat is the lowest point of a stroke. Players don't jump to each one: they expect the next and lean
  toward you when the two disagree, as real players do. That hides the delay of a camera.
- **Your own eyes first.** You see the hall as the conductor, with your camera picture beside it to show that you're followed.
- **Plain, warm words,** the look of a printed concert programme, dark wood, brass and cream.

The rules and the table of techniques are in [DESIGN.md](DESIGN.md). What was decided, and turned down, is in
[decisions](docs/project/decisions.md).

## How it runs

Everything runs in the browser, with no server. Camera picture, to body points (MediaPipe pose), to beats, loudness and direction
(`src/conduct/gestures.ts`), to a position in the score (`follower.ts`), to recorded notes (`src/audio`), to the stage (`src/stage`).
`src/main.ts` ties it together. TypeScript, Vite, three.js, Web Audio.

## Why this way, and what could be better

- **The browser's own audio, not WebAssembly or Rust.** Measured: our own code takes about 0.01 ms per picture, and compiled sound
  code only matches what the browser already does. The full results, how to run them again, and nine ranked ideas for contributors
  are in the benchmark page, which waits as `docs/project/patches/3-benchmarks.patch`.
- **Body points, not fingers.** The beat comes from the arms. Whether hand tracking is worth its cost hasn't been measured.
- **Never tested:** a real graphics card, Safari, Firefox, and by ear. Help there is worth more than new features.

## Run, test, release

- Node 22.12 or newer. `npm install`, `npm run dev`. The camera needs `localhost` or `https`.
- `npm test`, `npx tsc --noEmit` and `npm run build` before every push.
- `main` is the only lasting branch. Every push to it goes live by itself, so work on a short branch and bring it in once it's tested.
- `?debug` in the address puts the app's parts on `window.semiconductor`. Others: `?piece=ode&place=stone&way=keys&quality=light`.

## Rules

**Commits**
- Author and committer are the repository's owner, with GitHub's private address. No co-author lines, and no name of an AI tool anywhere
  in a commit. In a fresh clone:
  `git config user.name "Vedansh Tripathi" && git config user.email "92399093+theDeviser@users.noreply.github.com" && git config commit.gpgsign false`
- Switch off your tool's own commit attribution before you start. No other email address goes into a commit or a file.
- Say in a commit what changed for the person using it.

**What may go in**
- No code, artwork or branding from Google's Semi-Conductor, and no code from other orchestra projects.
- Every sound and score needs a licence that allows redistribution. Record it in [CREDITS.md](CREDITS.md) and `src/ui/credits.ts`.
- Camera pictures never leave the browser. Nothing is counted before a visitor's yes, and never a typed name.
- No passwords, private keys, account details, or paths from your own machine.
- No light may flash more than three times a second over a tenth of the screen.

**What waits for Vedansh**
- Anything public: opening the repository, going live, search engines, posts, the licence. Accounts, sign-ins, terms, spending.

**Being honest**
- Say what was checked and how, and what wasn't. [checks.md](docs/project/checks.md) is the record.
- What an AI agent says it felt is a description, never a review.

## When you finish something

Update [tasks.md](docs/project/tasks.md) in the same push. Add decisions to decisions.md and checks to checks.md. If you add, move or
remove a folder or an important file, update [llms.txt](llms.txt). Keep README, DESIGN.md and the help texts true.
