# Rebuilding the assets

The finished files are in `public/`. You only need this to change them. Python 3.11 or newer with
numpy, plus ffmpeg.

- `build_samples.py VSCO_DIR SFZ_DIR VCSL_DIR [instrument ...]` trims, tunes, loops and packs the
  recordings. VSCO_DIR and VCSL_DIR are clones of the two libraries in CREDITS.md. SFZ_DIR is the
  `SFZ` branch of VSCO 2 CE, which holds the key maps.
- `build_scores.py SOURCE_DIR` turns MusicXML and MIDI editions into the JSON in `public/scores`.
  `scorelib.py` has the readers.
- `build_pose_model.py PACKAGE_DIR` packs the pose model from the npm package `@mediapipe/pose`
  into the file that MediaPipe Tasks reads.
- `build_notes_font.py bravura.otf` cuts the music font for the score view down to the signs it uses.
  The font is in the npm package `@vexflow-fonts/bravura`.

`songs.py` holds the two songs arranged for this project, Auld Lang Syne and Happy Birthday, as readable music in code. Run it alone
to rebuild them.
