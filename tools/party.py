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
# The beat is a world of its own: none of the drums, plucked strings or guitar of the background music. WHICH: 0 disco, 1 street drums, 2 bubbles
WHICH = int(os.environ.get('BEAT', 2))
T = np.arange(int(.45 * SR)) / SR; soft = lambda x, a=.002: x * np.clip(T / a, 0, 1) * np.clip((T[-1] - T) / .03, 0, 1); unit = lambda x: x / np.abs(x).max()
kick = unit(soft(np.sin(2 * np.pi * (50 * T + 130 / 34 * (1 - np.exp(-34 * T)))) * np.exp(-T * 9) + .25 * np.sin(2 * np.pi * 1500 * T) * np.exp(-T * 420)))
clap = unit(soft(band(rng.standard_normal(len(T)), 900, 2800) * sum(np.where(T >= a, np.exp(-(T - a) * d), 0) for a, d in ((0, 170), (.011, 170), (.023, 30))), .001))
snap = unit(soft(sum(np.sin(2 * np.pi * f * T + f) * np.exp(-T * d) for f, d in ((1450, 70), (2250, 95), (3100, 130))) + .5 * np.sin(2 * np.pi * 760 * T) * np.exp(-T * 60), .001))
ring = lambda d: unit(soft(sum(np.sin(2 * np.pi * f * T + k) * np.exp(-T * d * (1 + k * .12)) for k, f in enumerate((3170, 4230, 5110, 5870, 6930, 7810))), .001))   # little cymbals: metal that rings, no hiss
tsk, tss = ring(75), ring(15)
bell = unit(soft((np.sin(2 * np.pi * 562 * T) + .8 * np.sin(2 * np.pi * 845 * T) + .3 * np.sin(2 * np.pi * 1690 * T)) * np.exp(-T * 17), .001))
def conga(f, d=15): return unit(soft(np.sin(2 * np.pi * (f * T + f * .012 * (1 - np.exp(-T * 60)))) * np.exp(-T * d) + .35 * np.sin(2 * np.pi * f * 2.3 * T) * np.exp(-T * 55)))
def bubble(f): return unit(soft(np.sin(2 * np.pi * np.cumsum(f * (1 + 1.3 * np.clip(T / .09, 0, 1) ** 2)) / SR) * np.exp(-T * 26)))
def bass(m, d):  # round and rubbery
    t = np.arange(int((d + .06) * SR)) / SR; f = 440 * 2 ** ((m - 69) / 12); x = sum(np.sin(2 * np.pi * f * k * t) / k * np.exp(-t * (1.5 + 5.5 * (k - 1))) for k in range(1, 8)); return x / np.abs(x).max() * np.clip(t / .004, 0, 1) * np.clip((d + .06 - t) / .05, 0, 1)
# The melody of the first background music (tools/melody.py), dressed up for a party over a beat of its own: eight bars, exactly as long as the dance
CH = {'Dm': (38, 62, 65, 69), 'C': (36, 60, 64, 67), 'F': (41, 60, 65, 69), 'Am': (45, 60, 64, 69), 'G': (43, 62, 67, 71)}
TUNE = [74,1,69,1,74,1,76,1,77,2,76,1,74,1,  76,1,72,1,69,2,0,1,69,1,72,1,74,1,  76,2,79,1,76,1,72,2,74,1,76,1,  74,3,0,1,69,1,71,1,72,1,69,1,
        74,1,69,1,74,1,76,1,77,2,79,1,81,1,  81,2,77,1,81,1,79,2,76,1,72,1,  74,1,76,1,77,1,74,1,76,1,72,1,69,1,72,1,  74,2,0,1,74,1,74,2,0,2]
notes = []; add = lambda i, m, t, d, v, p=0.: notes.append((i, m, t, d, v, p)); E = 2 * S; SWING = (.12, .12, .30)[WHICH]; swing = lambda e: (e + (SWING if e % 2 else 0)) * E   # one swing for melody and beat: the bubbles rock in threes
at = 0
for m, n in zip(TUNE[::2], TUNE[1::2]):
    if m:
        t = swing(at); accent = 1.08 if at % 4 == 0 else .94
        if WHICH == 2: accent = 1.1 if at % 4 == 0 else 1. if at % 2 == 0 else .82   # leans on the beat, light in between
        add('recorder', m, t, (swing(at + n) - t if WHICH == 2 else n * E) * (.72 if n == 1 else .86), .56 * accent, -.1); add('marimba', m, t, 1, .52 * accent, .12)
        if at >= 32: add('ocarina', m + 12, t, n * E * .7, .15, .3)
        if n >= 2: add('glockenspiel', m + 12, t, .8, .10, .4)
    at += n
