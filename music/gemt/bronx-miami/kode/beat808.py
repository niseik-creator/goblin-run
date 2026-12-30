"""Renders src/assets/beat808.mp3: the four bars of the totem pole's beat 1 (drums) and of its beat 2 (the same drums, bass and robot fills), with tempo and notes from src/beat808.js.
Everything is made from numbers, no recordings. The numbers were written for 126 BPM and stretched to 96: so the envelopes and lengths are 126/96 longer here, while pitches, filters, the
sweep of the kick and the three strokes of the clap stay as they are, as these are what makes them sound like a drum.
Usage: python tools/beat808.py   (needs numpy, scipy, node and ffmpeg)"""
import json, os, subprocess
import numpy as np
from scipy.signal import butter, sosfilt

HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100; pi = np.pi
J = json.loads(subprocess.run(['node', '--input-type=module', '-e', f"import * as B from 'file://{HERE}/../src/beat808.js'; console.log(JSON.stringify(B))"], capture_output=True, text=True, check=True).stdout)
S = 60 / J['BPM'] / 4; LONG = 126 / J['BPM']; N = J['LOOP']; size = int(round(N * S * SR)); pad = int(J['PAD'] * SR); rng = np.random.default_rng(1982)
T = lambda ms: np.arange(int(ms / 1000 * LONG * SR)) / SR; env = lambda t, rate: np.exp(-rate / LONG * t); hiss = lambda n: rng.uniform(-1, 1, n); hz = lambda m: 440 * 2 ** ((m - 69) / 12)
band = lambda x, f, kind: sosfilt(butter(2, f, kind, fs=SR, output='sos'), x)
def ends(x, a=0, r=.002): n = len(x); i = np.arange(n) / SR; return x * (np.clip(i / a, 0, 1) if a else 1) * np.clip((n / SR - i) / r, 0, 1)
def square(f, t): return sum(4 / pi / k * np.sin(2 * pi * k * f * t) for k in range(1, int(19000 / f) + 1, 2))
def kick(s): t = T(320); f = 45 + 105 * np.exp(-t / .023); return ends(np.sin(2 * pi * np.cumsum(f) / SR) * env(t, 13)) * .85
def snare(s): t = T(200); return ends((.55 * band(hiss(len(t)), 1500, 'high') + .35 * np.sin(2 * pi * 175 * t)) * env(t, 24)) * .48
def clap(s):
    t = T(240); e = sum(np.where(t >= a, np.exp(-(np.maximum(t - a, 0)) * 220), 0) for a in (0, .012, .024)) + .45 * np.where(t >= .024, env(t - .024, 20), 0); return ends(band(hiss(len(t)), [850, 2600], 'band') * e) * .42
def closed(s): t = T(45); return ends(band(hiss(len(t)), 7500, 'high') * env(t, 65)) * (.18 if s % 4 == 0 else .13)
def opened(s): t = T(210); return ends(band(hiss(len(t)), 6500, 'high') * env(t, 17)) * .15
def cowbell(s): t = T(140); return ends((square(540, t) + square(845, t)) / 2 * env(t, 35)) * .12
def bass(m, q):
    t = T(180 if q in (1, 4, 7, 10, 13, 16) else 105); x = sum((1 if k % 2 else -.65) / k * np.sin(2 * pi * k * hz(m) * t) for k in range(1, 13)); return ends(np.tanh(1.5 * band(x, 1700, 'low')) * env(t, 9), .003 * LONG, .012 * LONG) * .39
def robot(m, q): t = T(90); f = hz(m); return ends(np.sin(2 * pi * f * t + 2 * np.sin(2 * pi * 2 * f * t)) * env(t, 35), .003 * LONG) * .13
MAKE = {'kick': (kick, 0), 'snare': (snare, 0), 'clap': (clap, .12), 'closed': (closed, -.20), 'open': (opened, .25), 'cowbell': (cowbell, .25)}
SAME = {}
def drum(k, s):  # the same hiss in both beats, so that one turns into the other unnoticed
    if (k, s) not in SAME: SAME[k, s] = MAKE[k][0](s)
    return SAME[k, s]
def play(beat):
    out = np.zeros((size, 2))
    def add(x, s, pan): a = (pan + 1) * pi / 4; i = (int(round(s * S * SR)) + np.arange(len(x))) % size; out[i] += x[:, None] * np.array([np.cos(a), np.sin(a)]) * np.sqrt(2)  # what rings over the end is heard at the start
    for l in J['BEATS'][str(beat)].values():
        if l['sound'] in MAKE:
            for q in l['steps']: add(drum(l['sound'], q - 1), q - 1, MAKE[l['sound']][1])
    if beat == 2:
        for b, notes in enumerate(J['BASS']):
            for q, m in notes: add(bass(m, q), b * 16 + q - 1, 0)
        for b, notes in enumerate(J['FILLS']):
            for q, m in notes: add(robot(m, q), b * 16 + q - 1, .45)
    return np.tanh(out * .9)
if __name__ == '__main__':
    one, two = play(1), play(2); k = .95 / np.abs(two).max(); one, two = one * k, two * k; dst = f'{HERE}/../src/assets/beat808.mp3'  # both as loud, or the drums would change with the second jump
    # A click marks where the file really begins (see `ready` in src/audio.js)
    head = np.concatenate([np.zeros(int(.05 * SR)), np.full(40, .8), np.zeros(int(.15 * SR) - 40)]); x = np.concatenate([np.stack([head, head], 1), *(np.concatenate([x[-pad:], x, x[:pad]]) for x in (one, two))])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '128k', dst], input=x.astype(np.float32).tobytes(), check=True)
    print(round(len(x) / SR, 2), 's', os.path.getsize(dst), 'bytes; peak and level', *(f'{np.abs(y).max():.2f} {y.std():.3f}' for y in (one, two)))
