/** The bass of beat 2: dry, few notes, together with the kick. Lines to choose from: [step, note, length in steps] for every bar; `ape`: the steps on which the ape has it, alike in all bars and far enough apart to turn in between.
 *  Line 4 stays on F for two bars. Its children have eight: four on F and four on another note, in the same rhythm, with a small quick burst somewhere, and a step that leads over at the end of 4 and 8.
 *  They go to Bb, Ab and Eb, as these are the notes of the scale that have no neighbour half a step away: so the tune (src/oud.js) and all the others can go on as they are. */
const times = (bar, last) => [bar, bar, bar, last], pair = (a, b, last) => [a, b, a, last];
export const LINES = {
  '4': { ape: [1, 7, 14], bars: [[[1, 41, 2], [7, 41, 1], [14, 39, 1]], [[1, 41, 2], [7, 41, 1], [11, 44, 1], [14, 39, 1]]] },
  // Two quick ones just before the one. To Bb
  '4a': { ape: [1, 7, 14], bars: [
    ...times([[1, 41, 2], [7, 41, 1], [14, 39, 1], [15, 41, 1], [16, 41, 1]], [[1, 41, 2], [7, 41, 1], [14, 39, 1], [15, 41, 1], [16, 44, 1]]),
    ...times([[1, 46, 2], [7, 46, 1], [14, 44, 1], [15, 46, 1], [16, 46, 1]], [[1, 46, 2], [7, 46, 1], [14, 44, 1], [15, 46, 1], [16, 42, 1]])] },
  // Three quick ones after the snare. To Ab
  '4b': { ape: [1, 7, 14], bars: [
    ...times([[1, 41, 2], [6, 41, 1], [7, 41, 1], [8, 44, 1], [14, 39, 1]], [[1, 41, 2], [6, 41, 1], [7, 41, 1], [8, 44, 1], [14, 39, 1], [16, 42, 1]]),
    ...times([[1, 44, 2], [6, 44, 1], [7, 44, 1], [8, 46, 1], [14, 39, 1]], [[1, 44, 2], [6, 44, 1], [7, 44, 1], [8, 46, 1], [14, 39, 1], [16, 42, 1]])] },
  // Down, up, down an octave in every other bar. To Eb
  '4c': { ape: [1, 7, 14], bars: [
    ...pair([[1, 41, 2], [7, 41, 1], [14, 39, 1]], [[1, 41, 2], [7, 41, 1], [8, 53, 1], [9, 41, 1], [14, 39, 1]], [[1, 41, 2], [7, 41, 1], [8, 53, 1], [9, 41, 1], [14, 39, 1], [16, 41, 1]]),
    ...pair([[1, 39, 2], [7, 39, 1], [14, 34, 1]], [[1, 39, 2], [7, 39, 1], [8, 51, 1], [9, 39, 1], [14, 34, 1]], [[1, 39, 2], [7, 39, 1], [8, 51, 1], [9, 39, 1], [14, 34, 1], [16, 42, 1]])] },
  // As bare as 4, and three quick ones only in bars 2 and 4. To the low Bb
  '4d': { ape: [1, 7, 14], bars: [
    ...pair([[1, 41, 2], [7, 41, 1], [14, 39, 1]], [[1, 41, 2], [7, 41, 1], [12, 44, 1], [13, 44, 1], [14, 39, 1]], [[1, 41, 2], [7, 41, 1], [12, 44, 1], [13, 44, 1], [14, 39, 1], [16, 36, 1]]),
    ...pair([[1, 34, 2], [7, 34, 1], [14, 41, 1]], [[1, 34, 2], [7, 34, 1], [12, 39, 1], [13, 39, 1], [14, 41, 1]], [[1, 34, 2], [7, 34, 1], [12, 39, 1], [13, 39, 1], [14, 41, 1], [16, 39, 1]])] },
};
