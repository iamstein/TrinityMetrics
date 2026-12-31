#!/usr/bin/env -S uv run --quiet --script
# /// script
# requires-python = ">=3.11,<3.13"
# dependencies = ["kokoro-onnx", "soundfile", "websocket-client", "numpy"]
# ///
"""Make the explainer video for the mind-reading book, "Inka Knows Who".

    _scripts/build-mind-reader-video.py            the video and its poster
    _scripts/build-mind-reader-video.py --stills   a few frames, to look over

The pictures come from _scripts/mind-reader-video.html, which draws them with
the book's own art. The voice is Kokoro, an open speech model that runs on this
computer (about 350 MB, downloaded once to ~/.cache/mind-reader-video). Needs
uv, ffmpeg and Google Chrome.
"""
import base64, json, subprocess, sys, tempfile, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf
import websocket

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "math-with-kids/computer-games"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
CACHE = Path.home() / ".cache/mind-reader-video"
MODEL = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
FPS, RATE, BROWSERS = 30, 24000, 5

# id, the words on the screen, the words to say if they differ, and the pause
# after. A "|" is a short stop for breath.
LINES = [
    ("hello", "This is Inka. She can read your mind!", None, 0.9),
    ("pick", "Pick one friend, and keep it a secret. Let's pick Fuzz.", None, 1.0),
    ("rocket", "Which rocket is Fuzz on? The red one! Tap it, or turn to the page on its nose: page 4.",
     "Which rocket is Fuzz on? The red one! Tap it, or turn to the page on its nose. Page four.", 1.2),
    ("moved", "Splash! They all moved. Find Fuzz again. Now it's on the purple submarine, so go to page 38.",
     "Splash! They all moved. Find Fuzz again. Now it's on the purple submarine, so go to page thirty-eight.", 0.9),
    ("hmm", "Let me think...", "Let me think.", 1.1),
    ("reveal", "It is Fuzz! Inka got it right!", "It is Fuzz! | Inka got it right!", 1.2),
    ("all", "It works for all 36 friends. And you can put in your own pictures, too.",
     "It works for all thirty-six friends. And you can put in your own pictures, too.", 1.0),
    ("print", "To make a paper book, print the booklet on both sides, flipped on the short edge.", None, 1.0),
    ("fold", "Fold the stack down the middle, staple the fold, and you have a book.", None, 1.4),
    ("stop", "Do you want Inka to stay a mystery? Then stop here! The secret comes next.", None, 1.6),
    ("six", "There are 36 friends. When you pick a rocket, only 6 are left.",
     "There are thirty-six friends. When you pick a rocket, only six are left.", 0.9),
    ("split", "On the next page, those 6 friends are on 6 different submarines.",
     "On the next page, those six friends are on six different submarines.", 1.0),
    ("one", "So when you pick a submarine, only 1 friend is left.",
     "So when you pick a submarine, only one friend is left.", 1.2),
    ("table", "6 rockets, and 6 submarines for each. 6\u00a0×\u00a06\u00a0=\u00a036, so every friend gets its own page.",
     "Six rockets, and six submarines for each. Six times six is thirty-six, so every friend gets its own page.", 1.3),
    ("bye", "Now go trick a friend!", None, 2.6),
]


def voice():
    """Say every line. Returns {id: samples}."""
    from kokoro_onnx import Kokoro
    CACHE.mkdir(parents=True, exist_ok=True)
    for name in ("kokoro-v1.0.onnx", "voices-v1.0.bin"):
        if not (CACHE / name).exists():
            print("downloading", name)
            urllib.request.urlretrieve(MODEL + name, CACHE / (name + ".part"))
            (CACHE / (name + ".part")).rename(CACHE / name)
    speaker = Kokoro(str(CACHE / "kokoro-v1.0.onnx"), str(CACHE / "voices-v1.0.bin"))

    def say(words):
        # Left alone, the voice says "ink-AH".
        sounds = speaker.tokenizer.phonemize(words, "en-us").replace("ɪŋkˈɑː", "ˈɪŋkə")
        a, rate = speaker.create(sounds, voice="af_heart", speed=0.9, lang="en-us", is_phonemes=True)
        assert rate == RATE
        loud = np.where(np.abs(a) > 0.01)[0]
        a = a[max(0, loud[0] - 700): loud[-1] + 2400]
        return a * (0.6 / np.abs(a).max())

    out = {}
    for name, cap, words, _ in LINES:
        parts = [say(p.strip()) for p in (words or cap).split("|")]
        gap = np.zeros(int(0.12 * RATE))
        out[name] = np.concatenate([x for p in parts for x in (p, gap)][:-1])
    return out


