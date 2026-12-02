#!/usr/bin/env python3
"""ai2sheet.py — turns an AI-generated chroma-key sprite grid into the game's sheet layout.
human <in.png> <out.png> [frame=64] [height=58]
    in: 4x4 grid on green — rows: front walk x4, back walk x4, side walk x4 (facing right), [idle, breath, wave, surprised]
    out: 8 frames x 3 views (front, back, side-facing-left): 0 idle,1 breath,2-5 walk,6 action,7 hurt(flash)
mon <in.png> <out.png> [frame=96] [height=84]
    in: one creature on green, facing left. out: same 8x3 layout (battle uses view 2), 7 = flash
"""
import sys
from PIL import Image, ImageChops

def key(im):
    """chroma key against the corner colour (green #00FF00 or magenta #FF00FF backgrounds)"""
    im = im.convert('RGBA'); px = im.load(); w, h = im.size
    bg = max([px[2, 2], px[w - 3, 2], px[2, h - 3], px[w - 3, h - 3]], key=lambda c: c[1] if c[1] > c[0] else c[0])
    green = bg[1] > bg[0]
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if green:
                if g > 120 and g - max(r, b) > 50: px[x, y] = (0, 0, 0, 0)
                elif g > max(r, b) + 15: px[x, y] = (r, max(r, b) + 8, b, a)   # despill
            else:
                if r > 120 and b > 120 and min(r, b) - g > 60: px[x, y] = (0, 0, 0, 0)
                elif min(r, b) > g + 25: m = g + 10; px[x, y] = (min(r, max(m, r - 40)), g, min(b, max(m, b - 40)), a)
    for y in range(h):                       # drawn grid lines: rows/columns that are almost fully opaque
        if sum(1 for x in range(0, w, 4) if px[x, y][3]) > w / 4 * .97:
            for x in range(w): px[x, y] = (0, 0, 0, 0)
    for x in range(w):
        if sum(1 for y in range(0, h, 4) if px[x, y][3]) > h / 4 * .97:
            for y in range(h): px[x, y] = (0, 0, 0, 0)
    return im

def runs(proj, gap=3, minlen=12):
    out, start, empty = [], None, 0
    for i, v in enumerate(proj + [0] * (gap + 1)):
        if v: 
            if start is None: start = i
            empty = 0
        elif start is not None:
            empty += 1
            if empty > gap: out.append((start, i - empty + 1)); start = None; empty = 0
    return [r for r in out if r[1] - r[0] >= minlen]

