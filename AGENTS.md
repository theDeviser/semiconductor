# Working on Semiconductor

Instructions for any agent, or person, who picks this project up. [llms.txt](llms.txt) is the map of
the repository. This file is how to work in it.

## What it is

Semiconductor is a web page where you raise your hands and an orchestra follows you. It revives Google's
2018 experiment Semi-Conductor in Vedansh's own way. It's judged by one thing: whether a slightly shy
first-time visitor ends up performing. Everything runs in the browser, with no server.

## Before you change anything

1. Read [docs/project/goals.md](docs/project/goals.md), then [docs/project/tasks.md](docs/project/tasks.md).
2. Check [docs/project/decisions.md](docs/project/decisions.md) before reopening a question. Many were settled,
   with reasons.
3. For how it looks and feels, read [DESIGN.md](DESIGN.md) and keep its table of techniques true.

## Run, test, release

- `npm install`, then `npm run dev`. Node 22.12 or newer.
- `npm test`, then `npm run build`, before every push.
- Work on `next`. Merge to `main` in tested batches. `main` is what goes live, on every push, once a host is
  connected.
- A machine without a graphics card draws a few frames a second. Don't judge smoothness on one.

## Rules

**Commits**
- Author and committer are the repository's owner, with GitHub's private address and no co-author lines.
  In a fresh clone:
  `git config user.name "Vedansh Tripathi" && git config user.email "92399093+theDeviser@users.noreply.github.com" && git config commit.gpgsign false`
- No other email address goes into a commit or a file.
- Say in a commit what changed for the person using it.

**What may go in**
- No code, artwork or branding from Google's Semi-Conductor, and no code from other orchestra projects.
- Every sound and score needs a licence that allows redistribution. Record it in [CREDITS.md](CREDITS.md) in the
  same commit, and keep `src/ui/credits.ts` in step.
- Camera frames never leave the browser. Don't add uploads, analytics or remote models.
- No passwords, private addresses, account details or paths from your own machine.

**What waits for Vedansh**
- Anything public: opening the repository, letting search engines in, posts, the research paper and the name
  on it.
- Accounts, sign-ins, terms, spending, and the repository's settings.
- A new feature, or a change to the design, that isn't in the task list. Fixing plain confusion is fine.

**Being honest**
- Say what was checked and how, and what wasn't. [docs/project/checks.md](docs/project/checks.md) is the record.
- What an AI agent says it felt is a description, not proof of a feeling. Never use it as a review.
- Write for people: plain words, short sentences, the name Semiconductor.

## When you finish something

Update [docs/project/tasks.md](docs/project/tasks.md) in the same push. It's the only task list. If you
decided something, add a line to the decisions. If you checked something, add it to the checks. If you
add, move or remove a folder or an important file, update [llms.txt](llms.txt).
