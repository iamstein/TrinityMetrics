"""Banner for the Magician-to-Fool post: the seven cards in post order on a
circuit-board ground, each labelled with its number in binary. The Ace of
Cups, the one card from outside the major arcana, is the first of its suit,
so it shares 00001 with the Magician."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

post = Path(sys.argv[1])
out = Path(sys.argv[2])

cards = [
    ("01-magician.jpg", 1, ""),
    ("12-hanged-man.jpg", 12, ""),
    ("13-death.jpg", 13, ""),
    ("15-devil.jpg", 15, ""),
    ("14-temperance.jpg", 14, ""),
    ("cups-01-ace.jpg", 1, "CUPS"),
    ("00-fool.jpg", 0, ""),
]

S = 2  # draw at 2x, then downsample for clean lines
CH = 420 * S          # card height
CW = 240 * S          # card width
GAP = 40 * S
MX = 70 * S
TOP = 56 * S
W = MX * 2 + CW * 7 + GAP * 6
H = TOP + CH + 110 * S

BG = (12, 17, 30)
GRID = (22, 31, 52)
TRACE = (64, 200, 220)
TRACE_DIM = (36, 98, 118)
TEXT = (226, 232, 240)

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)

# faint grid
step = 28 * S
for x in range(0, W, step):
    d.line([(x, 0), (x, H)], fill=GRID, width=1)
for y in range(0, H, step):
    d.line([(0, y), (W, y)], fill=GRID, width=1)

# circuit layer, drawn separately so it can glow
trace = Image.new("RGB", (W, H), (0, 0, 0))
t = ImageDraw.Draw(trace)
lw = 3 * S


def via(draw, x, y, r=7 * S, color=TRACE):
    draw.ellipse([x - r, y - r, x + r, y + r], outline=color, width=lw)


xs = [MX + i * (CW + GAP) for i in range(7)]
mid = TOP + CH // 2
bus = TOP + CH + 26 * S          # trace under the cards
ret = H - 22 * S                 # return trace along the bottom

# links between neighbouring cards, jogging up and down like PCB routing
for i in range(6):
    x0 = xs[i] + CW
    x1 = xs[i + 1]
    y0 = mid + (-1) ** i * 60 * S
    y1 = mid - (-1) ** i * 60 * S
    xm = (x0 + x1) // 2
    t.line([(x0, y0), (xm, y0), (xm, y1), (x1, y1)], fill=TRACE, width=lw, joint="curve")
    via(t, xm, y0, 5 * S)
    via(t, xm, y1, 5 * S)

# the Fool is zero: a trace runs from the Fool back round to the Magician
xf = xs[6] + CW
xl = xs[0]
t.line([(xf, mid), (xf + 34 * S, mid), (xf + 34 * S, ret), (xl - 34 * S, ret),
        (xl - 34 * S, mid), (xl, mid)], fill=TRACE_DIM, width=lw, joint="curve")
via(t, xf + 34 * S, ret, 6 * S, TRACE_DIM)
via(t, xl - 34 * S, ret, 6 * S, TRACE_DIM)

# short stubs from each card down to its label, with a pad
for x in xs:
    cx = x + CW // 2
    t.line([(cx, TOP + CH), (cx, bus)], fill=TRACE_DIM, width=lw)
    via(t, cx, bus, 6 * S, TRACE_DIM)

glow = trace.filter(ImageFilter.GaussianBlur(10 * S))
from PIL import ImageChops
img = ImageChops.add(img, glow.point(lambda v: int(v * 0.7)))
img = ImageChops.lighter(img, trace)
d = ImageDraw.Draw(img)

# cards, with a soft cyan halo behind each
halo = Image.new("RGB", (W, H), (0, 0, 0))
h = ImageDraw.Draw(halo)
for x in xs:
    h.rectangle([x - 4 * S, TOP - 4 * S, x + CW + 4 * S, TOP + CH + 4 * S], fill=(30, 110, 130))
img = ImageChops.add(img, halo.filter(ImageFilter.GaussianBlur(16 * S)))

for (fname, _, _), x in zip(cards, xs):
    c = Image.open(post / "cards" / fname).convert("RGB")
    c = c.resize((CW, CH), Image.LANCZOS)
    img.paste(c, (x, TOP))
d = ImageDraw.Draw(img)
for x in xs:
    d.rectangle([x, TOP, x + CW - 1, TOP + CH - 1], outline=TRACE, width=2 * S)

# labels: number in binary
mono = ImageFont.truetype("/System/Library/Fonts/Menlo.ttc", 26 * S)
mono_small = ImageFont.truetype("/System/Library/Fonts/Menlo.ttc", 15 * S)
for (_, n, name), x in zip(cards, xs):
    cx = x + CW // 2
    b = format(n, "05b")
    d.text((cx, bus + 34 * S), b, font=mono, fill=TRACE, anchor="mm")

img = img.resize((W // S, H // S), Image.LANCZOS)
img.save(out, quality=90, optimize=True)
print(out, img.size)
