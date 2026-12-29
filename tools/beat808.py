"""Renders src/assets/beat808.mp3: two bars of the totem pole's beat, with tempo and steps from src/beat808.js.
No recordings are used. The sounds are models of the circuits of the Roland TR-808, after
  Werner, Abel, Smith: A physically-informed, circuit-bendable, digital model of the Roland TR-808 bass drum circuit, DAFx-14
  Werner, Abel, Smith: The TR-808 cymbal: a physically-informed, circuit-bendable, digital model, ICMC/SMC 2014 (six oscillators, two band-passes)
The spectra (LOOK) and decays are set to numbers measured on recordings of a real machine (Michael Fischer's set of 1994; "absolutely free", but
without a licence, so it was only measured).
Usage: python tools/beat808.py [<file for the six sounds one by one, then the beat>]   (needs numpy and ffmpeg)"""
import os, re, subprocess, sys
import numpy as np

SR = 44100; HERE = os.path.dirname(os.path.abspath(__file__)); js = open(f'{HERE}/../src/beat808.js').read(); BPM = float(re.search(r'BPM = ([\d.]+)', js)[1]); S = 60 / BPM / 4
STEPS = {}
for snd, steps in re.findall(r"sound: '(\w+)', steps: \[([\d, ]+)\]", js): STEPS.setdefault(snd, set()).update(int(x) - 1 for x in steps.split(','))
rng = np.random.default_rng(808); pi = np.pi; T = lambda d: np.arange(int(d * SR)) / SR; peak = lambda x: x / np.abs(x).max()
EDGE = [20, 80, 150, 250, 500, 1000, 2000, 4000, 8000, 12000, 20000]
# How the sound is spread over these bands, in dB below the whole
LOOK = {'snap': [-90, -90, -60, -45, -28, -14.5, -5.9, -5.4, -11.9, -16], 'clap': [-41, -43, -40, -26, -8.6, -3.1, -6.1, -10.1, -16.4, -20.6], 'closed': [-73, -74, -71, -67, -55, -43, -27, -5.6, -4.6, -4.4],
        'open': [-83, -83, -82, -78, -57, -39, -23.8, -2, -5.3, -11.6], 'cowbell': [-55, -52, -46, -20, -.3, -13, -20.5, -27, -34, -39]}
def shaped(x, look, ref=None):
    """Bends the spectrum smoothly until the bands lie as in `look`; `ref`: the part of the sound that is measured."""
    n = len(x); f = np.fft.rfftfreq(2 * n, 1 / SR); mid = np.sqrt(np.array(EDGE[:-1]) * EDGE[1:]); g = np.zeros(10); F = np.fft.rfft(x, 2 * n)
    for _ in range(14):
        y = np.fft.irfft(F * 10 ** (np.interp(np.log(f + 1), np.log(mid), g) / 20), 2 * n)[:n]; w = y if ref is None else y * ref; P = np.abs(np.fft.rfft(w, 2 * n)) ** 2
        have = 10 * np.log10([P[(f >= a) & (f < b)].sum() / P.sum() + 1e-12 for a, b in zip(EDGE, EDGE[1:])]); g = np.clip(g + .7 * (np.array(LOOK[look]) - have), -90, 60)
    return y
def square(f, t, duty=.5):  # without the overtones above hearing, so nothing folds back
    k = np.arange(1, int(19000 / f) + 1); a = np.sin(pi * k * duty) / k; ph = rng.uniform(0, 1); return sum(v * np.cos(2 * pi * m * (f * t + ph)) for m, v in zip(k, a) if abs(v) > 1e-6)

def kick():
    # A resonator at 49.6 Hz, thrown on by a pulse: for the first 6 ms it swings far quicker, then it sinks from about 65 Hz to its own note
    t = T(1.3); f = 49.6 + 21 * np.exp(-t / .027) + 260 * np.exp(-t / .002); x = np.sin(2 * pi * (.07 + np.cumsum(f) / SR)) * (.45 * np.exp(-t / .11) + .55 * np.exp(-t / .24)) * np.clip(t / .0004, 0, 1)
    click = np.exp(-t / .0020) * np.sin(2 * pi * 1100 * t) * .42                                              # the pulse itself leaks through the tone knob
    x = np.tanh(2.6 * x) / np.tanh(2.6) + click                                                                # a hot output: the overtones at 150 and 250 Hz that a phone can play
    return peak(x * np.clip((t[-1] - t) / .1, 0, 1))
def snare():
    t = T(.5); body = np.sin(2 * pi * 172.3 * t) * np.exp(-t / .025) + .64 * np.sin(2 * pi * 340.5 * t) * np.exp(-t / .021)
    snap = shaped(rng.standard_normal(len(t)), 'snap') ; snap *= np.exp(-t / .034); snap *= np.sqrt((body ** 2).sum() / (snap ** 2).sum()) * 10 ** (-1.3 / 20); return peak((body + snap) * np.clip(t / .0004, 0, 1))
