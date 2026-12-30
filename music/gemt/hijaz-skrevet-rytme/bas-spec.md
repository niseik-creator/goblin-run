Egyptian Electro – Bass Programming

General settings

* Tempo: 96 BPM
* Pattern length: 8 bars
* Resolution: 16 steps per bar
* Step duration: 156.25 ms
* Swing: 0%
* Bars 1–4: Eb
* Bars 5–8: F

Bars 1–4

Step	Note	MIDI	Length in steps
1	Eb2	39	1.8
4	Eb2	39	0.8
7	Eb3	51	0.8
9	Eb2	39	1.6
12	Eb2	39	0.8
14	Eb3	51	0.75
16	Eb2	39	0.67

Bars 5–8

Step	Note	MIDI	Length in steps
1	F2	41	1.8
4	F2	41	0.8
7	F3	53	0.8
9	F2	41	1.6
12	F2	41	0.8
14	F3	53	0.75
16	F2	41	0.67

Sequencer JSON

Format: [step, MIDI note, length in steps].

{
  "bpm": 96,
  "stepsPerBar": 16,
  "patterns": {
    "A": [[1,39,1.8],[4,39,0.8],[7,51,0.8],[9,39,1.6],[12,39,0.8],[14,51,0.75],[16,39,0.67]],
    "B": [[1,41,1.8],[4,41,0.8],[7,53,0.8],[9,41,1.6],[12,41,0.8],[14,53,0.75],[16,41,0.67]]
  },
  "arrangement": ["A","A","A","A","B","B","B","B"]
}

Bass synthesizer settings

* Oscillator: Additive synthesis with 10 sine harmonics.
* Harmonic amplitude: 1 / harmonicNumber.
* Odd harmonics multiplier: 1.0.
* Even harmonics multiplier: -0.65.
* Additional fundamental sine oscillator: gain 0.53.
* Low-pass Butterworth filter: 1500 Hz.
* Filter slope: 12 dB/octave.
* Saturation: tanh, drive 1.3.
* Attack: 4 ms.
* Exponential amplitude envelope: exp(-5.5 × time).
* Ending fade: 10 ms.
* Mix gain: 0.31.
* Pan: Center.
* No reverb, delay or portamento.

Sound character

Deep, dry, punchy oldschool analog electro bass with short notes, a strong fundamental and rhythmic octave jumps.

The sequence and sound settings are taken directly from the original Egyptian Electro audio generation.