def grid_cells(im):
    """4 rows x 4 figures, found by alpha projections (the AI grid is never exactly even)."""
    a = im.getchannel('A').point(lambda v: 1 if v > 100 else 0); W, H = im.size; px = a.load()
    rowp = [sum(px[x, y] for x in range(0, W, 2)) > 2 for y in range(H)]
    bands = sorted(sorted(runs(rowp, 6, 30), key=lambda r: r[1] - r[0])[-4:])
    if len(bands) < 4: bands = [(H * i // 4, H * (i + 1) // 4) for i in range(4)]   # tall figures touch between rows: fall back to even quarters
    cells = []
    for y0, y1 in bands:
        colp = [sum(px[x, y] for y in range(y0, y1, 2)) > 1 for x in range(W)]
        segs = runs(colp, 4, 10)
        med = sorted(x1 - x0 for x0, x1 in segs)[len(segs) // 2]
        segs = [sg for sg in segs if sg[1] - sg[0] > med * .35][:4]   # drop stray fragments, keep the first four figures
        while len(segs) < 4: segs.append(segs[-1])
        cells.append([im.crop((x0, y0, x1, y1)) for x0, x1 in segs])
    return cells

def fit(cell, scale):
    bb = cell.getbbox()
    if not bb: return None
    c = cell.crop(bb); w, h = c.size
    c = c.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.BOX)
    a = c.getchannel('A').point(lambda v: 255 if v > 110 else 0); c.putalpha(a)
    return c

def place(sprite, F, dy=0):
    f = Image.new('RGBA', (F, F), (0, 0, 0, 0))
    if sprite: f.alpha_composite(sprite, ((F - sprite.width) // 2, F - 2 - sprite.height + dy))
    return f

def flash(f, k=.7):
    w = Image.new('RGBA', f.size, (255, 255, 255, 0)); a = f.getchannel('A').point(lambda v: int(v * k)); w.putalpha(a)
    out = f.copy(); out.alpha_composite(w); return out

def quant(sheet, n=64):
    a = sheet.getchannel('A'); q = sheet.convert('RGB').quantize(n, method=Image.Quantize.MEDIANCUT).convert('RGBA'); q.putalpha(a); return q

def despeckle(sheet, F, keep=.08):
    """drop stray specks per frame (numbers or labels Gemini sometimes draws next to a figure): keep components >= keep * largest"""
    px = sheet.load(); W, H = sheet.size
    for fy in range(0, H, F):
        for fx in range(0, W, F):
            seen, comps = set(), []
            for y in range(fy, fy + F):
                for x in range(fx, fx + F):
                    if px[x, y][3] and (x, y) not in seen:
                        st, c = [(x, y)], []; seen.add((x, y))
                        while st:
                            a, b = st.pop(); c.append((a, b))
                            for dx in (-1, 0, 1):
                                for dy in (-1, 0, 1):
                                    n = (a + dx, b + dy)
                                    if fx <= n[0] < fx + F and fy <= n[1] < fy + F and n not in seen and px[n][3]: seen.add(n); st.append(n)
                        comps.append(c)
            big = max((len(c) for c in comps), default=0)
            for c in comps:
                if len(c) < big * keep:
                    for q in c: px[q] = (0, 0, 0, 0)
    return sheet

def human(src, dst, F=64, H=58):
    im = key(Image.open(src)); cells = grid_cells(im)
    maxh = max((cl.getbbox()[3] - cl.getbbox()[1]) for row in cells for cl in row if cl.getbbox())
    s = H / maxh; S = [[fit(cl, s) for cl in row] for row in cells]
    mirror = lambda x: x.transpose(Image.FLIP_LEFT_RIGHT) if x else x
    views = [
        [S[3][0], S[3][1], *S[0], S[3][2], S[3][3]],                          # front
        [S[1][0], S[1][0], *S[1], S[1][1], S[1][0]],                          # back
        [mirror(S[2][0]), mirror(S[2][0]), *[mirror(x) for x in S[2]], mirror(S[2][1]), mirror(S[2][0])],   # side (left)
    ]
    sheet = Image.new('RGBA', (F * 8, F * 3), (0, 0, 0, 0))
    for v, row in enumerate(views):
        for f, spr in enumerate(row):
            fr = place(spr, F, 1 if f == 1 else 0)
            if f == 7: fr = flash(fr)
            sheet.alpha_composite(fr, (f * F, v * F))
    quant(despeckle(sheet, F)).save(dst)

def mon(src, dst, F=96, H=84):
    """1 figure, or 3 poses in a row (idle, attack, hurt)"""
    im = key(Image.open(src)); W, Hh = im.size; a = im.getchannel('A').point(lambda v: 1 if v > 100 else 0); px = a.load()
    colp = [sum(px[x, y] for y in range(0, Hh, 2)) > 1 for x in range(W)]
    segs = runs(colp, 6, 20)
    if segs: med = sorted(x1 - x0 for x0, x1 in segs)[len(segs) // 2]; segs = [sg for sg in segs if sg[1] - sg[0] > med * .35]
    poses = [im.crop((x0, 0, x1, Hh)) for x0, x1 in segs[:3]] if len(segs) >= 3 else [im.crop((W * i // 3, 0, W * (i + 1) // 3, Hh)) for i in range(3)] if W > Hh * 1.6 else [im]   # touching poses in a wide strip: even thirds
    crops = [p.crop(p.getbbox()) for p in poses]
    s = min(min(H / c.height, (F - 4) / c.width) for c in crops)
    spr = [fit(p, s) for p in poses]
    idle, atk, hurt = (spr + spr + spr)[:3] if len(spr) == 1 else spr
    sheet = Image.new('RGBA', (F * 8, F * 3), (0, 0, 0, 0))
    for v in range(3):
        for f in range(8):
            if f == 6: fr = place(atk, F) if len(spr) > 1 else place(idle, F).transform((F, F), Image.AFFINE, (1, 0, 4, 0, 1, 0))
            elif f == 7: fr = flash(place(hurt, F), .3)
            else: fr = place(idle, F, 1 if f == 1 else 0)
            sheet.alpha_composite(fr, (f * F, v * F))
    quant(sheet, 96).save(dst)

def ppa_clean(src):
    """mandatory clean-up: proper-pixel-art (MIT, github.com/KennethJAllen/proper-pixel-art) recovers the real
    pixel grid and palette of AI output. Runs isolated via uvx from a local clone (PPA_SRC). Opt-in (PPA=1): on the
    Gemini sheets (≈2 px grid, chroma background) it shifted dark greys towards the key colour and broke figure
    segmentation, so the default path is box-downscale + median-cut quantisation below."""
    import os, subprocess, tempfile
    repo = os.environ.get('PPA_SRC', os.path.expanduser('~/refs/proper-pixel-art'))
    if os.environ.get('PPA') != '1' or not os.path.isdir(repo): return src
    out = tempfile.mktemp(suffix='.png')
    r = subprocess.run(['uvx', '--from', repo, 'ppa', src, '-o', out], capture_output=True, text=True)
    if r.returncode != 0 or not os.path.exists(out): return src
    Image.open(out).resize(Image.open(src).size, Image.NEAREST).save(out)   # back to source size: same segmentation thresholds
    return out

if __name__ == '__main__':
    kind, src, dst = sys.argv[1:4]; extra = [int(x) for x in sys.argv[4:]]
    src = ppa_clean(src)
    (human if kind == 'human' else mon)(src, dst, *extra)
