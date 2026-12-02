#!/usr/bin/env python3
"""design/arte-bruto-interiores/wall_<id>.png -> site/assets/tex/walls/<id>.jpg (512x512, encadenable en horizontal por mezcla con el desplazado media anchura)."""
import sys, glob, os
import numpy as np
from PIL import Image
R = os.path.join(os.path.dirname(__file__), '..', '..')
for f in sorted(glob.glob(f'{R}/design/arte-bruto-interiores/wall_*.png')):
    k = os.path.basename(f)[5:-4]
    if len(sys.argv) > 1 and k not in sys.argv[1:]: continue
    im = Image.open(f).convert('RGB'); w, h = im.size; s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s))
    a = np.asarray(im.resize((560, 512), Image.LANCZOS), np.float32); B = 48; t = (np.arange(B) / B)[None, :, None]   # mezcla solo la costura: los B últimos px se funden con los B primeros
    out = a[:, :560 - B].copy(); out[:, :B] = a[:, :B] * t + a[:, 560 - B:] * (1 - t)
    Image.fromarray(out.clip(0, 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(f'{R}/site/assets/tex/walls/{k}.jpg', quality=88); print(k)
