# Tutti

An orchestra that follows your hands. Stand in front of a camera, raise your arms, and
conduct musicians made of light. They follow your speed, your size and where you reach.
Afterwards they stand, the audience throws roses, and you can watch yourself back.

## Try it

You need [Node.js](https://nodejs.org) 22 or newer and Chrome, Edge or Safari on a laptop.

```
git clone https://github.com/theDeviser/semiconductor.git
cd semiconductor
npm install
npm run dev
```

Open the address it prints (usually http://localhost:5173). The camera only works on
`localhost` or an `https` address. That is a browser rule.

## What's here

- **Thirteen pieces**, from Beethoven's Fifth to the Mountain King, cut to two to four minutes.
- **Three places**: a modern wooden hall, a golden hall inspired by the Musikverein in Vienna,
  and an open-air stone theatre at night inspired by Epidaurus. Each has its own light and echo.
  They're inspired by those places, not copies of them.
- **Four sizes of orchestra**, from one player to a part up to a full symphony, and any key
  within six semitones. Both can change while the music plays.
- **Camera, mouse, touch or keyboard.** A short practice teaches the gestures.

| Gesture | What it does |
| --- | --- |
| Up and down | Beats time. The lowest point is the beat |
| Bigger or smaller, higher or lower | Louder or softer |
| Reach or lean to one side | Brings that section forward |
| Keep still | They slow down and wait for you. Held notes last as long as you like |
| Hands together | Ends a held note |

Keyboard: space beats time, up and down change loudness, left and right pick a side, Esc stops.

## Privacy

Camera pictures are read in the browser and thrown away. Nothing is uploaded, and the page's
security policy blocks every connection to other servers, including the usage reports that the
body tracking library would otherwise send to Google. Your name is kept in the browser's own storage.

## For developers

`npm test` runs the conducting tests, `npm run build` makes a static site in `dist/`.
Handy address options: `?piece=carmen&place=stone&size=3&key=-2&way=pointer&quality=light`.
`dev/stage.html` shows the stage by itself. Read [DESIGN.md](DESIGN.md) before changing how it
looks or feels, [tools/README.md](tools/README.md) to rebuild sounds and scores, and
[CREDITS.md](CREDITS.md) for where everything came from.
