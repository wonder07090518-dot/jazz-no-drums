import { context, current, event, swung } from "./common.js";

// Four characteristic chord tones, including alterations absent from basic shells.
export function voicingIntervals(c) {
  const s = c.suffix ?? "";
  if (c.quality === "half-diminished") return [3, 6, 10, 12];
  if (c.quality === "diminished") return [3, 6, 9, 12];
  if (c.quality === "suspended") return [5, 7, 10, 14];
  if (/m6/i.test(s)) return [3, 7, 9, 14];
  if (/6/.test(s) && !/7/.test(s)) return [4, 7, 9, 14];
  if (c.quality === "minor") return [3, 7, /maj/i.test(s) ? 11 : 10, 14];
  if (c.quality === "major" || /maj|M/.test(s))
    return [4, /#11/.test(s) ? 18 : 7, 11, 14];
  return [
    4,
    10,
    /#9/.test(s) ? 15 : /b9|alt/.test(s) ? 13 : 14,
    /b13|alt/.test(s) ? 20 : /#5/.test(s) ? 8 : 21,
  ];
}
export function voicing(c, previous = []) {
  const pcs = voicingIntervals(c).map((n) => (c.root + n) % 12);
  const candidates = [];
  // Enumerate close-position inversions and minimize voice movement.
  for (let inversion = 0; inversion < pcs.length; inversion++) {
    const order = pcs.slice(inversion).concat(pcs.slice(0, inversion));
    for (let first = 48; first <= 69; first++) {
      if (first % 12 !== order[0]) continue;
      const notes = [first];
      for (const pc of order.slice(1)) {
        let n = notes.at(-1) + 1;
        while (n % 12 !== pc) n++;
        notes.push(n);
      }
      if (notes.at(-1) <= 72) candidates.push(notes);
    }
  }
  const cost = (notes) =>
    notes.reduce(
      (sum, n, i) => sum + Math.abs(n - (previous[i] ?? 52 + i * 4)),
      0,
    ) +
    Math.max(0, notes.at(-1) - 69) * 2;
  return candidates.sort((a, b) => cost(a) - cost(b))[0] ?? [];
}
const swingPatterns = [
  [0, 1.5],
  [0.5, 2.5],
  [0, 2.5],
  [1.5, 3],
  [1, 3.5],
  [0.5, 2, 3.5],
];
function rhythm(style, index, random, last) {
  if (style === "ballad") return index % 3 === 1 ? [0] : [0, 2];
  if (style === "waltz") return index % 4 === 3 ? [1] : [1, 2];
  if (style === "bossa")
    return index % 2 ? [0.5, 1.5, 2.5, 3.5] : [0, 1.5, 2.5, 3.5];
  if (style === "latin" || style === "samba")
    return index % 2 ? [0.5, 1.5, 2, 3.5] : [0, 1, 1.5, 2.5];
  if (style === "even8") return index % 2 ? [0.5, 2, 3.5] : [0, 1.5, 3];
  let choice = Math.floor(random() * swingPatterns.length);
  if (choice === last) choice = (choice + 1) % swingPatterns.length;
  return { hits: index % 16 === 15 ? [1.5] : swingPatterns[choice], choice };
}
export function comping(bars, style = "swing", swing = 50, seed = 1) {
  const out = [];
  let previous = [],
    last = -1;
  for (const x of context(bars, seed)) {
    if (x.bar.part === "solo") continue;
    const selected = rhythm(style, x.index, x.random, last);
    const hits = Array.isArray(selected) ? selected : selected.hits;
    if (!Array.isArray(selected)) last = selected.choice;
    for (const t of hits.filter((t) => t < x.beats)) {
      const c = current(x.bar, t, x.beats);
      if (c.noChord) continue;
      const notes = voicing(c, previous);
      previous = notes;
      const pos = ["swing", "blues", "twoFeel"].includes(style)
        ? swung(t, swing, x.bar.bpm)
        : t;
      const roll = style === "ballad" ? (0.032 * (x.bar.bpm ?? 120)) / 60 : 0;
      const duration =
        style === "ballad"
          ? 1.5
          : style === "waltz" || style === "even8"
            ? 0.3
            : 0.45 + x.random() * 0.25;
      notes.forEach((note, i) => {
        const onset = pos + i * roll;
        if (onset < x.beats)
          out.push(
            event(
              x.offset + onset,
              Math.min(duration, x.beats - onset),
              0,
              note,
              style === "ballad" ? 56 : 68,
              x.random,
              x.bar.bpm,
            ),
          );
      });
      if (style === "ballad" && x.index % 4 === 2 && t === 0) {
        const note = 60 + ((c.root + 2) % 12);
        out.push(
          event(
            x.offset + Math.min(x.beats - 0.1, pos + 0.7),
            0.35,
            0,
            note,
            53,
            x.random,
            x.bar.bpm,
          ),
        );
      }
    }
  }
  return out;
}
export default comping;
