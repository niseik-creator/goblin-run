"""Renders src/assets/theme.mp3: soft beat and bass for the player's own melodies, played with sampled instruments.
Samples: FluidR3 GM by Frank Wen, note files from github.com/gleitz/midi-js-soundfonts.
Usage: python tools/music.py <sample-cache-dir>   (needs numpy and ffmpeg)"""
import os, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np

CACHE, SR, BPM = sys.argv[1], 44100, 104
E = 60 / BPM / 2; BAR = 8 * E
NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
# Only beat and bass: the melodies come from the player, whose jumps and steps follow these chords (BARS in src/audio.js)
ROOT = {'Dm': 38, 'C': 36, 'F': 41, 'Am': 45, 'Bb': 46, 'G': 43}
AC, BC = ['Dm', 'Am', 'C', 'G', 'Dm', 'F', 'Am', 'Dm'], ['F', 'C', 'Dm', 'Am', 'Bb', 'F', 'C', 'Dm']
FORM = [(AC, 0), (AC, 1), (BC, 1), (AC, 2), (BC, 2)]   # chords, how much is going on

notes = []  # instrument, midi, start, length, volume, pan
def add(i, m, t, d, v, p=0.): notes.append((i, m, t, d, v, p))
swing = lambda e: (e + (.12 if e % 2 else 0)) * E
for s, (chords, dress) in enumerate(FORM):
    for b, c in enumerate(chords):
        r = ROOT[c]; t = (s * 8 + b) * BAR; fifth = r + 7 if r + 7 <= 48 else r - 5; following = ROOT[chords[(b + 1) % 8]]
        # Bass: root and fifth, an octave higher as a little spring, and now and then a step towards the next chord. The upper octave is for small loudspeakers
        line = [(0, r, 1), (4, fifth, .9)]
        if dress: line.append((3, r + 12, .45))
        if dress == 2 or b % 4 == 3: line.append((7, following + (2 if following < r else -2) if c != 'Bb' else 43, .5))
        for e, m, v in line: add('pizzicato_strings', m, t + swing(e), .7, .80 * v); add('pizzicato_strings', m + 12, t + swing(e), .5, .30 * v); add('bassoon', m, t + swing(e), E * (1.2 if v > .8 else .6), .22 * v, .1)
        # Beat: a soft hand drum, a lighter one in between, a tick of wood
        for e, v in ((0, .50), (4, .42)): add('taiko_drum', 60, t + swing(e), .35, v)
        for e in ((2, 6) if dress else (6,)): add('melodic_tom', 67, t + swing(e), .22, .24, .15)
        if b % 4 == 3: add('melodic_tom', 64, t + swing(5), .2, .15, .15); add('melodic_tom', 69, t + swing(7), .2, .19, .15)
        for e in ((2, 6) if dress < 2 else (2, 5, 6)): add('woodblock', 72, t + swing(e), .2, .11, -.3)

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
dst = os.path.join(os.path.dirname(__file__), '../src/assets/theme.mp3')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', dst], input=out.tobytes(), check=True)
print('notes', len(notes), 'samples', len(keys), 'loop seconds', L / SR, 'rms', np.sqrt((mix ** 2).mean()).round(3), 'bytes', os.path.getsize(dst))
