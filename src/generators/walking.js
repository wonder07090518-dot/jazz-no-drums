import { context, current, event, nearest } from "./common.js";

const mod = (n) => ((n % 12) + 12) % 12;
function key(c) {
  return c.noChord ? "" : `${c.root}/${c.bass ?? ""}/${c.symbol ?? ""}`;
}
function notesFor(pcs) {
  const set = new Set(pcs.map(mod));
  return Array.from({ length: 28 }, (_, i) => i + 28).filter((n) =>
    set.has(n % 12),
  );
}
function choose(candidates, previous, direction, random, target, run = 0) {
  const scored = candidates
    .filter((n) => n !== previous)
    .map((n) => {
      const leap = Math.abs(n - previous);
      const edge = n < 33 ? (33 - n) * 2 : n > 48 ? (n - 48) * 2 : 0;
      const trend = Math.sign(n - previous) === direction ? 0 : 1.4;
      return {
        n,
        cost:
          leap +
          (leap > 7 ? 60 : 0) +
          (run >= 2 && Math.sign(n - previous) === direction ? 65 : 0) +
          edge +
          trend +
          (target == null ? 0 : Math.abs(n - target) * 0.3) +
          random() * 8,
      };
    });
  scored.sort((a, b) => a.cost - b.cost);
  return scored[0]?.n ?? previous;
}
export function walking(bars, style = "swing", swing = 50, seed = 1) {
  const out = [];
  let prev = 40,
    direction = 1, run = 0;
  for (const x of context(bars, seed)) {
    if (x.bar.part === "solo") continue;
    for (let beat = 0; beat < x.beats; beat++) {
      const c = current(x.bar, beat, x.beats);
      if (c.noChord) continue;
      const next =
        beat + 1 < x.beats
          ? current(x.bar, beat + 1, x.beats)
          : current(bars[x.index + 1] ?? x.bar, 0);
      const old = beat > 0 ? current(x.bar, beat - 1, x.beats) : null;
      const start = beat === 0 || key(old) !== key(c);
      const approach =
        !next.noChord && (beat + 1 >= x.beats || key(next) !== key(c));
      let note;
      if (start) {
        note = choose(notesFor([c.bass ?? c.root]), prev, direction, x.random, undefined, run);
      } else if (approach) {
        const root = next.bass ?? next.root;
        note = choose(
          notesFor([root - 1, root + 1]),
          prev,
          direction,
          x.random,
          nearest(root, prev),
          run,
        );
      } else if (beat === 2) {
        const intervals = c.intervals ?? [0, 4, 7, 10];
        note = choose(notesFor(intervals.filter(i => i !== 0).map(i => c.root + i)), prev, direction, x.random, undefined, run);
      } else {
        const intervals = c.intervals ?? [0, 4, 7, 10];
        const scale =
          c.quality === "minor" || c.quality === "half-diminished"
            ? [0, 2, 3, 5, 7, 9, 10]
            : [0, 2, 4, 5, 7, 9, 10];
        note = choose(
          notesFor([...intervals, ...scale].map((i) => c.root + i)),
          prev,
          direction,
          x.random,
          undefined,
          run,
        );
      }
      if (note !== prev) {
        const nextDirection = Math.sign(note - prev);
        run = nextDirection === direction ? run + 1 : 1;
        direction = nextDirection;
      }
      out.push(
        event(
          x.offset + beat,
          Math.min(beat === 1 && !approach && (x.bar.bpm ?? 120) < 200 && x.index % 32 === 15 ? 0.48 : 0.92, x.beats - beat),
          1,
          note,
          beat % 2 ? 90 : 100,
          x.random,
          x.bar.bpm,
        ),
      );
      prev = note;
      // Sparse triplet pickup, omitted at fast tempos.
      if (
        (x.bar.bpm ?? 120) <= 200 &&
        beat === 2 &&
        x.random() < 0.06 &&
        beat + 1 < x.beats
      ) {
        const ghost = Math.max(28, Math.min(55, note + (direction || 1)));
        out.push(
          event(
            x.offset + beat + 2 / 3,
            0.15,
            1,
            ghost,
            50,
            x.random,
            x.bar.bpm,
          ),
        );
      }
    }
  }
  return out;
}
export default walking;