def clap():
    # Three quick strokes 12 ms apart, then the last one with the room behind it
    t = T(.7); saw = sum(np.where((t >= a) & (t < a + .0118), np.exp(-(t - a) / .0034), 0) * v for a, v in ((0, .75), (.0118, .85), (.0236, .85))); q = np.maximum(0, t - .0354)
    e = saw + np.where(t >= .0354, .85 * np.exp(-q / .013) + .20 * np.exp(-q / .075), 0); e = np.convolve(e, np.hanning(27) / np.hanning(27).sum())[:len(t)]; return peak(shaped(rng.standard_normal(len(t)), 'clap', e) * e)
OSC = [205.3, 304.4, 369.6, 522.7, 540, 800]
def metal(look, t, e): return peak(shaped(sum(square(f, t) for f in OSC), look, e) * e)
def closed(): t = T(.16); return metal('closed', t, np.clip(t / .0006, 0, 1) * np.exp(-t / .0165) * np.clip((.16 - t) / .02, 0, 1))
def opened(): t = T(.6); return metal('open', t, np.clip(t / .0015, 0, 1) * np.exp(-t / .42) / (1 + np.exp((t - .46) / .02)))
def cowbell():
    t = T(.7); e = (.80 * np.exp(-t / .0125) + .24 * np.exp(-t / .105)) * np.clip(t / .0005, 0, 1); x = .28 * square(540, t, .44) + square(800, t, .5); return peak(shaped(x, 'cowbell', e) * e * np.clip((.7 - t) / .1, 0, 1))
MAKE = {'kick': kick, 'snare': snare, 'clap': clap, 'closed': closed, 'open': opened, 'cowbell': cowbell}
LEVEL = {'kick': 1, 'snare': .80, 'clap': .72, 'closed': .40, 'open': .36, 'cowbell': .46}   # the knobs of the machine
# What a new hit silences: the kick has one resonator, and a closed hat shuts the open one
CUT = {'kick': ['kick'], 'closed': ['closed', 'open'], 'open': ['closed', 'open'], 'snare': [], 'clap': [], 'cowbell': ['cowbell']}
N = 32; size = int(round(N * S * SR)); voices = {k: np.zeros(size * 2) for k in MAKE}; first = {k: f() for k, f in MAKE.items()}
for turn in (0, 1):  # the loop twice: the second time everything from the first still rings, as it will for ever after
    for s in range(N):
        at = int(round((s + N * turn) * S * SR)); now = [k for k in MAKE if s % 16 in STEPS[k]]
        for k in now:
            for c in CUT[k]: r = 200; voices[c][at - r if at > r else 0:at] *= np.linspace(1, 0, min(r, at)); voices[c][at:] = 0
        for k in now:
            x = MAKE[k]() if k not in ('kick', 'cowbell') else first[k]; n = min(len(x), size * 2 - at); voices[k][at:at + n] += x[:n]
warm = lambda x: np.tanh(x * 1.15) / np.tanh(1.15)
mix = warm(sum(v * LEVEL[k] for k, v in voices.items()) / 1.25) * .84; loop = mix[size:]; pad = int(.2 * SR)
def write(x, dst, rate): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, dst], input=x.astype(np.float32).tobytes(), check=True); print(dst, round(len(x) / SR, 2), 's', os.path.getsize(dst), 'bytes, peak', round(float(np.abs(x).max()), 2), 'rms', round(float(x.std()), 3))
if __name__ == '__main__':
    print(BPM, 'BPM', {k: sorted(s + 1 for s in v) for k, v in STEPS.items()})
    # A click marks where the file really begins (see `ready` in src/audio.js); .2 s of the loop repeated at both ends
    write(np.concatenate([np.zeros(int(.05 * SR)), np.full(40, .8), np.zeros(int(.15 * SR) - 40), loop[-pad:], loop, loop[:pad]]), f'{HERE}/../src/assets/beat808.mp3', '112k')
    if len(sys.argv) > 1:
        gap = lambda x, d: np.concatenate([x, np.zeros(max(0, int(d * SR) - len(x)))]); fade = np.concatenate([loop, loop, loop])[:int(15 * SR)]; fade[-pad:] *= np.linspace(1, 0, pad)
        write(np.concatenate([*(np.tile(gap(first[k] * .75, 1.3), 2) for k in MAKE), np.zeros(SR), fade]), sys.argv[1], '160k'); write(fade, os.path.join(os.path.dirname(sys.argv[1]), 'beat.mp3'), '160k')
