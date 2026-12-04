import { melodyEvents, improvSax } from "./sax.js";
import { walking } from "./walking.js";
import { twoFeel } from "./twoFeel.js";
import { bossa } from "./bossa.js";
import { latin } from "./latin.js";
import { samba } from "./samba.js";
import { ballad } from "./ballad.js";
import { waltz } from "./waltz.js";
import { even8 } from "./even8.js";
import { comping } from "./comping.js";
import { current, nearest, rng } from "./common.js";
import { parseChord } from "../theory/chord.js";
export function generate(bars, style = "swing", swing = 50, seed = 1) {
  const bass =
    {
      swing: walking,
      blues: walking,
      twoFeel,
      bossa,
      latin,
      samba,
      ballad,
      waltz,
      even8,
    }[style] || walking;
  let bassEvents = bass(bars, style, swing, seed);
  if (style === "twoFeel" && bars.some((b) => b.slowSwing && b.chorus > 1)) {
    let offset = 0,
      split = Infinity;
    for (const b of bars) {
      if (b.slowSwing && b.chorus > 1) {
        split = offset;
        break;
      }
      offset += b.beats ?? 4;
    }
    bassEvents = [
      ...bassEvents.filter((e) => e.t < split),
      ...walking(bars, style, swing, seed).filter((e) => e.t >= split),
    ];
  }
  let events = [
    ...bassEvents,
    ...comping(bars, style, swing, String(seed) + " piano"),
  ];
  let last = bars.at(-1);
  if (last?.final && last.part !== "solo") {
    let t = bars.slice(0, -1).reduce((n, b) => n + (b.beats ?? 4), 0),
      c = current(last, 0, last.beats ?? 4);
    if (/^[A-Ga-g][#b]?(?:m|min)?$/.test(last.key || ""))
      c = parseChord(
        last.key.replace(/min$/, "m") +
          (/m(?:in)?$/.test(last.key) ? "6" : "maj7"),
      );
    if (!c.noChord) {
      events = events.filter((e) => e.t < t);
      let r = rng(seed),
        chordEvents = comping(
          [{ ...last, chords: [c], part: "band" }],
          "ballad",
          swing,
          seed,
        ).filter((e) => e.t < 0.2);
      events.push({
        t,
        dur: last.beats ?? 4,
        channel: 1,
        note: nearest(c.root, 40),
        vel: 96,
      });
      for (const e of chordEvents)
        events.push({ ...e, t, dur: last.beats ?? 4 });
    }
  }
  let starts = [],
    offset = 0;
  for (const b of bars) {
    starts.push(offset);
    offset += b.beats ?? 4;
  }
  events = events.filter(
    (e) =>
      !bars.some(
        (b, i) =>
          b.part === "solo" &&
          e.t >= starts[i] &&
          e.t < starts[i] + (b.beats ?? 4),
      ),
  );
  return events.sort((a, b) => a.t - b.t);
}

// The caller chooses either a licensed head or explicitly labelled improvisation.
export function generateWithMelody(bars, {style = 'swing', swing = 50, seed = 1, melody, improv = false, ...options} = {}) {
  const sax = improv ? improvSax(bars, {style, swing, seed, ...options}) : melodyEvents(melody, bars, {style, swing, seed, ...options});
  return [...generate(bars, style, swing, seed), ...sax].sort((a, b) => a.t - b.t);
}
