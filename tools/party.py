"""Renders src/assets/disco.mp3 (8 bars of odd little fairy-tale disco for the dance floor) and src/assets/magic.mp3
(harp-and-bells flourishes for the jump, one per note). Same sampled instruments as tools/music.py; the drums are made here.
Usage: python tools/party.py <sample-cache-dir>   (needs numpy and ffmpeg)"""
import os, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np

CACHE, SR, BPM = sys.argv[1], 44100, 126
Q = 60 / BPM; S = Q / 4; BAR = 4 * Q
NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
name = lambda m: f'{NAMES[m % 12]}{m // 12 - 1}'
def load(key):
    i, m = key; f = f'{CACHE}/{i}-{name(m)}.mp3'
    if not os.path.exists(f):
        with urllib.request.urlopen(f'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/{i}-mp3/{name(m)}.mp3', timeout=20) as r: data = r.read()
        open(f, 'wb').write(data)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float); on = np.argmax(np.abs(x) > .02 * np.abs(x).max()); return x[max(0, on - 60):]
def render(notes, length, drums=(), room=((23, .16), (41, .12), (67, .09), (97, .06), (139, .04))):
    keys = sorted({n[:2] for n in notes})
    with ThreadPoolExecutor(6) as ex: bank = dict(zip(keys, ex.map(load, keys)))
    level = {i: max(np.abs(bank[k]).max() for k in keys if k[0] == i) for i in {k[0] for k in keys}}
    mix = np.zeros((int((length + 3) * SR), 2))
    for i, m, t, d, v, p in notes:
        x = bank[i, m]; n = min(len(x), int((d + .1) * SR)); r = min(n, int(.09 * SR)); x = x[:n] / level[i] * v * np.concatenate([np.ones(n - r), np.linspace(1, 0, r) ** 1.5])
        k = int(t * SR); n = min(n, len(mix) - k); mix[k:k + n, 0] += x[:n] * np.sqrt((1 - p) / 2); mix[k:k + n, 1] += x[:n] * np.sqrt((1 + p) / 2)
    dry = mix.copy()
    for ms, g in room: k = int(ms * SR / 1000); mix[k:] += dry[:-k, ::-1] * g
    for x, t, v, p in drums: k = int(t * SR); n = min(len(x), len(mix) - k); mix[k:k + n, 0] += x[:n] * v * np.sqrt((1 - p) / 2); mix[k:k + n, 1] += x[:n] * v * np.sqrt((1 + p) / 2)
    return mix
def save(mix, file, rate):
    dst = os.path.join(os.path.dirname(__file__), '../src/assets', file)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, dst], input=mix.astype(np.float32).tobytes(), check=True)
    print(file, round(len(mix) / SR, 2), 's', os.path.getsize(dst), 'bytes, rms', np.sqrt((mix ** 2).mean()).round(3))

# ---------------------------------------------------------------- disco
rng = np.random.default_rng(4)
def band(x, lo, hi): F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(F * np.clip((f - lo * .7) / (lo * .3), 0, 1) * np.clip((hi * 1.3 - f) / (hi * .3), 0, 1), len(x))
T = np.arange(int(.3 * SR)) / SR
kick = np.sin(2 * np.pi * (48 * T + 105 / 32 * (1 - np.exp(-32 * T)))) * np.exp(-T * 11) * np.clip(T / .002, 0, 1)
clap = band(rng.standard_normal(len(T)), 900, 3200) * sum(np.where(T >= a, np.exp(-(T - a) * d), 0) for a, d in ((0, 160), (.011, 160), (.022, 24))); clap /= np.abs(clap).max()
hat = band(rng.standard_normal(len(T)), 6500, 11000) * np.exp(-T * 62); hat /= np.abs(hat).max()
drums = []
for b in range(8):
    for q in range(4):
        t = (b * 4 + q) * Q; drums.append((kick, t, .62, 0)); drums.append((hat, t + 2 * S, .085, .25))
        if q % 2: drums.append((clap, t, .17, -.1))
    if b % 4 == 3: drums += [(clap, b * BAR + 14 * S, .11, -.1), (kick, b * BAR + 15 * S, .4, 0)]
