"""Render the Book Flip video: every scene, joined, with a captions file.

    python build.py            # 1080p, 30 frames a second
    python build.py --draft    # 480p, 15 frames a second, for checking
    python build.py S4Globe    # one scene only

Writes build/tennis-racket-theorem.mp4 and build/tennis-racket-theorem.srt.
The voice is the macOS `say` voice in BF_VOICE (default Samantha).
"""
import json
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
BUILD = Path(os.environ.get("BF_BUILD", HERE / "build"))
MANIM = os.environ.get("MANIM", "manim")
SCENES = ["S1Opening", "S2Refresher", "S3RideAlong", "S4Globe", "S5Euler", "S6Leak", "S7Close"]


def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "default=nw=1:nk=1", str(path)],
                         capture_output=True, text=True, check=True)
    return float(out.stdout)


def stamp(t):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def split(text, limit=84):
    """Break a narration block into caption-sized pieces at sentence ends."""
    parts, cur = [], ""
    for word in text.split():
        cur = (cur + " " + word).strip()
        if len(cur) > limit * 0.6 and cur[-1] in ".:?!" or len(cur) > limit:
            parts.append(cur)
            cur = ""
    if cur:
        parts.append(cur)
    return parts


def main():
    args = sys.argv[1:]
    draft = "--draft" in args
    chosen = [a for a in args if not a.startswith("--")] or SCENES
    q, fps = ("l", 15) if draft else ("h", 30)
    media = BUILD / "media"
    env = dict(os.environ, BF_BUILD=str(BUILD))
    (BUILD / "logs").mkdir(parents=True, exist_ok=True)
    jobs = []
    for s in chosen:   # one process a scene, all at once
        log = open(BUILD / "logs" / f"{s}.log", "w")
        jobs.append((s, subprocess.Popen(
            [MANIM, f"-q{q}", "--fps", str(fps), "--media_dir", str(media),
             "--disable_caching", str(HERE / "scenes.py"), s],
            cwd=HERE, env=env, stdout=log, stderr=subprocess.STDOUT)))
    failed = [s for s, p in jobs if p.wait() != 0]
    if failed:
        sys.exit(f"failed: {', '.join(failed)}; see {BUILD / 'logs'}")
    if chosen != SCENES:
        return
    res = "480p15" if draft else "1080p30"
    files = [media / "videos" / "scenes" / res / f"{s}.mp4" for s in SCENES]
    listing = BUILD / "scenes.txt"
    listing.write_text("".join(f"file '{f}'\n" for f in files))
    name = "tennis-racket-theorem" + ("-draft" if draft else "")
    out = BUILD / f"{name}.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0",
                    "-i", str(listing), "-c:v", "copy", "-c:a", "aac", "-b:a", "160k",
                    str(out)], check=True)

    cues, offset = [], 0.0
    for s, f in zip(SCENES, files):
        for t0, t1, text in json.loads((BUILD / "captions" / f"{s}.json").read_text()):
            pieces = split(text)
            total = sum(len(p) for p in pieces)
            t = t0
            for p in pieces:
                d = (t1 - t0) * len(p) / total
                cues.append((offset + t, offset + t + d, p))
                t += d
        offset += duration(f)
    srt = "".join(f"{i}\n{stamp(a)} --> {stamp(b)}\n{text}\n\n"
                  for i, (a, b, text) in enumerate(cues, 1))
    (BUILD / f"{name}.srt").write_text(srt)
    print(f"{out}  {offset / 60:.1f} minutes")


if __name__ == "__main__":
    main()
