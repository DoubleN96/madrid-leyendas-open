#!/usr/bin/python3.10
"""design/arte-bruto-interiores/npc_<id>.png (rejilla 3x3: frente/espalda/perfil-izq x quieto/paso/paso) -> site/art/hum_<id>.png (512x192, 8x3 fotogramas de 64).
Columnas: 0 quieto, 1 respiro (1 px más abajo), 2-5 ciclo (pasoA, quieto, pasoB, quieto), 6 acción (= quieto), 7 golpe (destello blanco). Escala común a las 9 poses; pies abajo."""
import sys, glob, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')

def cells(im):
    w, h = im.size
    pad = Image.new('RGB', (w + 2, h + 2), (255, 255, 255)); pad.paste(im, (1, 1))
    for xy in ((0, 0), (w + 1, 0), (0, h + 1), (w + 1, h + 1)): ImageDraw.floodfill(pad, xy, (255, 0, 255), thresh=30)
    a = np.asarray(pad.crop((1, 1, w + 1, h + 1))).astype(int)
    fg = ~((a[..., 0] > 240) & (a[..., 1] < 20) & (a[..., 2] > 240)); fg = ndi.binary_opening(fg, iterations=2)
    lab, n = ndi.label(ndi.binary_dilation(fg, iterations=max(5, w // 150)))
    sz = ndi.sum(fg, lab, range(1, n + 1)); keep = sorted(range(1, n + 1), key=lambda i: -sz[i - 1])[:9]
    if len(keep) < 9: raise SystemExit(f'solo {len(keep)} figuras')
    obj = []
    for i in keep:
        m = ndi.binary_fill_holes(fg & (lab == i)); ys, xs = np.where(m); obj.append(((ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2, ys.min(), ys.max() + 1, xs.min(), xs.max() + 1, m))
    obj.sort(key=lambda o: o[0]); rows = [sorted(obj[r * 3:(r + 1) * 3], key=lambda o: o[1]) for r in range(3)]
    out = []
    for row in rows:
        out.append([Image.fromarray(np.dstack([np.asarray(im), o[6] * 255]).astype('uint8'), 'RGBA').crop((o[4], o[2], o[5], o[3])) for o in row])
    return out

def frame(sp, k, dy=0):
    s = k; sp = sp.resize((max(1, round(sp.width * s)), max(1, round(sp.height * s))), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 60, 2))
    a = np.asarray(sp).copy(); a[..., 3] = np.where(a[..., 3] > 140, 255, 0); sp = Image.fromarray(a, 'RGBA')
    c = Image.new('RGBA', (64, 64), (0, 0, 0, 0)); c.alpha_composite(sp, (32 - sp.width // 2, 62 - sp.height + dy)); return c

def hurt(f):
    a = np.asarray(f).astype(float); a[..., :3] = a[..., :3] * .4 + 255 * .6; a[..., 3] *= .55; return Image.fromarray(a.clip(0, 255).astype('uint8'), 'RGBA')

for f in sorted(glob.glob(f'{R}/design/arte-bruto-interiores/npc_*.png')):
    k = os.path.basename(f)[4:-4]
    if len(sys.argv) > 1 and k not in sys.argv[1:]: continue
    try: rows = cells(Image.open(f).convert('RGB'))
    except SystemExit as e: print(k, 'FALLO', e); continue
    sc = 56 / max(sp.height for r in rows for sp in r)
    sheet = Image.new('RGBA', (512, 192), (0, 0, 0, 0))
    for ri, (q, a, b) in enumerate(rows):
        fq, fa, fb = frame(q, sc), frame(a, sc), frame(b, sc)
        for ci, fr in enumerate([fq, frame(q, sc, 1), fa, fq, fb, fq, fq, hurt(fq)]): sheet.alpha_composite(fr, (ci * 64, ri * 64))
    sheet.save(f'{R}/site/art/hum_{k}.png', optimize=True); print(k, 'ok')
