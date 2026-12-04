import { context, current, event, nearest } from "./common.js";

// Each pair is an onset and its harmonic role; Latin figures repeat over two bars.
function figure(kind, index, beats) {
  if (kind === "twoFeel" || kind === "ballad")
    return [
      [0, 0, 1.7],
      [2, 7, 1.7],
    ];
  if (kind === "bossa")
    return index % 2
      ? [
          [0, 0, 1.5],
          [1.5, 7, 0.5],
          [2, 0, 1],
          [3, 7, 0.8],
        ]
      : [
          [0, 0, 1.5],
          [1.5, 7, 0.5],
          [2, 0, 1.5],
          [3.5, 7, 0.4],
        ];
  if (kind === "latin" || kind === "samba")
    return [
      [0, 0, 0.45],
      [1.5, 7, 0.4],
      [2, 0, 0.7],
      [3.5, 7, 0.4],
    ];
  if (kind === "waltz")
    return index % 4 === 3
      ? [
          [0, 0, 1.8],
          [2, -1, 0.8],
        ]
      : [[0, 0, 2.7]];
  return Array.from({ length: Math.ceil(beats * 2) }, (_, i) => [
    i / 2,
    [0, 7, 0, 12, 0, 7, 12, 7][i % 8],
    0.42,
  ]);
}
export function bassPattern(bars, kind, seed = 1) {
  const out = [];
  let prev = 40;
  for (const x of context(bars, seed)) {
    if (x.bar.part === "solo") continue;
    const hits = figure(kind, x.index, x.beats).filter(([t]) => t < x.beats);
    // Guarantee a root when a chord changes between the normal pattern onsets.
    for (const [i, c] of (x.bar.chords || []).entries()) {
      const t =
        (typeof c === "string"
          ? i / x.bar.chords.length
          : (c.start ?? i / x.bar.chords.length)) * x.beats;
      if (t > 0 && !hits.some((h) => Math.abs(h[0] - t) < 0.001))
        hits.push([t, 0, 0.7]);
      else if (t > 0) hits.find((h) => Math.abs(h[0] - t) < 0.001)[1] = 0;
    }
    hits.sort((a, b) => a[0] - b[0]);
    hits.forEach(([t, interval, dur], i) => {
      let c = current(x.bar, t, x.beats);
      if (c.noChord) return;
      if (kind === "waltz" && interval === -1)
        c = current(bars[x.index + 1] ?? x.bar, 0);
      if (c.noChord) return;
      const target = interval === 12 ? prev + 12 : prev;
      const note = nearest((c.bass ?? c.root) + interval, target);
      const next = hits[i + 1]?.[0] ?? x.beats;
      out.push(
        event(
          x.offset + t,
          Math.max(0.05, Math.min(dur, next - t, x.beats - t)),
          1,
          note,
          kind === "ballad" ? 80 : t === 0 ? 100 : 90,
          x.random,
          x.bar.bpm,
        ),
      );
      prev = note;
    });
  }
  return out;
}
