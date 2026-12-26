# Nothing Due Today

Run the commands below from this directory. The Python session uses FFmpeg from the system path for MP3 encoding. The music is already rendered in `public/music`, so the game itself needs none of these tools.

```sh
uv venv --python 3.12
uv pip install -r requirements.txt
.venv/bin/python fetch.py
.venv/bin/python score.py
.venv/bin/python check.py
```

The fetch step checks each entry in the manifest’s `samples` table against its pinned SHA-256. This includes the three CC0 files named `jazzLicense`, `vcslLicense` and `vscoLicense`. Source files stay in the ignored `samples` folder. The cue sheet in [score.py](score.py) uses MIDI pitches and sixteenth-note positions. [band.py](band.py) plays each part, applies reverb and handles loop-aware mixing. The main theme is an eight-bar 118 BPM funk groove in E Dorian. A brief borrowed C major seventh sets up the altered dominant. The win fanfare changes the opening figure to E major. The losing trombone slides nearly a fourth flat.

To render an individual cue, pass `loop`, `win`, `lose`, `fill` or `hit` to `score.py`. Set `SCORE_OUT` to render or check a different directory. See [audio credits](../../AUDIO.md) for the recording sources.
