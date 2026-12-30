# Working in this repository

- Commits are authored and committed as Vedansh Tripathi with GitHub's private address
  (`92399093+theDeviser@users.noreply.github.com`). Never commit as Claude, never add a
  Claude `Co-Authored-By` line, and never use a work email. In a fresh clone run:
  `git config user.name "Vedansh Tripathi" && git config user.email "92399093+theDeviser@users.noreply.github.com" && git config commit.gpgsign false`
- No code, artwork or branding from Google's Semi-Conductor, and no code from other
  orchestra projects. Everything here is our own.
- Every sound and score needs a licence that allows redistribution. Record it in CREDITS.md
  in the same commit that adds the file.
- Camera frames never leave the browser. Don't add uploads, analytics or remote models.
- Read DESIGN.md before changing how it looks or feels, and keep its table of techniques true.
- `main` is what goes live, so every push to it must build and work.
- `npm test`, then `npm run build`, before pushing.
