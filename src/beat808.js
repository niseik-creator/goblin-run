// The beat of the totem pole: one bar of sixteen straight steps, shared among seven faces. A link stands still with its face
// at the front while its sound is heard; then it turns once, quickly, and is back exactly on its next step. tools/beat808.py reads the tempo and the steps from here.
export const BPM = 96;
/** Which face plays what. Steps from 1 to 16. The closed hat is shared by two, or that face would spin too fast to be seen. */
export const PARTS = {
  gorilla: { sound: 'kick', steps: [1, 4, 7, 11, 14] },
  grandfather: { sound: 'snare', steps: [5, 13] },
  cat: { sound: 'clap', steps: [5, 13] },
  mushroom: { sound: 'closed', steps: [1, 5, 9, 13] },
  fox: { sound: 'closed', steps: [3, 7, 11, 15] },
  dino: { sound: 'open', steps: [8, 16] },
  sheep: { sound: 'cowbell', steps: [3, 10, 15] },
};

/** How much of the time to its next step a face stands still, and the longest it does, in steps. The rest is for the turn. */
export const HOLD = .5, MOST = 3.5;
/** The turn: the share in which it gets going, softly, and the share in which it stops, firmly. In between it goes evenly, so that one can follow it. */
const START = .35, STOP = .20;

const TAU = Math.PI * 2, ramp = (x) => x * x * x * (1 - x / 2); // what is covered while the speed swells from nothing to full
const turn = (t) => ((t < START ? START * ramp(t / START) : t > 1 - STOP ? 1 - START / 2 - STOP / 2 - STOP * ramp((1 - t) / STOP) : t - START / 2)) / (1 - START / 2 - STOP / 2);
/** Which of its sounds was the last at `step`, how long ago (`t`), how long it stands and how long it is until the next. */
function since(id, step) {
  const { steps } = PARTS[id], n = steps.length, first = steps[0] - 1, bar = Math.floor((step - first) / 16), s = step - bar * 16; let i = n - 1; while (steps[i] - 1 > s) i--;
  const gap = (i + 1 < n ? steps[i + 1] : steps[0] + 16) - steps[i]; return { count: bar * n + i, t: s - steps[i] + 1, gap, hold: Math.min(gap * HOLD, MOST) };
}
/** How far the link has turned (radians, never backwards) at `step`: sixteenths since the start of the beat. A multiple of a whole turn means: face to the front, as on each of its steps and for `hold` after it. */
export function angle(id, step) { const { count, t, gap, hold } = since(id, step); return TAU * (count + (t <= hold ? 0 : turn((t - hold) / (gap - hold)))); }
/** 1 when its sound comes, down to 0 while it stands, and 0 while it turns. */
export function shine(id, step) { const { t, hold } = since(id, step); return Math.max(0, 1 - t / hold); }
