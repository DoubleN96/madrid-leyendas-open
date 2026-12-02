#!/usr/bin/env python3
"""Raw Lyria wavs (audio-src/) -> loop-ready game music (site/music/*.ogg, Opus 64k, -16 LUFS).
Loop = whole bars from first onset to before the ending cadence, with the audio that follows the
loop end crossfaded into the loop start (seamless seam). Victory = one-shot from its final cadence."""
import json, subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'audio-src', ROOT / 'site' / 'music'
XF = 1.0  # crossfade seconds
# name: (source wav, requested BPM)
TRACKS = {'title': ('title', 112), 'overworld': ('overworld', 104), 'town': ('town', 88),
          'battle': ('battle', 152), 'gym': ('gym', 160), 'villain': ('villain_v2', 96),
          'champion': ('champion', 148), 'sad': ('sad', 68)}
VICTORY_FROM = 51.8  # the 61 s clip's final fanfare phrase starts here (RMS jump after a dip)

def env(wav, hop=0.05, sr=8000):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', wav, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32); n = int(hop * sr)
    frames = x[:len(x) // n * n].reshape(-1, n)
    return 20 * np.log10(np.sqrt((frames ** 2).mean(1)) + 1e-9), hop

def loop_points(wav, bpm):
    db, hop = env(wav)
    loud = db > db.max() - 30
    s = np.argmax(loud) * hop
    med = np.median(db[loud])
    last = (len(db) - 1 - np.argmax((db > med - 6)[::-1])) * hop  # where the final decay starts
    bar = 240.0 / bpm
    limit = last - 3.0 - XF  # stay clear of the closing cadence/ritardando
    n = int((limit - s) // bar)
    if n < 4: sys.exit(f'{wav}: too short for a loop')
    return round(s, 3), round(s + n * bar, 3)

SR = 48000

def load(wav):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', wav, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2)

def ff(pcm, af, out=None):
    """Run float stereo PCM through ffmpeg filter `af`; return stderr, or encode to `out`."""
    args = ['ffmpeg', '-hide_banner', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', af]
    args += ['-c:a', 'libopus', '-b:a', '64k', '-vbr', 'on', str(out)] if out else ['-f', 'null', '-']
    return subprocess.run(args, input=pcm.astype(np.float32).tobytes(), capture_output=True, check=True).stderr.decode()

def render(name, pcm):
    r = ff(pcm, 'loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json')
    m = json.loads(r[r.rindex('{'):r.rindex('}') + 1])
    ln = (f"loudnorm=I=-16:TP=-1.5:LRA=11:linear=true:measured_I={m['input_i']}:measured_TP={m['input_tp']}"
          f":measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']},aresample={SR}")
    ff(pcm, ln, OUT / f'{name}.ogg')

def make_loop(x, s, e):
    """Bars [s,e) with the audio right after e crossfaded (equal-power) into the loop start."""
    i, j, n = int(s * SR), int(e * SR), int(XF * SR)
    body = x[i:j].copy()
    t = np.linspace(0, np.pi / 2, n, dtype=np.float32)[:, None]
    body[:n] = body[:n] * np.sin(t) + x[j:j + n] * np.cos(t)
    return body

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    info = {}
    for name, (src, bpm) in TRACKS.items():
        wav = str(SRC / f'{src}.wav')
        s, e = loop_points(wav, bpm)
        render(name, make_loop(load(wav), s, e))
        info[name] = dict(src=src, bpm=bpm, loop_start=s, loop_end=e, length=round(e - s, 2))
    v = load(str(SRC / 'victory.wav'))[int(VICTORY_FROM * SR):]
    loud = np.nonzero(np.abs(v).max(1) > 10 ** (-55 / 20))[0]
    v = v[:loud[-1] + 1].copy()
    fi, fo = int(0.03 * SR), int(0.6 * SR)
    v[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)[:, None]
    v[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)[:, None]
    render('victory', v)
    print(json.dumps(info, indent=1))

if __name__ == '__main__':
    main()
