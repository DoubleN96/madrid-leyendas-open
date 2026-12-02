#!/usr/bin/env python3
"""audio-src/<id>.wav (or $MUSIC_RAW) (Flow Music / Lyria 3.5) -> site/music/<id>.ogg: bucle en compases enteros (<= CAP s) con costura en fundido cruzado, -16 LUFS, Opus 64k.
Usa las funciones de tools/make_music.py. Uso: build_music.py [ids...]"""
import json, sys, os
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import make_music as mm
mm.OUT = Path(__file__).resolve().parent.parent.parent / 'site' / 'music'
RAW = Path(os.environ.get('MUSIC_RAW') or Path(__file__).resolve().parent.parent.parent / 'audio-src'); SR = mm.SR; CAP = 100.0
T = {t['id']: t for t in json.load(open(Path(__file__).parent / 'music_tracks.json'))}
for k in (sys.argv[1:] or T):
    t = T[k]; wav = str(RAW / f'{k}.wav'); x = mm.load(wav)
    if t['loop']:
        s, e = mm.loop_points(wav, t['bpm']); bar = 240.0 / t['bpm']; e = s + min(int((e - s) // bar), int(CAP // bar)) * bar
        pcm = mm.make_loop(x, s, e); print(k, 'bucle', round(s, 2), round(e, 2), round(e - s, 1), 's')
    else:   # jingle: del primer sonido a ~24 s con fundido
        loud = np.nonzero(np.abs(x).max(1) > 10 ** (-45 / 20))[0]; i = loud[0]; pcm = x[i:i + 24 * SR].copy(); n = int(3 * SR); pcm[-n:] *= np.linspace(1, 0, n, dtype=np.float32)[:, None]
        m = int(.03 * SR); pcm[:m] *= np.linspace(0, 1, m, dtype=np.float32)[:, None]; print(k, 'jingle', round(len(pcm) / SR, 1))
    mm.render(k, pcm)
