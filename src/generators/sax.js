import { current, nearest, rng, swung } from './common.js';

const swingStyles = new Set(['swing', 'blues', 'twoFeel', 'ballad']);
export const SAX_CHANNEL = 2;
export const TENOR_SAX_PROGRAM = 66;

// Choose one octave displacement for the entire tune, preserving its contour.
export function saxOctave(notes, transpose = 0) {
  if (!notes.length) return 0;
  let best = 0, score = -Infinity;
  for (let shift = -120; shift <= 120; shift += 12) {
    const inRange = notes.filter(n => n + transpose + shift >= 46 && n + transpose + shift <= 79).length;
    const center = notes.reduce((a, n) => a + n + transpose + shift, 0) / notes.length;
    const value = inRange * 1000 - Math.abs(center - 62.5);
    if (value > score) { score = value; best = shift; }
  }
  return best;
}
function finish(events) {
  events.sort((a, b) => a.t - b.t);
  for (let i = 0; i + 1 < events.length; i++) {
    const gap = events[i].note === events[i + 1].note ? 0.05 : 0;
    events[i].dur = Math.max(0, Math.min(events[i].dur, events[i + 1].t - events[i].t - gap));
  }
  return events.filter(e => e.dur > 0);
}
export function melodyEvents(melody, bars, {style = 'swing', swing = 50, seed = 1, startBar = 0, transpose = 0} = {}) {
  if (!melody?.notes?.length) return [];
  const random = rng(seed), shift = saxOctave(melody.notes.map(n => n.note), transpose), out = [];
  let offset = 0, index = startBar, previousChorus;
  for (const bar of bars) {
    if (previousChorus !== undefined && bar.chorus !== undefined && bar.chorus !== previousChorus) index = 0;
    const sourceBar = bar.songIndex ?? index;
    const beats = bar.beats ?? 4;
    if (bar.part !== 'solo') for (const n of melody.notes) {
      if (n.bar !== sourceBar || n.beat < 0 || n.beat >= beats) continue;
      const bpm = bar.bpm ?? 120;
      const pos = swingStyles.has(style) ? swung(n.beat, swing, bpm) : n.beat;
      const jitter = (random() * 16 - 8) * bpm / 60000;
      const t = Math.max(offset, Math.min(offset + beats - 0.0001, offset + pos + jitter));
      const dur = Math.min(n.dur * 0.92, offset + beats - t);
      out.push({t, dur, channel: SAX_CHANNEL, note: n.note + transpose + shift, vel: Math.round(Math.min(100, 70 + random() * 20 + Math.min(8, n.dur * 3) + (n.beat === 0 ? 2 : 0)))});
    }
    offset += beats; index++; previousChorus = bar.chorus;
  }
  return finish(out);
}
export function improvSax(bars, {style = 'swing', swing = 50, seed = 1, density = 0.7} = {}) {
  const random = rng(seed), out = [];
  let offset = 0, previous = 62, phrase = 2 + Math.floor(random() * 3), breath = false;
  for (const bar of bars) {
    const beats = bar.beats ?? 4, bpm = bar.bpm ?? 120;
    if (bar.part !== 'solo' && !breath) {
      const step = style === 'ballad' ? 1 : 0.5;
      for (let p = 0; p < beats; p += step) {
        if (random() > Math.max(0, Math.min(1, density))) continue;
        const c = current(bar, p, beats);
        if (c.noChord || !c.pitchClasses?.length) continue;
        const pcs = c.pitchClasses.filter(Number.isFinite);
        if (!pcs.length) continue;
        const pc = pcs[Math.floor(random() * pcs.length)];
        previous = nearest(pc, previous + Math.round((random() - 0.5) * 7), 46, 79);
        const pos = swingStyles.has(style) ? swung(p, swing, bpm) : p;
        out.push({t: offset + pos, dur: Math.min(step * 0.92, offset + beats - offset - pos), channel: SAX_CHANNEL, note: previous, vel: Math.round(70 + random() * 25)});
      }
    }
    if (breath) { breath = false; phrase = 2 + Math.floor(random() * 3); }
    else if (--phrase <= 0) breath = true;
    offset += beats;
  }
  return finish(out);
}
