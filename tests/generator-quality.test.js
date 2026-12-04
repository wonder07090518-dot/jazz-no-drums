import { test } from "node:test";
import assert from "node:assert/strict";
import { generate } from "../src/generators/index.js";
import { walking } from "../src/generators/walking.js";
import { comping, voicingIntervals } from "../src/generators/comping.js";
import { swung } from "../src/generators/common.js";
import { parseChord } from "../src/theory/chord.js";

const bars = Array.from({ length: 48 }, (_, i) => ({
  beats: 4,
  chords: [parseChord(["Dm7", "G7", "Cmaj7"][i % 3])],
  bpm: 140,
}));
test("walking 根音、V 到 I 接近音、平滑与范围", () => {
  const notes = walking(bars, "swing", 50, 19).filter((e) => e.vel > 65);
  const leaps = notes.slice(1).map((e, i) => Math.abs(e.note - notes[i].note));
  assert.ok(leaps.filter((n) => n > 7).length / leaps.length < 0.05);
  assert.ok(leaps.filter((n) => n <= 4).length / leaps.length > 0.7);
  assert.ok(leaps.every((n) => n !== 0));
  for (let i = 0; i < bars.length; i++) {
    const root = notes.find((e) => Math.abs(e.t - i * 4) < 0.05);
    assert.equal(root.note % 12, bars[i].chords[0].root);
    if (i % 3 === 1) {
      const approach = notes.find((e) => Math.abs(e.t - (i * 4 + 3)) < 0.05);
      assert.ok([1, 2, 5, 7, 10, 11].includes(approach.note % 12));
    }
  }
});
test("每种风格范围与可复现性", () => {
  for (const style of [
    "swing",
    "twoFeel",
    "bossa",
    "latin",
    "samba",
    "ballad",
    "waltz",
    "even8",
  ]) {
    const events = generate(bars, style, 50, 27);
    assert.deepEqual(events, generate(bars, style, 50, 27));
    assert.ok(
      events.some((e) => e.channel === 0) &&
        events.some((e) => e.channel === 1),
    );
    assert.ok(
      events.every(
        (e) =>
          e.note >= (e.channel ? 28 : 48) && e.note <= (e.channel ? 55 : 72),
      ),
    );
  }
});
test("钢琴和声、变化的节奏、摇摆与快速收紧", () => {
  assert.deepEqual(voicingIntervals(parseChord("Dm7")), [3, 7, 10, 14]);
  assert.deepEqual(voicingIntervals(parseChord("G7alt")), [4, 10, 13, 20]);
  const same = Array.from({ length: 16 }, () => ({
    beats: 4,
    chords: [parseChord("Cmaj7")],
  }));
  const events = comping(same, "swing", 0, 3);
  const patterns = same.map((_, i) =>
    [
      ...new Set(
        events
          .filter((e) => Math.floor((e.t + 0.05) / 4) === i)
          .map((e) => Math.round((e.t - i * 4) * 2) / 2),
      ),
    ].join(","),
  );
  for (let i = 1; i < patterns.length; i++)
    assert.notEqual(patterns[i], patterns[i - 1]);
  assert.equal(swung(0.5, 0), 0.5);
  assert.ok(swung(0.5, 50) >= 0.62 && swung(0.5, 50) <= 0.667);
  assert.equal(swung(0.5, 100), 0.75);
  assert.ok(swung(0.5, 100, 250) < 0.75);
});

test('walking 百二十首固定种子指标与不规则小节', async () => {
  const { statistics } = await import('../tools/walking-stats.mjs');
  const { readFileSync } = await import('node:fs');
  const songs = JSON.parse(readFileSync(new URL('../data/library.json', import.meta.url))).filter(s => s.timeSignature === '4/4' && s.beats === 4).slice(0, 120);
  assert.equal(songs.length, 120);
  const m = statistics(songs);
  assert.ok(m.approach[0] / m.approach[1] >= .9);
  assert.ok(m.root[0] / m.root[1] >= .95);
  assert.ok(m.third[0] / m.third[1] >= .7);
  assert.ok(m.leap[0] / m.leap[1] < .03);
  assert.ok(m.runs * 100 / m.bars < 1);
  assert.ok(m.identical[0] / m.identical[1] < .02);
  const odd = [{beats:3,chords:['Dm7','G7'],bpm:120},{beats:3,chords:['Cmaj7'],bpm:120}];
  const result = walking(odd, 'swing', 50, 7);
  assert.ok(result.length && result.every(e => e.t >= 0 && e.t + e.dur <= 6.03));
  assert.ok(result.some(e => Math.abs(e.t-2) < .04 && e.note % 12 === 7));
});