def timeline(spoken):
    t, lines = 1.2, []
    for name, cap, _, pause in LINES:
        e = t + len(spoken[name]) / RATE
        lines.append({"id": name, "s": round(t, 3), "e": round(e, 3), "cap": cap})
        t = e + pause
    return {"lines": lines, "end": round(t, 3)}


def soundtrack(spoken, times, path):
    """The voice, with small sounds made here: pops, swishes, a splash, chimes."""
    mix = np.zeros(int((times["end"] + 1) * RATE))
    rng = np.random.default_rng(36)
    S = {x["id"]: x["s"] for x in times["lines"]}

    def put(a, t, loud=1.0):
        i = int(t * RATE)
        mix[i:i + len(a)] += a[:len(mix) - i] * loud

    def secs(d):
        return np.arange(int(d * RATE)) / RATE

    def pop(f=520):
        t = secs(0.13)
        return np.sin(2 * np.pi * (f * t + 1400 * t * t)) * np.exp(-t * 34)

    def bell(f, d=1.1):
        t = secs(d)
        return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2.01 * f * t) + 0.12 * np.sin(2 * np.pi * 3.98 * f * t)) * np.exp(-t * 4.2) * np.minimum(1, t * 200)

    def hiss(d, smooth, rise=0.35):
        t = secs(d)
        n = np.convolve(rng.standard_normal(len(t)), np.ones(smooth) / smooth, "same")
        shape = np.where(t < rise * d, t / (rise * d), 1 - (t - rise * d) / (d * (1 - rise)))
        return n / np.abs(n).max() * shape ** 1.6

    def chimes(t, notes, step=0.1, loud=0.13):
        for i, f in enumerate(notes):
            put(bell(f), t + i * step, loud)

    HAPPY = (523.25, 659.25, 783.99, 1046.5)
    chimes(0.25, (783.99, 1046.5), 0.14, 0.09)
    put(pop(), S["pick"] + 2.5, 0.25)
    put(pop(700), S["rocket"] + 2.75, 0.3)
    put(hiss(0.55, 5), S["moved"] - 0.5, 0.13)
    put(hiss(0.9, 14, 0.08), S["moved"], 0.24)
    for i in range(3):
        put(pop(380 + 90 * i), S["hmm"] - 0.1 + i * 0.25, 0.16)
    chimes(S["reveal"] - 0.2, HAPPY)
    for i in range(6):
        put(pop(430 + 60 * i), S["all"] + 2.95 + i * 0.17, 0.18)
    for i in range(12):
        put(hiss(0.3, 4), S["print"] + 0.3 + i * 0.36, 0.045)
    for d in (2.0, 2.45, 3.0, 3.9):
        put(pop(620), S["print"] + d, 0.13)
    put(hiss(0.8, 6), S["fold"] + 0.45, 0.11)
    for d in (1.75, 2.1):
        put(pop(200), S["fold"] + d, 0.4)
        put(hiss(0.05, 2, 0.1), S["fold"] + d, 0.16)
    chimes(S["fold"] + 2.9, (783.99, 1046.5), 0.09, 0.08)
    put(pop(300), S["stop"] + 1.9, 0.35)
    put(pop(), S["six"] + 2.5, 0.25)
    put(hiss(1.1, 9), S["split"] + 0.1, 0.13)
    put(pop(700), S["one"] + 1.05, 0.3)
    put(hiss(1.0, 9), S["table"] - 0.45, 0.13)
    chimes(S["table"] + 3.2, HAPPY[:3], 0.09, 0.09)
    chimes(S["bye"] + 0.1, HAPPY, 0.1, 0.1)
    for name, a in spoken.items():
        put(a, S[name])
    sf.write(path, np.clip(mix * 0.95, -1, 1), RATE)


