"""Renders src/assets/disco.mp3 (8 bars of the old theme as a party, for the dance floor) and src/assets/magic.mp3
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
# The melody of the first background music (tools/melody.py), dressed up for a party: eight bars, exactly as long as the dance
CH = {'Dm': (38, 62, 65, 69), 'C': (36, 60, 64, 67), 'F': (41, 60, 65, 69), 'Am': (45, 60, 64, 69), 'G': (43, 62, 67, 71)}
TUNE = [74,1,69,1,74,1,76,1,77,2,76,1,74,1,  76,1,72,1,69,2,0,1,69,1,72,1,74,1,  76,2,79,1,76,1,72,2,74,1,76,1,  74,3,0,1,69,1,71,1,72,1,69,1,
        74,1,69,1,74,1,76,1,77,2,79,1,81,1,  81,2,77,1,81,1,79,2,76,1,72,1,  74,1,76,1,77,1,74,1,76,1,72,1,69,1,72,1,  74,2,0,1,74,1,74,2,0,2]
notes = []; add = lambda i, m, t, d, v, p=0.: notes.append((i, m, t, d, v, p)); E = 2 * S; swing = lambda e: (e + (.12 if e % 2 else 0)) * E
at = 0
for m, n in zip(TUNE[::2], TUNE[1::2]):
    if m:
        t = swing(at); accent = 1.08 if at % 4 == 0 else .94; add('recorder', m, t, n * E * (.72 if n == 1 else .86), .56 * accent, -.1); add('marimba', m, t, 1, .52 * accent, .12)
        if at >= 32: add('ocarina', m + 12, t, n * E * .7, .15, .3)
        if n >= 2: add('glockenspiel', m + 12, t, .8, .10, .4)
    at += n
assert at == 64, at
for b, c in enumerate(['Dm', 'Am', 'C', 'G', 'Dm', 'F', 'Am', 'Dm']):
    r, *tri = CH[c]; t = b * BAR; fifth = r + 7 if r + 7 <= 48 else r - 5
    for e, m in ((0, r), (3, r + 12), (4, fifth), (7, r + 12)): add('pizzicato_strings', m, t + swing(e), .7, .78 if e % 4 == 0 else .42); add('bassoon', m, t + swing(e), E * 1.1, .24 if e % 4 == 0 else .12, .1)
    for e in (2, 6):
        for m in tri: add('acoustic_guitar_nylon', m, t + swing(e), .3, .30, .35)
    for e, k in enumerate((0, 1, 2, 1, 0, 1, 2, 1)): add('orchestral_harp', tri[k] + 12, t + swing(e), .8, .17, -.45)
drums = [(x, t, v * (.62 if x is kick else .75), p) for x, t, v, p in drums]
L = 8 * BAR; end = L + .9; mix = render(notes, L, drums)[:int(end * SR)]; fade = int(.8 * SR); mix[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5
mix = np.tanh(mix / np.abs(mix).max() * 1.5); mix *= .8 / np.abs(mix).max(); save(np.concatenate([np.zeros((int(.3 * SR), 2)), mix]), 'disco.mp3', '112k')

# ---------------------------------------------------------------- jump magic: one flourish for every note a jump can have
# Each starts on its own clear note and runs upwards from there, so that the jumps together play a melody (see src/audio.js)
SLOT = 1.4; LEADS = [69, 70, 71, 72, 74, 76, 77, 79, 81, 82, 83, 84]; notes = []; penta = [m for m in range(48, 110) if m % 12 in (0, 2, 5, 7, 9)]
for v, lead in enumerate(LEADS):
    t0 = v * SLOT + .02; low = lead - 12; run = [m for m in penta if m > low][:7]   # warm and low: harp, wood and guitar, just a breath of bells
    add('orchestral_harp', low, t0, 1.1, .95); add('marimba', low, t0, .9, .62, -.1); add('acoustic_guitar_nylon', low, t0, .9, .40, .1)
    for k, m in enumerate(run): add('orchestral_harp', m, t0 + .05 + k * .03, .6, .24 + .015 * k, -.5 + k / 6)
    add('marimba', lead, t0 + .27, .6, .20, .4); add('music_box', lead, t0 + .30, .7, .07, -.4)
mix = render(notes, len(LEADS) * SLOT, room=((31, .20), (67, .17), (113, .14), (181, .11), (263, .08)))[:int(len(LEADS) * SLOT * SR)]
for v in range(len(LEADS)): a = int(v * SLOT * SR); n = int(SLOT * SR); f = int(.35 * SR); mix[a + n - f:a + n] *= np.linspace(1, 0, f)[:len(mix[a + n - f:a + n]), None]
save(mix * .8 / np.abs(mix).max(), 'magic.mp3', '96k')
