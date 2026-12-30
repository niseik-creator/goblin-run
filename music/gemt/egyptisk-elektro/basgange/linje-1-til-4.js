/** The bass of beat 2: dry, and few notes, round F. Four lines of two bars to choose from: [step, note, length in steps]; `ape`: the steps on which the ape has it, in both bars alike, far enough apart to turn in between.
 *  The one Gb is the colour of the scale; it never falls together with an F of the tune (src/oud.js). */
export const LINES = {
  1: { ape: [1, 7, 12], bars: [[[1, 41, 1], [4, 41, 1], [7, 53, 1], [10, 41, 1], [12, 53, 1], [15, 41, 1]], [[1, 41, 1], [4, 41, 1], [7, 53, 1], [10, 41, 1], [12, 53, 1], [15, 41, 1]]] }, // only F, in leaps of an octave
  2: { ape: [1, 7, 12], bars: [[[1, 41, 1], [6, 41, 1], [7, 41, 1], [12, 41, 1], [16, 42, 1]], [[1, 41, 1], [6, 41, 1], [7, 41, 1], [12, 41, 1], [16, 42, 1]]] }, // F, and a Gb just before the one
  3: { ape: [1, 7, 12], bars: [[[1, 41, 2], [7, 41, 1], [11, 42, 1], [12, 41, 1], [15, 39, 1]], [[1, 41, 2], [7, 41, 1], [11, 42, 1], [12, 41, 1], [15, 39, 1], [16, 39, 1]]] }, // a small figure: F, Gb, F, Eb
  4: { ape: [1, 7, 14], bars: [[[1, 41, 2], [7, 41, 1], [14, 39, 1]], [[1, 41, 2], [7, 41, 1], [11, 44, 1], [14, 39, 1]]] }, // hardly anything, always together with the kick
};
