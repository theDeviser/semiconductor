# Round 1: first visits

Three AI agents, each with a character, a page that was already open, and no word about what it was: a newcomer, someone
impatient, and a viola player. This round is exploratory. No measures were fixed beforehand.

## The failed runs, 30 December 2026

App version: commit `e0ef76f`. The change that calms fast flashes was being written in the same working copy at that
time, so the exact version isn't certain. From the next try on, visitors get a built copy of one commit.

All three saw the first screen and wrote one note about it. Then the program that takes their pictures gave up after 60
seconds each time, because three browsers were drawing the hall at once on a machine without a graphics card. The runs
were stopped. They say something about the first glance, and nothing about conducting.

`failed/v1` is the newcomer, `v2` the impatient one, `v3` the viola player. In each:

- `brief.txt`: the exact prompt. Only the path of the program was shortened, to `./do`.
- `notes.md`: what the agent said out loud.
- `timeline.jsonl`: every command and what the page was doing. `s` is the page's own time in seconds.
- `pics/`: what they saw, saved here as JPEG.

[questions-after.txt](questions-after.txt) would have been shown on leaving. Nobody got that far.

**To change before the next try:** stop the drawing before taking the picture, and run one visitor at a time.
