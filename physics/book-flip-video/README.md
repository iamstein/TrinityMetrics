# The Tennis Racket Theorem: video source

The source for the explainer video that goes with [The Book Flip](../book-flip.qmd).
It is about twelve minutes long, narrated with a macOS voice, and has three
explanations after a refresher on rotation: riding along with the racket, the
globe of spin directions, and Euler's equations.

| File | What it holds |
|---|---|
| `rigid.py` | The racket's point masses and moments of inertia, copied from `book-flip.js`, and the rigid-body simulation |
| `common.py` | Colours, the narration helper, the projection, and the drawing of the racket, the book and the globe |
| `scenes.py` | The seven scenes, with the narration written into them |
| `build.py` | Renders the scenes, joins them, and writes the captions |

## Building

It needs Manim Community 0.19 or later, numpy, ffmpeg, LaTeX and macOS for the
`say` voice.

```sh
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python manim numpy
MANIM=.venv/bin/manim .venv/bin/python build.py --draft   # 480p, for checking
MANIM=.venv/bin/manim .venv/bin/python build.py           # 1080p
```

The video and an `.srt` caption file land in `build/`, which git ignores.
`BF_VOICE` picks another voice; a Premium voice from System Settings,
Accessibility, Spoken Content sounds much better than the default Samantha.
`BF_RATE` sets the words per minute (172).

Each `with self.voice(...)` block in `scenes.py` holds one piece of narration,
and the animations inside it are timed to it, so editing the words re-times the
scene on the next build.
