import fs from "node:fs";
import path from "node:path";
import { melodyEvents } from "../src/generators/sax.js";
import { normalizeTitle } from "./lib/align.mjs";
import { generate } from "../src/generators/index.js";
import { expand } from "../src/arrangement/expand.js";

// Usage: node tools/dump-midi.mjs "Autumn Leaves" swing [bpm]
const [title = "Autumn Leaves", style = "swing", requestedBpm] =
  process.argv.slice(2);
const songs = JSON.parse(fs.readFileSync("data/library.json", "utf8"));
const song = songs.find((s) => s.title.toLowerCase() === title.toLowerCase());
if (!song) throw new Error(`找不到曲目：${title}`);
const bpm = Number(requestedBpm) || song.bpm || 120;
const bars = expand({ ...song, bpm }, { choruses: 2 });
const melodies = JSON.parse(fs.readFileSync("data/melodies.json", "utf8"));
const melody = melodies[normalizeTitle(song.title)];
const events = [...generate(bars, style, 50, 42), ...melodyEvents(melody, bars, {style, swing:50, seed:42})];
const ppq = 480;
const variable = (n) => {
  const bytes = [n & 127];
  while ((n >>= 7)) bytes.unshift((n & 127) | 128);
  return bytes;
};
const tempo = Math.round(60000000 / bpm);
const messages = [
  {
    tick: 0,
    data: [0xff, 0x51, 3, tempo >> 16, (tempo >> 8) & 255, tempo & 255],
  },
  { tick: 0, data: [0xc0, 0] },
  { tick: 0, data: [0xc1, 32] },
  { tick: 0, data: [0xc2, 66] },
];
for (const e of events) {
  messages.push({
    tick: Math.round(e.t * ppq),
    data: [0x90 + e.channel, e.note, e.vel],
  });
  messages.push({
    tick: Math.round((e.t + e.dur) * ppq),
    data: [0x80 + e.channel, e.note, 0],
  });
}
messages.sort(
  (a, b) => a.tick - b.tick || (a.data[0] & 0xf0) - (b.data[0] & 0xf0),
);
let previous = 0;
const track = [];
for (const message of messages) {
  track.push(...variable(message.tick - previous), ...message.data);
  previous = message.tick;
}
track.push(0, 0xff, 0x2f, 0);
const header = Buffer.from([
  0x4d,
  0x54,
  0x68,
  0x64,
  0,
  0,
  0,
  6,
  0,
  0,
  0,
  1,
  ppq >> 8,
  ppq & 255,
]);
const trackHeader = Buffer.alloc(8);
trackHeader.write("MTrk");
trackHeader.writeUInt32BE(track.length, 4);
const directory = "/workspace/jazz-minus-drums/midi-check";
fs.mkdirSync(directory, { recursive: true });
const filename = path.join(
  directory,
  `${song.title.replace(/[^a-z0-9]+/gi, "-")}-${style}.mid`,
);
fs.writeFileSync(
  filename,
  Buffer.concat([header, trackHeader, Buffer.from(track)]),
);
console.log(`${filename}: ${events.length} notes, ${bpm} BPM`);
