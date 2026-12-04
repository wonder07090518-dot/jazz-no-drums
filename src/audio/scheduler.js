export const beatSeconds = (bpm) =>
  60 / Math.max(30, Math.min(320, Number(bpm) || 120));
export function foldNote(note, channel, transpose = 0) {
  let n = note + Number(transpose || 0);
  const [low, high] = channel === 1 ? [28, 55] : channel === 2 ? [46, 79] : [48, 72];
  while (n < low) n += 12;
  while (n > high) n -= 12;
  return n;
}
export function beatTime(start, beat, bpm) {
  return start + beat * beatSeconds(bpm);
}
