#!/usr/bin/env python3
"""design/arte-bruto-interiores/bd_<id>.png -> site/art/bd_<id>.jpg (16:9, 1280x720, JPEG q86)."""
import sys, glob, os
from PIL import Image
R = os.path.join(os.path.dirname(__file__), '..', '..')
for f in sorted(glob.glob(f'{R}/design/arte-bruto-interiores/bd_*.png')):
    k = os.path.basename(f)[3:-4]
    if len(sys.argv) > 1 and k not in sys.argv[1:]: continue
    im = Image.open(f).convert('RGB'); w, h = im.size; nh = round(w * 9 / 16)
    if nh <= h: y = (h - nh) // 2; im = im.crop((0, y, w, y + nh))
    im.resize((1280, 720), Image.LANCZOS).save(f'{R}/site/art/bd_{k}.jpg', quality=86, optimize=True); print(k)
