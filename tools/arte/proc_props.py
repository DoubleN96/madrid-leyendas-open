#!/usr/bin/python3.10
"""design/arte-bruto-interiores/props_<mapa>.png (hoja 2x2 sobre blanco) -> site/assets/tex/props/<mapa>_<0..3>.png (256x256, bajo-centro, alfa).
Cada objeto = componente conexa grande tras quitar el blanco del borde; se ordenan por (fila, columna)."""
import sys, glob, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
for f in sorted(glob.glob(f'{R}/design/arte-bruto-interiores/props_*.png')):
    k = os.path.basename(f)[6:-4]
    if len(sys.argv) > 1 and k not in sys.argv[1:]: continue
    im = Image.open(f).convert('RGB'); w, h = im.size
    pad = Image.new('RGB', (w + 2, h + 2), (255, 255, 255)); pad.paste(im, (1, 1))
    for xy in ((0, 0), (w + 1, 0), (0, h + 1), (w + 1, h + 1)): ImageDraw.floodfill(pad, xy, (255, 0, 255), thresh=30)
    a = np.asarray(pad.crop((1, 1, w + 1, h + 1))).astype(int)
    fg = ~((a[..., 0] > 240) & (a[..., 1] < 20) & (a[..., 2] > 240)); fg = ndi.binary_opening(fg, iterations=2)
    # une trozos cercanos de un mismo objeto (dilatación solo para etiquetar)
    lab, n = ndi.label(ndi.binary_dilation(fg, iterations=max(6, w // 120)))
    sz = ndi.sum(fg, lab, range(1, n + 1)); keep = sorted([i + 1 for i, s in enumerate(sz) if s > fg.sum() * 0.03], key=lambda i: -sz[i - 1])[:4]
    objs = []
    for i in keep:
        m = fg & (lab == i); ys, xs = np.where(m); objs.append((ys.min(), xs.min(), ys.max() + 1, xs.max() + 1, m))
    objs.sort(key=lambda o: (round((o[0] + o[2]) / 2 / (h / 2)), (o[1] + o[3]) / 2))   # fila (arriba/abajo), luego columna
    for j, (y0, x0, y1, x1, m) in enumerate(objs):
        m = ndi.binary_fill_holes(m); rgba = np.dstack([np.asarray(im), m * 255]).astype('uint8'); sp = Image.fromarray(rgba, 'RGBA').crop((x0, y0, x1, y1))
        s = min(240 / sp.width, 240 / sp.height); sp = sp.resize((max(1, round(sp.width * s)), max(1, round(sp.height * s))), Image.LANCZOS)
        c = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); c.paste(sp, ((256 - sp.width) // 2, 254 - sp.height), sp); c.save(f'{R}/site/assets/tex/props/{k}_{j}.png', optimize=True)
    print(k, len(objs), 'objetos')
