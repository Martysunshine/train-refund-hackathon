"""
Recolour the green hero render into a
white ICE-like livery: light grey-white paint, the thin lime line as a red band.
Green source: git show 49f1a42:public/brand/hero-1440.30e5945c.avif > green.avif
Usage: python3 scripts/ice-livery.py green.avif out.png 9
"""
import colorsys, sys
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
grow = int(sys.argv[3]) if len(sys.argv) > 3 else 7

def ramp(x, a, b):
    return min(max((x - a) / (b - a), 0.0), 1.0)

im = Image.open(src).convert("RGBA")
W, H = im.size
px = list(im.getdata())
N = W * H
w = [0.0] * N       # how much of the green paint a pixel is (0..1)
val = [0.0] * N
stripe = [False] * N
for i, (r, g, b, a) in enumerate(px):
    if a < 3:
        continue
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    h *= 360
    val[i] = v
    if 55 < h < 118 and s > 0.2 and v > 0.36:
        stripe[i] = True
        continue
    wh = min(ramp(h, 108, 125), 1 - ramp(h, 195, 210))
    chroma = (max(r, g, b) - min(r, g, b)) / 255
    # Window frames are blue-grey with almost no colour; paint keeps clear green even in shadow.
    c0, c1 = (0.008, 0.07) if 125 < h < 178 else (0.03, 0.055)
    w[i] = wh * ramp(chroma, c0, c1)

# Soften the paint mask a little so compression blocks do not show as hard patches.
wm = Image.new("L", (W, H))
wm.putdata([round(x * 255) for x in w])
w = [x / 255 for x in wm.filter(ImageFilter.GaussianBlur(2.5)).getdata()]

band = stripe[:]
for i in range(N):
    if stripe[i]:
        for dy in range(1, grow):
            j = i + dy * W
            if j < N and w[j] > 0.5:
                band[j] = True

bv = sorted(val[i] for i in range(N) if w[i] > 0.8)
p3, p50, p97 = bv[int(len(bv) * 0.03)], bv[len(bv) // 2], bv[int(len(bv) * 0.97)]

def shade(v):
    # Shadow grey at the darkest paint, ~88 % white for a typical side panel, near white when lit.
    if v <= p3:
        # Deep shadow stays a dark grey, so it blends into the dark skirt like real shadow on white paint.
        return 0.18 + 0.42 * ramp(v, 0.03, p3)
    if v <= p50:
        return 0.62 + 0.28 * ramp(v, p3, p50)
    return 0.90 + 0.09 * ramp(v, p50, p97)

res = []
for i, (r, g, b, a) in enumerate(px):
    if band[i]:
        k = 0.8 + 0.3 * ramp(val[i], p3, p97)
        res.append((min(255, round(222 * k)), 0, min(255, round(24 * k)), a))
        continue
    k = w[i]
    if k <= 0:
        res.append((r, g, b, a))
        continue
    sh = shade(val[i]) * 255
    tr, tg, tb = sh * 0.985, sh * 0.99, sh
    res.append((round(r + (tr - r) * k), round(g + (tg - g) * k), round(b + (tb - b) * k), a))
o = Image.new("RGBA", (W, H))
o.putdata(res)
o.save(out)
print("p3/p50/p97", round(p3, 3), round(p50, 3), round(p97, 3))
