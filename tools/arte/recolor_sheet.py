#!/usr/bin/env python3
"""recolor_sheet.py <in.png> <out.png> [--hue DEG] [--sat K] [--val K]
Makes a new cast member out of an existing character sheet by rotating the hue of clothes/props
while protecting skin tones (hue 0-48 deg, medium saturation). The quickest way to get a fresh
`site/art/hum_<id>.png` without calling an image model. Works on hum_ (64px) and mon_ (96px) sheets."""
import argparse, colorsys
from PIL import Image
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst')
ap.add_argument('--hue', type=float, default=0); ap.add_argument('--sat', type=float, default=1); ap.add_argument('--val', type=float, default=1)
a = ap.parse_args()
im = Image.open(a.src).convert('RGBA'); px = im.load()
for y in range(im.height):
    for x in range(im.width):
        r, g, b, al = px[x, y]
        if not al: continue
        h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        skin = (h * 360 <= 48 or h * 360 >= 350) and .12 < s < .7 and v > .3
        if not skin and s > .12: h = (h + a.hue / 360) % 1
        r, g, b = colorsys.hsv_to_rgb(h, min(1, s * a.sat), min(1, v * a.val))
        px[x, y] = (int(r * 255), int(g * 255), int(b * 255), al)
im.save(a.dst)
