"""Renders src/assets/balls.mp3: the voices of the slime balls in the grey world (see VOICES in src/audio.js). An instrument of its own for each
floor, none of them used by the steps or the music, and under every note the same wet little "blup" and a wobble like jelly: so they sound like one family.
Five instruments x seven notes, each in a slot of 1.2 s, as in tools/steps.py.
Usage: python tools/balls.py <sample-cache-dir>   (needs numpy and ffmpeg)"""
import os, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np

CACHE, SR, SLOT = sys.argv[1], 44100, 1.2
NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']; name = lambda m: f'{NAMES[m % 12]}{m // 12 - 1}'
NOTES = [62, 65, 68, 71, 74, 77, 80]
# instrument, octaves from the written note, length, a second instrument that rounds it off and its share, how much blup
FLOORS = [('electric_piano_1', -12, 1.0, 'vibraphone', .4, .8), ('dulcimer', -12, .9, 'steel_drums', .6, .8), ('celesta', 12, 1.0, 'glockenspiel', .3, .7), ('music_box', 12, 1.0, 'vibraphone', .2, .8), ('steel_drums', 0, .9, 'electric_piano_1', .3, .9)]
def load(key):
    i, m = key; f = f'{CACHE}/{i}-{name(m)}.mp3'
    if not os.path.exists(f):
        with urllib.request.urlopen(f'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/{i}-mp3/{name(m)}.mp3', timeout=20) as r: data = r.read()
        open(f, 'wb').write(data)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float); on = np.argmax(np.abs(x) > .02 * np.abs(x).max()); return x[max(0, on - 60):]
keys = sorted({(i, m + o) for a, o, _, b, _, _ in FLOORS for m in NOTES for i in (a, b)}); os.makedirs(CACHE, exist_ok=True)
with ThreadPoolExecutor(6) as ex: bank = dict(zip(keys, ex.map(load, keys)))
def tone(i, m, d):
    x = bank[i, m]; n = min(len(x), int((d + .1) * SR)); r = min(n, int(.1 * SR)); x = x[:n] * np.concatenate([np.ones(n - r), np.linspace(1, 0, r) ** 1.5]); return x / np.abs(x).max()
def blup(m): # a drop: a round tone that leaps up an octave and closes again
    t = np.arange(int(.22 * SR)) / SR; f = 440 * 2 ** ((m - 69) / 12) * (.5 + .5 * np.minimum(1, t / .075) ** 1.6); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / .004) * np.exp(-t * 19) * (1 - t / t[-1])
def jelly(x, m): # a mouth that opens and closes while the note rings, slower and slower, like jelly that comes to rest
    t = np.arange(len(x)) / SR; f0 = 440 * 2 ** ((m - 69) / 12); w = .5 - .5 * np.cos(2 * np.pi * (8.5 * t - 2.2 * t * t)); w = 1 - (1 - w) * np.exp(-t * 1.6); f = np.minimum(f0 * (1 + 3.2 * w), 6500); lo = bp = 0.; y = np.zeros(len(x))
    c = 2 * np.sin(np.pi * f / (2 * SR))
    for i in range(len(x)):
        for _ in range(2): lo += c[i] * bp; bp += c[i] * (x[i] - lo - .32 * bp)
        y[i] = lo * .55 + bp * .45
    return y * (.55 + .45 * w)
size = int(SLOT * SR); out = np.zeros(len(FLOORS) * len(NOTES) * size)
for f, (a, o, d, b, share, wet) in enumerate(FLOORS):
    for k, m in enumerate(NOTES):
        one = np.zeros(size + SR); x = tone(a, m + o, d); one[:len(x)] += x; x = tone(b, m + o, min(d, .5)); one[:len(x)] += x * share; x = blup(m + o); one[:len(x)] += x * wet; one = jelly(one, m + o); dry = one.copy()
        for ms, g in ((31, .15), (67, .11), (113, .08), (181, .05)): q = int(ms * SR / 1000); one[q:] += dry[:-q] * g
        one = one[:size]; one[-int(.2 * SR):] *= np.linspace(1, 0, int(.2 * SR))
        loud = np.sqrt((one[:int(.25 * SR)] ** 2).mean()); one *= .16 / loud; one *= min(1, .85 / np.abs(one).max())   # equally loud, whatever the instrument
        at = (f * len(NOTES) + k) * size; out[at:at + size] = one
# A click in front, for finding where the sound begins after decoding
out = np.concatenate([np.zeros(int(.05 * SR)), [.8] * 40, np.zeros(int(.15 * SR) - 40), out]).astype(np.float32)
dst = os.path.join(os.path.dirname(__file__), '../src/assets/balls.mp3')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', dst], input=out.tobytes(), check=True)
print(round(len(out) / SR, 1), 's', os.path.getsize(dst), 'bytes')
