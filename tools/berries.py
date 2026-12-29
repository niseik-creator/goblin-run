"""Renders src/assets/berries.mp3: the rhythms of the berries in the grey world, two bars each, at the tempo and with the swing of the music.
The patterns stand in src/berries.json: [sixteenth, sound, note, volume]; `intro` is a fill of one bar that leads into it. Drums and wood are the sampled instruments of tools/music.py; drops, pops and
rattles are made here. After the eight rhythms come three long, soft tones, which swell while the magic flies up to the hat,
and then the fills.
Usage: python tools/berries.py <sample-cache-dir>   (needs numpy and ffmpeg)"""
import json, os, subprocess, sys, urllib.request
import numpy as np

CACHE, SR, BPM = sys.argv[1], 44100, 104
HERE = os.path.dirname(os.path.abspath(__file__)); E = 60 / BPM / 2; LOOP = 16 * E; PAD = .2; RING = .6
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
    at = lambda e: e + (.12 if e % 2 else 0); e, half = divmod(s, 2); return (at(e) + (at(e + 1) - at(e)) / 2 * half) * E
berries = json.load(open(f'{HERE}/../src/berries.json')); size = int(round(LOOP * SR)); parts = [np.zeros(int(.05 * SR)), np.full(40, .8), np.zeros(int(.15 * SR) - 40)]
def play(hits):
    mix = np.zeros(size + SR * 2)
    for s, i, m, v in hits: x = sound(i, m); k = int(swing(s) * SR); mix[k:k + len(x)] += x * v
    dry = mix.copy()
    for ms, g in ((23, .18), (47, .14), (83, .11), (139, .08), (211, .05)): k = int(ms * SR / 1000); mix[k:] += dry[:-k] * g
    return mix
fills = []
for b in berries:
    mix = play(b['hits'])
    loop = mix[:size].copy(); tail = mix[size:]; loop[:len(tail)] += tail; level = .075 / np.sqrt((loop ** 2).mean()); loop *= level; loop = np.tanh(loop * 1.1) / 1.1
    if 'intro' in b: n = int(round((LOOP / 2 + RING) * SR)); f = play(b['intro'])[:n]; f *= .075 / np.sqrt((f[:int(LOOP / 2 * SR)] ** 2).mean()); f[-int(.2 * SR):] *= np.linspace(1, 0, int(.2 * SR)); fills.append(np.concatenate([np.zeros(int(PAD * SR)), np.tanh(f * 1.1) / 1.1])) # as loud as its rhythm
    pad = int(PAD * SR); parts.append(np.concatenate([loop[-pad:], loop, loop[:pad]]))
for m in (62, 69, 76):  # 2.8 s each: swells for a second, then lets go
    n = int(2.8 * SR); T = np.arange(n) / SR; tone = np.zeros(n)
    for i, v in LONG.items(): x = sound(i, m)[:n]; tone[:len(x)] += x * v
    tone *= np.clip(T / .9, 0, 1) ** 1.3 * np.clip((2.75 - T) / 1.5, 0, 1) ** 1.5; parts.append(tone * .5 / np.abs(tone).max())
out = np.concatenate(parts + fills).astype(np.float32); dst = f'{HERE}/../src/assets/berries.mp3'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', dst], input=out.tobytes(), check=True)
print(round(len(out) / SR, 1), 's', os.path.getsize(dst), 'bytes, peaks', [round(float(np.abs(p).max()), 2) for p in parts[3:] + fills])
