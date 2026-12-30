"""Renders src/assets/berries.mp3: the rhythms of the berries in the grey world, two bars each, at the tempo and with the swing of the music.
The patterns stand in src/berries.json: [sixteenth, sound, note, volume]; `soft` turns a whole rhythm down. Drums and wood are the sampled instruments of tools/music.py; drops, pops and
rattles are made here. After the eight rhythms come three long, soft tones, which swell while the magic flies up to the hat.
src/assets/berries808.mp3 has the four that pop up round the totem pole (PARTY) once more, for its second beat: at the tempo of src/beat808.js, straight, and four bars long, each tuned to its chord there (CHORDS).
Usage: python tools/berries.py <sample-cache-dir> [808]   (needs numpy and ffmpeg)"""
import json, os, re, subprocess, sys, urllib.request
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); POLE = '808' in sys.argv; CACHE, SR, BPM = sys.argv[1], 44100, float(re.search(r'BPM = ([\d.]+)', open(f'{HERE}/../src/beat808.js').read())[1]) if POLE else 104
PARTY = [2, 3, 6, 7]; TUNED = {'Fm': {69: 68, 74: 72, 62: 60, 55: 56, 52: 53}, 'Db': {69: 68, 74: 73, 62: 61, 55: 56, 52: 53}, 'Eb': {69: 70, 74: 75, 62: 63, 55: 55, 52: 51}}  # which berries, and where their notes go in each chord (seeds and beans have none)
CHORDS = re.findall(r"'(\w+)'", re.search(r'CHORDS = \[(.*?)\]', open(f'{HERE}/../src/beat808.js').read())[1])
E = 60 / BPM / 2; TIMES = 2 if POLE else 1; LOOP = 16 * E * TIMES; PAD = .2
NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']; name = lambda m: f'{NAMES[m % 12]}{m // 12 - 1}'; hz = lambda m: 440 * 2 ** ((m - 69) / 12)
LONG = {'choir_aahs': .5, 'string_ensemble_1': .4, 'flute': .45}
def sound(i, m, bank={}):
    if (i, m) in bank: return bank[i, m]
    if i in ('drop', 'pop'):
        d = .16 if i == 'drop' else .07; T = np.arange(int(d * SR)) / SR; f = hz(m) * (1 + (1.1 if i == 'drop' else 1.6) * (T / d) ** 2)
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.clip(T / .004, 0, 1) * np.exp(-T * (18 if i == 'drop' else 40)) * np.clip((d - T) / .02, 0, 1)
    elif i in ('seeds', 'beans'):  # a handful of small hard things that fall one after another: ticks, not hiss
        rng = np.random.default_rng(m); n = int(.16 * SR); T = np.arange(n) / SR; x = np.zeros(n); low, high, count = (1700, 3600, 26) if i == 'seeds' else (650, 1500, 16)
        for _ in range(count): a = min(rng.exponential(.026), .12); k = int(a * SR); q = T[:n - k]; x[k:] += rng.uniform(.4, 1) * np.exp(-a * 16) * np.sin(2 * np.pi * rng.uniform(low, high) * q) * np.exp(-q * (420 if i == 'seeds' else 210))
        x *= np.clip(T / .006, 0, 1) * np.clip((n / SR - T) / .02, 0, 1)
    else:
        f = f'{CACHE}/{i}-{name(m)}.mp3'
        if not os.path.exists(f):
            with urllib.request.urlopen(f'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/{i}-mp3/{name(m)}.mp3', timeout=20) as r: data = r.read()
            open(f, 'wb').write(data)
        x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
        on = np.argmax(np.abs(x) > .02 * np.abs(x).max()); x = x[max(0, on - 40):][:int((3 if i in LONG else .7) * SR)]; n = int(.25 * SR); x[-n:] *= np.linspace(1, 0, min(n, len(x)))[-len(x[-n:]):]
    bank[i, m] = x / np.abs(x).max(); return bank[i, m]
def swing(s):  # the sixteenths lie between eighths that swing
    at = lambda e: e + (.12 if e % 2 and not POLE else 0); e, half = divmod(s, 2); return (at(e) + (at(e + 1) - at(e)) / 2 * half) * E
def struck(x, k, r, turn):  # `k`: how hard, 0 to 1. A soft stroke is not only quieter: it is duller, has a rounder beginning, and no two are quite alike
    n = len(x); x = np.interp(np.arange(0, n - 1, 2 ** (turn / 1200)), np.arange(n), x); n = len(x); f = np.fft.rfftfreq(2 * n, 1 / SR); low = 650 + 11000 * k ** 1.7
    x = np.fft.irfft(np.fft.rfft(x, 2 * n) / (1 + (f / low) ** 2), 2 * n)[:n]; a = int((.0005 + .006 * (1 - k)) * SR); x[:a] *= np.linspace(0, 1, a); return x
berries = json.load(open(f'{HERE}/../src/berries.json')); size = int(round(LOOP * SR)); parts = [np.zeros(int(.05 * SR)), np.full(40, .8), np.zeros(int(.15 * SR) - 40)]
for b in [berries[i] for i in PARTY] if POLE else berries:
    mix = np.zeros(size + SR * 2)
    rng = np.random.default_rng(len(parts)); most = {i: max(v for _, j, _, v in b['hits'] if j == i) for _, i, _, _ in b['hits']}
    for s, i, m, v in [(s + 32 * t, i, m, v) for t in range(TIMES) for s, i, m, v in b['hits']]:
        to = TUNED[CHORDS[s // 16]].get(m, m) if POLE else m
        hard = v / most[i]; x = struck(sound(i, m), hard, rng, rng.uniform(-14, 14) + (100 * (to - m) if i not in ('seeds', 'beans') else 0)); k = int((swing(s) + .009 * (1 - hard)) * SR);  # the soft ones lie back a little
        mix[k:k + len(x)] += x * v
    dry = mix.copy()
    for ms, g in ((23, .18), (47, .14), (83, .11), (139, .08), (211, .05)): k = int(ms * SR / 1000); mix[k:] += dry[:-k] * g
    loop = mix[:size].copy(); tail = mix[size:]; loop[:len(tail)] += tail; loop *= .075 * b.get('soft', 1) / np.sqrt((loop ** 2).mean()); loop = np.tanh(loop * 1.1) / 1.1
    pad = int(PAD * SR); parts.append(np.concatenate([loop[-pad:], loop, loop[:pad]]))
for m in () if POLE else (62, 69, 76):  # 2.8 s each: swells for a second, then lets go
    n = int(2.8 * SR); T = np.arange(n) / SR; tone = np.zeros(n)
    for i, v in LONG.items(): x = sound(i, m)[:n]; tone[:len(x)] += x * v
    tone *= np.clip(T / .9, 0, 1) ** 1.3 * np.clip((2.75 - T) / 1.5, 0, 1) ** 1.5; parts.append(tone * .5 / np.abs(tone).max())
out = np.concatenate(parts).astype(np.float32); dst = f'{HERE}/../src/assets/berries{"808" if POLE else ""}.mp3'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k' if POLE else '80k', dst], input=out.tobytes(), check=True)
print(round(len(out) / SR, 1), 's', os.path.getsize(dst), 'bytes, peaks', [round(float(np.abs(p).max()), 2) for p in parts[3:]])