assert at == 64, at
drums = []; hit = lambda x, b, e, v, p=0.: drums.append((x, b * BAR + (swing(int(e)) if e == int(e) else (swing(int(e)) + swing(int(e) + 1)) / 2), v, p))
for b, c in enumerate(['Dm', 'Am', 'C', 'G', 'Dm', 'F', 'Am', 'Dm']):
    r, *tri = CH[c]; t = b * BAR; low = r if r >= 40 else r + 12; low -= 12 if low > 47 else 0; last = b % 4 == 3
    if WHICH == 0:  # disco: four on the floor, open cymbals in between, claps, a bass that jumps in octaves, short chords
        for e in range(8):
            if e % 2 == 0: hit(kick, b, e, .66)
            else: hit(tss, b, e, .15, .2)
            hit(tsk, b, e + .5, .05, -.3); hit(bass(low + 12 * (e % 2), E * .72), b, e, .34 if e % 2 == 0 else .27)
        for e in (2, 6): hit(clap, b, e, .30, -.1); hit(snap, b, e, .12, .2)
        for e in (1, 4.5, 7) if b % 2 else (1, 3, 4.5): [add('electric_piano_1', m, t + (swing(int(e)) if e == int(e) else (swing(int(e)) + swing(int(e) + 1)) / 2), .16, .26, .35) for m in tri]
        if last: hit(clap, b, 7, .2); hit(clap, b, 7.5, .24)
    elif WHICH == 1:  # street drums: congas and cow bell round a heavy drum
        for e, v in ((0, .7), (3, .45), (4, .62)): hit(kick, b, e, v)
        for e, f, v in ((1, 330, .22), (1.5, 330, .14), (2, 220, .36), (3.5, 330, .18), (5, 330, .24), (5.5, 247, .20), (6, 220, .38), (7, 247, .26), (7.5, 330, .16)): hit(conga(f), b, e, v, -.35 if f > 300 else .3)
        for e in (0, 1.5, 3, 5, 6.5): hit(bell, b, e, .11, .45)
        for e in range(8): hit(tsk, b, e + .5, .06, -.4)
        for e in (2, 6): hit(clap, b, e, .22)
        for e, m in ((0, low), (3, low + 7), (4, low), (7, low + 12)): hit(bass(m, E * .85), b, e, .34)
        if last: [hit(conga(f), b, 6 + k / 2, .34) for k, f in enumerate((330, 294, 247, 220))]
    else:  # bubbles: slow and deep, snapping fingers, bubbles that answer
        for e, v in ((0, .74), (2.5, .42), (5, .52)): hit(kick, b, e, v)
        for e in (4,): hit(snap, b, e, .42, .1); hit(clap, b, e, .26, -.1)
        for k, e in enumerate((1, 2.5, 3, 6.5, 7)): hit(bubble(440 * 2 ** ((tri[(k + b) % 3] - 69) / 12)), b, e, .20, (-.5, .4, .1, -.3, .5)[k])
        for e in range(8): hit(tsk, b, e, .05 if e % 2 else .09, .3)
        for e, m, d in ((0, low, 2.2), (2.5, low, .5), (5, low + 7, 1), (6, low + 12, .9)): hit(bass(m, E * d), b, e, .38)
# Small speakers play no deep notes: there the light drums have to carry the beat
LIFT = ((1.05, 1.7), (1.3, 2.1), (1.25, 2.1))[WHICH]; drums = [(x, t, v * LIFT[0 if x is kick or len(x) != len(T) else 1], p) for x, t, v, p in drums]
L = 8 * BAR; end = L + .9; mix = render(notes, L, drums)[:int(end * SR)]; fade = int(.8 * SR); mix[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5
mix = np.tanh(mix / np.abs(mix).max() * 1.5); mix *= .8 / np.abs(mix).max(); save(np.concatenate([np.zeros((int(.3 * SR), 2)), mix]), os.environ.get('OUT', 'disco.mp3'), '112k')
if 'BEAT' in os.environ: sys.exit()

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
