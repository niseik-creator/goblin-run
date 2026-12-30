Egyptian Melody

Tempo: 96 BPM
Scale: F Hijaz
Length: 8 bars
Resolution: 16 steps per bar

Format: [Step, MIDI note, note length in steps]

[
  [[1,63,2.4],[4,66,0.85],[6,69,0.85],[7,70,2.2],[11,69,0.85],[12,66,2.2],[15,65,1.3]],
  [[1,63,2.6],[6,66,0.85],[7,65,1],[9,63,2],[12,61,0.85],[14,63,2]],
  [[1,70,1.7],[4,69,0.85],[6,66,0.85],[7,65,2.3],[11,66,0.85],[13,69,0.85],[14,70,2]],
  [[1,73,2],[4,70,1],[6,69,1],[8,66,2],[11,65,1],[13,63,2],[16,66,0.8]],
  [[1,65,2.4],[4,66,0.85],[6,69,0.85],[7,72,2.2],[11,70,0.85],[12,69,2.2],[15,66,1.3]],
  [[1,65,2.6],[6,69,0.85],[7,66,1],[9,65,2],[12,63,0.85],[14,65,2]],
  [[1,72,1.7],[4,73,0.85],[6,72,0.85],[7,70,2.3],[11,69,0.85],[13,66,0.85],[14,65,2]],
  [[1,69,2],[4,70,1],[6,69,1],[8,66,2],[11,65,1],[13,63,1],[15,65,1.7]]
]

---

Egyptian Electro Lead – Sound Design

A vintage, monophonic, nasal, reed-like synthesizer lead with a bright, slightly aggressive and exotic character.

Oscillators

* Additive synthesis using 10 sine harmonics.
* Harmonic amplitude: 1 / harmonicNumber^0.87.
* Odd harmonics at full relative amplitude.
* Even harmonics reduced to 22% of their relative amplitude.
* Additional FM sine oscillator with a 2:1 modulation ratio.
* FM modulation index: 0.85.
* FM component gain: 0.22.

Filter

* Low-pass filter.
* Cutoff: 3200 Hz.
* Slope: 12 dB/octave.
* No additional resonance.

Amplitude envelope

* Attack: 11 ms.
* Decay time constant: 100 ms.
* Sustain factor: 58%.
* Release time constant: 13 ms.

Pitch articulation

Each note begins slightly below its target pitch and quickly bends upwards.

* Initial pitch offset: -46 cents.
* Pitch recovery time constant: 24 ms.
* Vibrato frequency: 5.5 Hz.
* Vibrato depth: ±18 cents.
* Vibrato starts 70 ms after note onset.
* Vibrato gradually fades in over a 55 ms time constant.

Effects

* Gentle soft saturation using tanh with a drive of 1.1.
* First stereo echo: 234.375 ms, gain 17%, panned right.
* Second stereo echo: 468.75 ms, gain 7.5%, panned left.
* No additional reverb.

Desired sound character

* Early 1980s electro synthesizer.
* Egyptian-inspired reed and flute characteristics.
* Sharp, nasal and expressive.
* Slightly robotic but with organic pitch movement.
* Short, clearly articulated notes.
* Vintage electronic texture rather than a modern EDM lead.

The sound is entirely synthesized, with no samples or recordings of acoustic instruments.