class Browser:
    """One headless Chrome with the drawing page open. The stage is 1920 by
    1080, and its pictures come out at 1280 by 720."""

    def __init__(self, times):
        self.dir = tempfile.TemporaryDirectory()
        page = (ROOT / "_scripts/mind-reader-video.html").as_uri()
        self.proc = subprocess.Popen(
            [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=1920,1080",
             "--no-first-run", f"--user-data-dir={self.dir.name}", "--remote-debugging-port=0", page],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        port, wait = Path(self.dir.name) / "DevToolsActivePort", time.time() + 20
        while not (port.exists() and "\n" in port.read_text()):
            if time.time() > wait:
                raise RuntimeError("Chrome did not start")
            time.sleep(0.05)
        base = f"http://127.0.0.1:{port.read_text().split()[0]}/json"
        tab = next(x for x in json.load(urllib.request.urlopen(base)) if x["type"] == "page")
        self.ws, self.n = websocket.create_connection(tab["webSocketDebuggerUrl"], suppress_origin=True), 0
        self.call("Emulation.setDeviceMetricsOverride", width=1920, height=1080, deviceScaleFactor=2 / 3, mobile=False)
        while not self.run("document.readyState === 'complete' && typeof start === 'function'"):
            time.sleep(0.05)
        self.run(f"start({json.dumps(times)})")

    def call(self, method, **params):
        self.n += 1
        self.ws.send(json.dumps({"id": self.n, "method": method, "params": params}))
        while True:
            got = json.loads(self.ws.recv())
            if got.get("id") == self.n:
                if "error" in got:
                    raise RuntimeError(got["error"])
                return got["result"]

    def run(self, code):
        got = self.call("Runtime.evaluate", expression=code, awaitPromise=True, returnByValue=True)
        if "exceptionDetails" in got:
            raise RuntimeError(got["exceptionDetails"]["exception"].get("description"))
        return got["result"].get("value")

    def shoot(self, t, path):
        self.run(f"frame({t:.4f})")
        shot = self.call("Page.captureScreenshot", format="jpeg", quality=95)
        Path(path).write_bytes(base64.b64decode(shot["data"]))

    def close(self):
        self.ws.close()
        self.proc.terminate()
        self.proc.wait()
        time.sleep(0.2)
        try:
            self.dir.cleanup()
        except OSError:
            pass


def draw(times, moments, folder):
    """Take a picture at each moment, sharing the work between browsers."""
    jobs = list(enumerate(moments))

    def work(k):
        b = Browser(times)
        try:
            for i, t in jobs[k::BROWSERS]:
                b.shoot(t, folder / f"{i:05d}.jpg")
        finally:
            b.close()

    with ThreadPoolExecutor(BROWSERS) as ex:
        list(ex.map(work, range(BROWSERS)))


def main():
    work = CACHE / "work"
    work.mkdir(parents=True, exist_ok=True)
    spoken = voice()
    times = timeline(spoken)
    (work / "times.json").write_text(json.dumps(times, indent=1))
    soundtrack(spoken, times, work / "sound.wav")
    print("length", times["end"], "seconds")

    if "--stills" in sys.argv:
        folder = work / "stills"
        folder.mkdir(exist_ok=True)
        for old in folder.glob("*.jpg"):
            old.unlink()
        moments = [t for x in times["lines"] for t in (x["s"] + 0.15, (x["s"] + x["e"]) / 2, x["e"] + 0.1)]
        draw(times, moments, folder)
        print("stills in", folder)
        return

    with tempfile.TemporaryDirectory() as tmp:
        frames = Path(tmp)
        draw(times, [i / FPS for i in range(int(times["end"] * FPS))], frames)
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-framerate", str(FPS), "-i", frames / "%05d.jpg", "-i", work / "sound.wav",
             "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "128k",
             "-vf", "scale=in_range=pc:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-tune", "animation",
             "-movflags", "+faststart", "-map_metadata", "-1", "-t", str(times["end"]), OUT / "mind-reader-video.mp4"], check=True)
        poster = next(x for x in times["lines"] if x["id"] == "hello")["e"] + 0.3
        (frames / "poster").mkdir()
        b = Browser(times)
        b.shoot(poster, frames / "poster/p.jpg")
        b.close()
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", frames / "poster/p.jpg", "-q:v", "4",
                        "-map_metadata", "-1", OUT / "mind-reader-video.jpg"], check=True)
    print("wrote", OUT / "mind-reader-video.mp4")


main()
