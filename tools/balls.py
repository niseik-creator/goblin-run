"""Renders src/assets/balls.mp3: the voices of the slime balls in the grey world (see FX.ball in src/audio.js). Every animal has a voice of its own on
every floor: 5 floors x 5 animals x 3 notes, each in a slot of .85 s. The floor gives the colour (wool is muffled and warm), the animal the register and
the way it wobbles. All share the same wet little "blup", so they sound like one family.
Usage: python tools/balls.py <sample-cache-dir>   (needs numpy and ffmpeg)"""
import os, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np

CACHE, SR, SLOT = sys.argv[1], 44100, .85
NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']; name = lambda m: f'{NAMES[m % 12]}{m // 12 - 1}'
NOTES = [64, 71, 78]
# For each floor: how bright, then the instruments of star, bear, sprout, bunny and horns with their distance from the written note
FLOORS = [
    (4200, [('vibraphone', 0), ('fretless_bass', -12), ('koto', 0), ('electric_piano_2', 0), ('clarinet', -12)]),
    (5200, [('steel_drums', 0), ('acoustic_bass', -12), ('banjo', 0), ('xylophone', 0), ('clavinet', -12)]),
    (5200, [('celesta', 0), ('acoustic_grand_piano', -12), ('acoustic_guitar_steel', 0), ('flute', 0), ('oboe', 0)]),
    (1300, [('electric_piano_1', 0), ('tuba', -12), ('pizzicato_strings', 0), ('voice_oohs', -12), ('cello', -12)]),
    (2300, [('dulcimer', -12), ('trombone', -12), ('acoustic_guitar_nylon', 0), ('music_box', -12), ('english_horn', -12)])]
# For each animal: length, how much blup, wobbles a second at first, how deep they go
ANIMALS = [(.80, .30, 11, .55), (.55, .75, 5, .8), (.70, .35, 7, .45), (.45, .60, 9, .7), (.50, .45, 14, .75)]
BLOWN = {'clarinet', 'flute', 'oboe', 'tuba', 'voice_oohs', 'cello', 'trombone', 'english_horn'}
def load(key):
    i, m = key; f = f'{CACHE}/{i}-{name(m)}.mp3'
    if not os.path.exists(f):
        with urllib.request.urlopen(f'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/{i}-mp3/{name(m)}.mp3', timeout=20) as r: data = r.read()
        open(f, 'wb').write(data)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float); on = np.argmax(np.abs(x) > (.15 if i in BLOWN else .02) * np.abs(x).max()); return x[max(0, on - 60):]
keys = sorted({(i, m + o) for _, row in FLOORS for i, o in row for m in NOTES}); os.makedirs(CACHE, exist_ok=True)
with ThreadPoolExecutor(6) as ex: bank = dict(zip(keys, ex.map(load, keys)))
def tone(i, m, d):
    x = bank[i, m]; n = min(len(x), int((d + .1) * SR)); r = min(n, int(.1 * SR)); x = x[:n] * np.concatenate([np.ones(n - r), np.linspace(1, 0, r) ** 1.5]); return x / np.abs(x).max()
def blup(m): # a drop: a round tone that leaps up an octave and closes again
    t = np.arange(int(.22 * SR)) / SR; f = 440 * 2 ** ((m - 69) / 12) * (.5 + .5 * np.minimum(1, t / .075) ** 1.6); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / .004) * np.exp(-t * 19) * (1 - t / t[-1])
def jelly(x, m, rate, deep, bright): # a mouth that opens and closes while the note rings, slower and slower, like jelly that comes to rest
    t = np.arange(len(x)) / SR; f0 = 440 * 2 ** ((m - 69) / 12); w = .5 - .5 * np.cos(2 * np.pi * (rate * t - rate * .3 * t * t)); w = 1 - deep * (1 - w) * np.exp(-t * 1.6); f = np.minimum(f0 * (1 + 3.4 * w), max(bright, f0 * 1.2)); lo = bp = 0.; y = np.zeros(len(x))
    c = 2 * np.sin(np.pi * f / (2 * SR))
    for i in range(len(x)):
        for _ in range(2): lo += c[i] * bp; bp += c[i] * (x[i] - lo - .5 * bp)
        y[i] = lo * .7 + bp * .3
    return y * (.55 + .45 * w)
def voice(job):
    bright, i, o, (d, wet, rate, deep), m = job; size = int(SLOT * SR); one = np.zeros(size + SR); x = tone(i, m + o, d); one[:len(x)] += x; x = blup(m + o); one[:len(x)] += x * wet; one = jelly(one, m + o, rate, deep, bright); dry = one.copy()
    for ms, g in ((31, .15), (67, .11), (113, .08), (181, .05)): q = int(ms * SR / 1000); one[q:] += dry[:-q] * g
    one = one[:size]; one[-int(.2 * SR):] *= np.linspace(1, 0, int(.2 * SR)); one *= .16 / np.sqrt((one[:int(.25 * SR)] ** 2).mean()); return one * min(1, .85 / np.abs(one).max())   # equally loud, whatever the instrument
out = np.concatenate([voice((bright, i, o, ANIMALS[k], m)) for bright, row in FLOORS for k, (i, o) in enumerate(row) for m in NOTES])
# A click in front, for finding where the sound begins after decoding
out = np.concatenate([np.zeros(int(.05 * SR)), [.8] * 40, np.zeros(int(.15 * SR) - 40), out]).astype(np.float32)
dst = os.path.join(os.path.dirname(__file__), '../src/assets/balls.mp3')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', dst], input=out.tobytes(), check=True)
print(round(len(out) / SR, 1), 's', os.path.getsize(dst), 'bytes')
