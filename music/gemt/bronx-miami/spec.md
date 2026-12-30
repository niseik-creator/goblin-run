Bronx Electro 1982 – Technical Handoff

1. General settings

* Genre: Oldschool Bronx Electro
* Aesthetic: Early 1980s electro
* Tempo: 96 BPM
* Original tempo: 126 BPM
* Key: F minor
* Time signature: 4/4
* Swing: 0%
* Steps per bar: 16
* Step duration: 156.25 ms
* Bar duration: 2.5 seconds
* Pattern length: 4 bars / 10 seconds
* Full arrangement: 16 bars / 40 seconds
* Audio format: Stereo WAV, 44.1 kHz, 16-bit PCM

All sequencer step numbers are 1-based.

2. TR-808 drum programming

Instrument	Bars 1–3	Bar 4
Kick	1, 4, 7, 11, 14	1, 7, 10, 12, 15, 16
Snare	5, 13	5, 13
Clap	5, 13	5, 13
Closed Hi-Hat	1, 3, 5, 7, 9, 11, 13, 15	Same
Open Hi-Hat	8, 16	Same
Cowbell	3, 10, 15	Same

Binary sequencer patterns

Kick A:  1001 0010 0010 0100
Kick B:  1000 0010 0101 0011
Snare:   0000 1000 0000 1000
Clap:    0000 1000 0000 1000
CH:      1010 1010 1010 1010
OH:      0000 0001 0000 0001
Cowbell: 0010 0000 0100 0010

Kick A is used in bars 1–3. Kick B is used in bar 4.

3. Four-bar electro bassline

Bar 1 – F minor

Step	Note	MIDI
1	F2	41
4	F2	41
7	F3	53
9	F2	41
11	C3	48
14	Eb2	39

Bar 2 – F minor variation

Step	Note	MIDI
1	F2	41
3	C3	48
6	F2	41
8	F3	53
11	Ab2	44
13	C3	48
16	E2	40

Bar 3 – Db variation

Step	Note	MIDI
1	Db2	37
4	Db2	37
7	Db3	49
10	Ab2	44
12	Db2	37
15	Eb2	39

Bar 4 – Eb variation

Step	Note	MIDI
1	Eb2	39
4	Bb2	46
7	Eb3	51
9	Eb2	39
12	C3	48
14	E2	40
16	F2	41

E natural acts as a chromatic passing note.

Bass sequence JSON

{
  "bpm": 96,
  "stepsPerBar": 16,
  "bass": [
    [[1,41],[4,41],[7,53],[9,41],[11,48],[14,39]],
    [[1,41],[3,48],[6,41],[8,53],[11,44],[13,48],[16,40]],
    [[1,37],[4,37],[7,49],[10,44],[12,37],[15,39]],
    [[1,39],[4,46],[7,51],[9,39],[12,48],[14,40],[16,41]]
  ]
}

Each pair represents [step, MIDI note].

4. Bass synthesis

Original synthesis parameters at 126 BPM:

* Up to 12 additive sine harmonics
* Harmonic amplitude: 1 / harmonic number
* Odd harmonics: positive polarity
* Even harmonics: negative polarity, multiplied by 0.65
* Low-pass filter: 1700 Hz
* Filter: Second-order Butterworth
* Saturation: tanh, drive 1.5
* Attack: 3 ms
* Exponential amplitude envelope: exp(-9 × time)
* Final release fade: 12 ms
* Voice gain: 0.39
* Pan: Center

Note duration:

* 180 ms on steps 1, 4, 7, 10, 13 and 16
* 105 ms on other active steps

At 96 BPM, proportional durations are approximately 236.25 ms and 137.81 ms.

Sound character: raw, dry, punchy, syncopated and robotic.

5. Orchestra stabs

Chord

F minor, with octave doubling.

Note	MIDI
F2	41
F3	53
C4	60
F4	65
Ab4	68
C5	72
F5	77

Stab programming

Bar	Active steps
1	1, 8, 12
2	4, 13
3	1, 7, 11
4	5, 11, 15

The same F-minor stab is used throughout all four bars.

Original stab synthesis

* Layered brass-like and string-like harmonics
* Three oscillator voices per note
* Oscillator detuning: approximately -0.6%, 0%, +0.6%
* Vibrato: 5 Hz
* Low-pass filter: 4500 Hz
* Attack: 9 ms
* Exponential decay time constant: 180 ms
* Additional fast decay after 320 ms
* Short stereo reflections: 37, 71, 113, 173 and 251 ms
* Soft saturation

In the final Bronx mix, the stab is converted to mono, normalized and shortened to 360 ms with an approximately 18 ms ending fade.

Mix gain: 0.24.

6. Futuristic robotic synth fills

Short FM-style synth notes appear in bars 2 and 4.

Step	Note	MIDI
6	F5	77
8	C5	72
15	Eb5	75

FM synthesis

* Carrier waveform: Sine
* Modulator waveform: Sine
* Modulator ratio: 2:1
* Modulation index: 2
* Duration: 90 ms at original tempo
* Attack: 3 ms
* Exponential envelope: exp(-35 × time)
* Gain: 0.13
* Pan: Right, +0.45

7. TR-808-inspired drum synthesis

Kick

* Sine oscillator
* Initial frequency: 150 Hz
* Final frequency: 45 Hz
* Exponential pitch sweep time constant: 23 ms
* Amplitude envelope: exp(-13 × time)
* Duration: 320 ms
* Mix gain: 0.85

Snare

* Tonal oscillator: Sine, 175 Hz
* High-pass filtered white noise: 1500 Hz
* Noise gain: 0.55
* Tonal gain: 0.35
* Envelope: exp(-24 × time)
* Duration: 200 ms
* Mix gain: 0.48

Clap

* Band-pass filtered white noise: 850–2600 Hz
* Three noise bursts at 0, 12 and 24 ms
* Additional exponential noise tail
* Duration: 240 ms
* Mix gain: 0.42
* Pan: +0.12

Closed hi-hat

* White noise
* High-pass filter: 7500 Hz
* Duration: 45 ms
* Envelope: exp(-65 × time)
* Gain: 0.18 on quarter-note beats, 0.13 on other active steps
* Pan: -0.20

Open hi-hat

* White noise
* High-pass filter: 6500 Hz
* Duration: 210 ms
* Envelope: exp(-17 × time)
* Gain: 0.15
* Pan: +0.25

Cowbell

* Two square-wave oscillators
* Oscillator frequencies: 540 Hz and 845 Hz
* Envelope: exp(-35 × time)
* Duration: 140 ms
* Mix gain: 0.12
* Pan: +0.25

8. Mix and master

* Dry, vintage electro sound
* Snare and clap layered on the same steps
* Centered kick and bass
* Slight stereo separation of percussion and synth fills
* Orchestra stab pan: -0.12
* Master soft saturation: tanh(signal × 0.9)
* Peak normalization: 95%

9. Audio references

* Original arrangement: bronx_electro_126.wav
* Slower version: bronx_electro_96.wav
* Original orchestra stab: electro_orchestra_stab_Fm.wav

10. Tempo conversion and accuracy

The 96 BPM WAV is the original 126 BPM arrangement time-stretched using Rubber Band, with pitch preservation.

The sequencer patterns and synthesis parameters above are taken from the original procedural composition. Direct synthesis at 96 BPM may sound slightly different from the time-stretched WAV because of envelope timing and time-stretch processing.

All musical patterns and sounds are original digital compositions. No samples from commercial records are used.