CH = {'Dm': (38, 62, 65, 69), 'Bb': (34, 62, 65, 70), 'F': (41, 60, 65, 69), 'C': (36, 60, 64, 67), 'Gm': (43, 62, 67, 70), 'A': (33, 61, 64, 69)}
TUNE = [74,2,0,2,77,2,0,2,81,2,79,2,77,4,  74,2,0,2,77,2,74,2,70,4,74,4,  72,2,0,2,77,2,0,2,81,4,79,2,77,2,  76,2,79,4,76,2,72,4,0,4,
        74,2,0,2,77,2,0,2,81,2,84,2,81,4,  82,4,81,2,79,2,77,4,74,4,  79,2,0,2,82,2,0,2,81,2,79,2,76,4,  73,2,76,2,79,4,81,4,0,4]
notes = []; add = lambda i, m, t, d, v, p=0.: notes.append((i, m, t, d, v, p))
at = 0
for m, n in zip(TUNE[::2], TUNE[1::2]):
    if m:
        t = at * S; add('marimba', m, t, 1, .62, -.15); add('ocarina', m, t, n * S * .8, .36, .15)
        if at % 32 < 16: add('glockenspiel', m + 12, t + 2 * S, .5, .09, .5)   # a bell answers late, like an echo from the wood
    at += n
assert at == 128, at
for b, c in enumerate(['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A']):
    r, *tri = CH[c]; t = b * BAR
    for e in range(8): add('slap_bass_1', r + (12 if e % 2 else 0), t + e * 2 * S, S * 1.5, .6 if e % 2 == 0 else .42)
    for s in (2, 5, 7, 10, 13, 15):
        for m in tri: add('clavinet', m, t + s * S, S * .7, .13 if s % 2 else .17, .45)
    for k, m in enumerate(tri): add('string_ensemble_1', m + 12, t, BAR * .95, .13, -.5 + .3 * k)
    if b % 4 == 3:
        for s in (12, 14):
            for m in tri: add('brass_section', m + (0 if m > 62 else 12), t + s * S, S * 1.3, .24, .1)
L = 8 * BAR; end = L + .9; mix = render(notes, L, drums)[:int(end * SR)]; fade = int(.8 * SR); mix[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5
mix = np.tanh(mix / np.abs(mix).max() * 1.5); mix *= .8 / np.abs(mix).max(); save(np.concatenate([np.zeros((int(.3 * SR), 2)), mix]), 'disco.mp3', '112k')

# ---------------------------------------------------------------- jump magic: one flourish for every note a jump can have
# Each starts on its own clear note and runs upwards from there, so that the jumps together play a melody (see src/audio.js)
SLOT = 1.4; LEADS = [69, 70, 71, 72, 74, 76, 77, 79, 81, 82, 83, 84]; notes = []; penta = [m for m in range(60, 110) if m % 12 in (0, 2, 5, 7, 9)]
for v, lead in enumerate(LEADS):
    t0 = v * SLOT + .02; run = [m for m in penta if m > lead][:7]
    add('orchestral_harp', lead, t0, 1.1, .95); add('music_box', lead, t0, 1.1, .62, .1); add('marimba', lead, t0, .8, .42, -.1); add('glockenspiel', lead + 12, t0, .8, .16, .2)
    for k, m in enumerate(run): add('orchestral_harp', m, t0 + .05 + k * .028, .6, .20 + .025 * k, -.5 + k / 6)
    for k, m in enumerate((lead + 12, run[4] + 12 if run[4] + 12 <= 100 else run[4], lead + 24 if lead <= 77 else lead + 12)): add('glockenspiel', m, t0 + .27 + k * .09, .6, .19 - .04 * k, (-.7, .7, -.3)[k])
mix = render(notes, len(LEADS) * SLOT, room=((31, .20), (67, .17), (113, .14), (181, .11), (263, .08)))[:int(len(LEADS) * SLOT * SR)]
for v in range(len(LEADS)): a = int(v * SLOT * SR); n = int(SLOT * SR); f = int(.35 * SR); mix[a + n - f:a + n] *= np.linspace(1, 0, f)[:len(mix[a + n - f:a + n]), None]
save(mix * .8 / np.abs(mix).max(), 'magic.mp3', '96k')
