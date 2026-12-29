"""Renders src/assets/steps.mp3: the notes his footsteps play in the grey world, one instrument for each kind of floor (see TUNES in src/audio.js).
Same sampled instruments as tools/music.py. Five instruments x seven notes, each in a slot of 1.2 s; the notes between them are bent from these.
Usage: python tools/steps.py <sample-cache-dir>   (needs numpy and ffmpeg)"""
import os, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np

CACHE, SR, SLOT = sys.argv[1], 44100, 1.2
NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']; name = lambda m: f'{NAMES[m % 12]}{m // 12 - 1}'
NOTES = [62, 65, 68, 71, 74, 77, 80]
# instrument, octaves from the written note, length, a second instrument that rounds it off and its share
FLOORS = [('kalimba', 0, 1.0, 'acoustic_guitar_nylon', .35), ('marimba', 0, .9, 'acoustic_guitar_nylon', .18), ('orchestral_harp', 0, 1.1, 'acoustic_guitar_nylon', .22), ('ocarina', 0, .30, 'recorder', .3), ('bassoon', -12, .24, 'pizzicato_strings', .7)]
def load(key):
    i, m = key; f = f'{CACHE}/{i}-{name(m)}.mp3'
    if not os.path.exists(f):
        with urllib.request.urlopen(f'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/{i}-mp3/{name(m)}.mp3', timeout=20) as r: data = r.read()
        open(f, 'wb').write(data)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float); on = np.argmax(np.abs(x) > .02 * np.abs(x).max()); return x[max(0, on - 60):]
keys = sorted({(i, m + o) for a, o, _, b, _ in FLOORS for m in NOTES for i in (a, b)}); os.makedirs(CACHE, exist_ok=True)
with ThreadPoolExecutor(6) as ex: bank = dict(zip(keys, ex.map(load, keys)))
def tone(i, m, d):
    x = bank[i, m]; n = min(len(x), int((d + .1) * SR)); r = min(n, int(.1 * SR)); x = x[:n] * np.concatenate([np.ones(n - r), np.linspace(1, 0, r) ** 1.5]); return x / np.abs(x).max()
size = int(SLOT * SR); out = np.zeros(len(FLOORS) * len(NOTES) * size)
for f, (a, o, d, b, share) in enumerate(FLOORS):
    for k, m in enumerate(NOTES):
        one = np.zeros(size + SR); x = tone(a, m + o, d); one[:len(x)] += x; x = tone(b, m + o, min(d, .5)); one[:len(x)] += x * share; dry = one.copy()
        for ms, g in ((31, .15), (67, .11), (113, .08), (181, .05)): q = int(ms * SR / 1000); one[q:] += dry[:-q] * g
        one = one[:size]; one[-int(.2 * SR):] *= np.linspace(1, 0, int(.2 * SR))
        loud = np.sqrt((one[:int(.25 * SR)] ** 2).mean()); one *= .16 / loud; one *= min(1, .85 / np.abs(one).max())   # equally loud, whatever the instrument
        at = (f * len(NOTES) + k) * size; out[at:at + size] = one
# A click in front, for finding where the sound begins after decoding
out = np.concatenate([np.zeros(int(.05 * SR)), [.8] * 40, np.zeros(int(.15 * SR) - 40), out]).astype(np.float32)
dst = os.path.join(os.path.dirname(__file__), '../src/assets/steps.mp3')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', dst], input=out.tobytes(), check=True)
print(round(len(out) / SR, 1), 's', os.path.getsize(dst), 'bytes')
