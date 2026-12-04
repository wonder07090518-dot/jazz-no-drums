import fs from "node:fs";
import assert from "node:assert/strict";
import { generate } from "../src/generators/index.js";
import { expand } from "../src/arrangement/expand.js";
const songs = JSON.parse(fs.readFileSync("data/library.json"));
let cases = 0,
  notes = 0;
const counts = {};
for (const song of songs) {
  const bars = expand(song, { choruses: 2 });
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
    try {
      let events = generate(bars, style, 50, 42);
      assert.ok(events.length);
      for (const e of events) {
        assert.ok([e.t, e.dur, e.note, e.vel].every(Number.isFinite));
        assert.ok(e.t >= 0 && e.dur > 0 && e.vel > 0 && e.vel <= 127);
        assert.ok(e.channel === 0 || e.channel === 1);
        assert.ok(
          e.note >= (e.channel ? 28 : 48) && e.note <= (e.channel ? 55 : 72),
        );
      }
      cases++;
      notes += events.length;
      counts[style] = (counts[style] || 0) + 1;
    } catch (e) {
      console.error(`${song.title} / ${style}: ${e.stack}`);
      process.exitCode = 1;
    }
  }
}
console.log(
  JSON.stringify(
    { songs: songs.length, cases, events: notes, byStyle: counts },
    null,
    2,
  ),
);
