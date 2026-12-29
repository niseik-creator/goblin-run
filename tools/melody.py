"""Renders music/theme-with-melody.mp3, the first background music, kept for later (not part of the page): an original, bouncy medieval platform-game tune played with sampled instruments.
Samples: FluidR3 GM by Frank Wen, note files from github.com/gleitz/midi-js-soundfonts.
Usage: python tools/melody.py <sample-cache-dir>   (needs numpy and ffmpeg)"""
import os, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np

CACHE, SR, BPM = sys.argv[1], 44100, 126
E = 60 / BPM / 2; BAR = 8 * E
NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
# Melodies: (midi, eighths), 0 is a rest
A = [74,1,69,1,74,1,76,1,77,2,76,1,74,1,  76,1,72,1,69,2,0,1,69,1,72,1,74,1,  76,2,79,1,76,1,72,2,74,1,76,1,  74,3,0,1,69,1,71,1,72,1,69,1,
     74,1,69,1,74,1,76,1,77,2,79,1,81,1,  81,2,77,1,81,1,79,2,76,1,72,1,  74,1,76,1,77,1,74,1,76,1,72,1,69,1,72,1,  74,2,0,1,74,1,74,2,0,2]
B = [77,1,0,1,81,1,84,1,81,2,77,1,79,1,  79,1,76,1,72,1,76,1,79,2,0,2,  77,1,0,1,74,1,77,1,81,2,79,1,77,1,  76,1,72,1,69,1,72,1,76,2,0,2,
     74,1,77,1,82,2,81,1,79,1,77,2,  81,1,77,1,72,1,77,1,81,2,0,1,81,1,  79,1,81,1,79,1,76,1,72,1,76,1,79,1,76,1,  74,1,0,1,74,1,76,1,74,2,0,2]
CH = {'Dm': (38, 62, 65, 69), 'C': (36, 60, 64, 67), 'F': (41, 60, 65, 69), 'Am': (45, 60, 64, 69), 'Bb': (46, 62, 65, 70), 'G': (43, 62, 67, 71)}
AC, BC = ['Dm', 'Am', 'C', 'G', 'Dm', 'F', 'Am', 'Dm'], ['F', 'C', 'Dm', 'Am', 'Bb', 'F', 'C', 'Dm']
FORM = [(A, AC, 'recorder', 0), (A, AC, 'recorder', 1), (B, BC, 'ocarina', 1), (A, AC, 'marimba', 2), (B, BC, 'recorder', 2)]

notes = []  # instrument, midi, start, length, volume, pan
def add(i, m, t, d, v, p=0.): notes.append((i, m, t, d, v, p))
swing = lambda e: (e + (.12 if e % 2 else 0)) * E
for s, (tune, chords, lead, dress) in enumerate(FORM):
    t0 = s * 8 * BAR; at = 0
    for m, n in zip(tune[::2], tune[1::2]):
        if m:
            accent = 1.08 if at % 4 == 0 else .94
            d = n * E * (.72 if n == 1 else .86)                                 # light and detached
            if lead == 'marimba':
                add('marimba', m, t0 + swing(at), 1, .85 * accent, -.1); add('orchestral_harp', m + 12, t0 + swing(at), 1, .26 * accent, .2)
            else: add(lead, m, t0 + swing(at), d, (.52 if lead == 'recorder' else .56) * accent, -.08)
            if dress == 1 and n >= 2: add('glockenspiel', m + 12, t0 + swing(at), .8, .13, .35)
        at += n
    assert at == 64, at
    for b, c in enumerate(chords):
        r, *tri = CH[c]; t = t0 + b * BAR
        fifth = r + 7 if r + 7 <= 48 else r - 5
        for e, m in ((0, r), (4, fifth)): add('pizzicato_strings', m, t + swing(e), .7, .78); add('bassoon', m, t + swing(e), E * 1.1, .24, .1)
        if b % 2 and dress: add('pizzicato_strings', r + 12, t + swing(7), .4, .4)
        for e in (2, 6):
            for m in tri: add('acoustic_guitar_nylon', m, t + swing(e), .3, .3, .3)
        if dress == 2:
            for e, k in enumerate((0, 1, 2, 1, 0, 1, 2, 1)): add('orchestral_harp', tri[k] + (0 if lead == 'marimba' else 12), t + swing(e), .8, .17, -.4)
        for e in ((2, 6) if dress else (6,)): add('woodblock', 72, t + swing(e), .2, .13, -.3)

name = lambda m: f'{NAMES[m % 12]}{m // 12 - 1}'
def load(key):
    i, m = key; f = f'{CACHE}/{i}-{name(m)}.mp3'
    if not os.path.exists(f):
        with urllib.request.urlopen(f'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/{i}-mp3/{name(m)}.mp3', timeout=20) as r: data = r.read()
        open(f, 'wb').write(data)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float)
    on = np.argmax(np.abs(x) > .02 * np.abs(x).max()); return x[max(0, on - 60):]   # drop the encoder's leading silence
os.makedirs(CACHE, exist_ok=True)
keys = sorted({n[:2] for n in notes})
with ThreadPoolExecutor(6) as ex: bank = dict(zip(keys, ex.map(load, keys)))
level = {i: max(np.abs(bank[k]).max() for k in keys if k[0] == i) for i in {k[0] for k in keys}}

L = round(len(FORM) * 8 * BAR * SR); mix = np.zeros((L + 4 * SR, 2))
for i, m, t, d, v, p in notes:
    x = bank[i, m]; n = min(len(x), int((d + .12) * SR)); x = x[:n] / level[i] * v
    r = min(n, int(.11 * SR)); x = x * np.concatenate([np.ones(n - r), np.linspace(1, 0, r) ** 1.5])
    k = int(t * SR); mix[k:k + n, 0] += x * np.sqrt((1 - p) / 2); mix[k:k + n, 1] += x * np.sqrt((1 + p) / 2)
# Small room: a few early reflections instead of a noisy reverb tail
dry = mix.copy()
for ms, g in ((23, .16), (41, .12), (67, .09), (97, .06), (139, .04)):
    k = int(ms * SR / 1000); mix[k:] += dry[:-k, ::-1] * g
mix[:4 * SR] += mix[L:]; mix = mix[:L]                                                  # wrap the tail, so it loops seamlessly
mix *= .8 / np.abs(mix).max()
pad = int(.3 * SR); out = np.concatenate([mix[-pad:], mix, mix[:pad]]).astype(np.float32)
dst = os.path.join(os.path.dirname(__file__), '../music/theme-with-melody.mp3')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', dst], input=out.tobytes(), check=True)
print('notes', len(notes), 'samples', len(keys), 'loop seconds', L / SR, 'rms', np.sqrt((mix ** 2).mean()).round(3), 'bytes', os.path.getsize(dst))
