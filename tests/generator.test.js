import { test } from "node:test";
import assert from "node:assert/strict";
import { generate } from "../src/generators/index.js";
import { parseBars } from "../tools/build-library.mjs";
test("种子、摇摆、音域、连续性与齐奏", () => {
  let bars = Array.from({ length: 24 }, (_, i) => ({
    beats: i % 2 ? 3 : 4,
    chords: parseBars(["Cmaj7,Dm7,G7", "Fmaj7", "Bb7,Eb7"][i % 3])[0],
    bpm: 140,
    final: i === 23,
  }));
  let a = generate(bars, "swing", 50, 42),
    b = generate(bars, "swing", 50, 43);
  assert.deepEqual(a, generate(bars, "swing", 50, 42));
  assert.notDeepEqual(a, b);
  let bass = a.filter((e) => e.channel === 1);
  assert.ok(
    bass.slice(1).filter((e, i) => Math.abs(e.note - bass[i].note) <= 7)
      .length /
      (bass.length - 1) >=
      0.9,
  );
  assert.ok(
    a.every(
      (e) =>
        e.channel !== 9 &&
        e.note >= (e.channel ? 28 : 48) &&
        e.note <= (e.channel ? 55 : 72),
    ),
  );
  let t = bars.slice(0, -1).reduce((n, x) => n + x.beats, 0);
  assert.ok(a.some((e) => e.t === t && e.channel === 0));
  assert.ok(a.some((e) => e.t === t && e.channel === 1));
  assert.notDeepEqual(
    generate(bars, "swing", 0, 42),
    generate(bars, "swing", 100, 42),
  );
});
