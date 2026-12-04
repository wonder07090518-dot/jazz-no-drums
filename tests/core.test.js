import { test } from "node:test";
import assert from "node:assert/strict";
import { parseChord } from "../src/theory/chord.js";
import { parseBars, parseSong, difficulty } from "../tools/build-library.mjs";
import { generate } from "../src/generators/index.js";
import { expand } from "../src/arrangement/expand.js";
test("四十余种和弦写法", () => {
  const chords = [
    "C",
    "Cm",
    "C7",
    "Cm7",
    "Cmaj7",
    "C6",
    "Cm6",
    "C9",
    "Cm9",
    "Cmaj9",
    "C11",
    "Cm11",
    "C13",
    "C7b9",
    "C7#9",
    "C7b13",
    "C7#11",
    "Cmaj7#11",
    "Cm7b5",
    "Cø7",
    "Cdim7",
    "Co7",
    "C07",
    "C0",
    "Caug",
    "C+",
    "C7#5",
    "C7b5",
    "C7alt",
    "C7sus",
    "Csus",
    "C9sus",
    "C13sus",
    "C69",
    "C6/9",
    "Cm69",
    "Cm/maj7",
    "Cadd9",
    "C/E",
    "Cm7/Bb",
    "F#maj7",
    "Bb7",
    "Eb7b9#5",
    "Abm7",
    "G7#5#9",
    "D7b9b13",
    "N.C.",
  ];
  for (const c of chords) assert.ok(parseChord(c));
  assert.deepEqual(parseChord("Cm7b5").pitchClasses, [0, 3, 6, 10]);
  assert.equal(parseChord("C/E").bass, 4);
  assert.deepEqual(parseChord("Cdim7").pitchClasses, [0, 3, 6, 9]);
  assert.throws(() => parseChord("nonsense"));
});
test("小节分割、延长与重复", () => {
  let b = parseBars("Dm7,,G7|Cmaj7|x");
  assert.equal(b.length, 3);
  assert.equal(b[0][0].duration, 2 / 3);
  assert.deepEqual(b[1], b[2]);
  assert.equal(parseBars("C7,(Ab0),G7")[0].length, 2);
});
test("曲库结构和难度", () => {
  let s = parseSong({
    Title: "Test",
    Sections: [
      {
        Label: "A",
        MainSegment: { Chords: "C|G7" },
        Endings: [{ Chords: "C" }, { Chords: "F" }],
      },
    ],
  });
  assert.equal(s.barCount, 6);
  assert.equal(s.sections[0].endings.length, 2);
  assert.ok(difficulty(s).score >= 0);
});
test("展开结尾和对奏", () => {
  let s = parseSong({
    Title: "Test",
    Sections: [
      {
        MainSegment: { Chords: "C|G7" },
        Endings: [{ Chords: "C" }, { Chords: "F" }],
      },
    ],
  });
  let b = expand(s, { choruses: 2, mode: "custom", bandBars: 2, soloBars: 1 });
  assert.deepEqual(
    b.map((x) => x.part),
    ["band", "band", "solo", "band", "band", "solo", "band", "band", "solo", "band", "band", "solo"],
  );
  assert.equal(b[2].chords[0].symbol, "C");
  assert.equal(b[5].chords[0].symbol, "F");
  assert.equal(expand(s, { mode: "trading2", first: "solo" })[0].part, "solo");
});
test("生成范围、连续性和无鼓", () => {
  let bars = Array.from({ length: 32 }, (_, i) => ({
    beats: 4,
    chords: parseBars(["Cmaj7", "Dm7", "G7", "Cmaj7"][i % 4])[0],
    part: i === 7 ? "solo" : "band",
  }));
  for (let style of [
    "swing",
    "twoFeel",
    "bossa",
    "latin",
    "samba",
    "ballad",
    "waltz",
    "even8",
  ]) {
    let events = generate(bars, style, 0.67, 42);
    assert.ok(events.length);
    assert.deepEqual(events, generate(bars, style, 0.67, 42));
    for (const e of events) {
      assert.ok([0, 1].includes(e.channel));
      assert.ok(e.dur > 0 && e.vel > 0 && e.vel <= 127);
      assert.ok(
        e.note >= (e.channel ? 28 : 48) && e.note <= (e.channel ? 55 : 72),
      );
      assert.ok(!(e.t >= 28 && e.t < 32));
    }
    if (style === "swing") {
      let bass = events.filter((e) => e.channel === 1);
      let small = bass
        .slice(1)
        .filter((e, i) => Math.abs(e.note - bass[i].note) <= 7);
      assert.ok(small.length / bass.length > 0.9);
    }
  }
});

test("段落重复与结尾按段内遍数展开", () => {
  const s = parseSong({Title:"repeat", Sections:[{Label:"A", Repeats:2, MainSegment:{Chords:"C|G7"}, Endings:[{Chords:"F"},{Chords:"C"}]}]});
  const bars = expand(s, {choruses:2});
  assert.equal(s.barCount, 9);
  assert.deepEqual(bars.slice(0,9).map(b=>b.chords[0].symbol), ["C","G7","F","C","G7","C","C","G7","C"]);
  assert.deepEqual(bars.slice(9).map(b=>b.chords[0].symbol), bars.slice(0,9).map(b=>b.chords[0].symbol));
  assert.equal(bars[6].sectionPass, 3);
});
