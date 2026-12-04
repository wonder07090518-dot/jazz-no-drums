import { parseChord } from "../theory/chord.js";

// A local PRNG keeps an arrangement reproducible without global state.
export function rng(seed = 1) {
  let x =
    typeof seed === "number"
      ? seed
      : [...String(seed)].reduce(
          (n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619),
          2166136261,
        );
  return () =>
    ((x = (Math.imul(x, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}
export function chord(c) {
  if (!c) return { noChord: true };
  return typeof c === "string"
    ? parseChord(c)
    : c.root !== undefined || c.noChord
      ? c
      : parseChord(c.symbol);
}
export function nearest(pc, target, lo = 28, hi = 55) {
  const notes = [];
  for (let n = lo; n <= hi; n++)
    if (n % 12 === ((pc % 12) + 12) % 12) notes.push(n);
  return notes.reduce(
    (a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a),
    notes[0],
  );
}
export function context(bars, seed) {
  const random = rng(seed);
  let offset = 0;
  return bars.map((bar, index) => {
    const beats = bar.beats ?? 4;
    const item = { bar, beats, offset, random, index };
    offset += beats;
    return item;
  });
}
export function current(bar, pos, beats = bar?.beats ?? 4) {
  const cs = bar?.chords || [];
  let found = cs[0];
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i];
    if (
      (typeof c === "string" ? i / cs.length : (c.start ?? i / cs.length)) *
        beats <=
      pos + 1e-8
    )
      found = c;
  }
  return chord(found);
}
export function event(
  t,
  dur,
  channel,
  note,
  vel,
  random,
  bpm = 120,
  exact = false,
) {
  const jitter = exact
    ? 0
    : ((random() * 12 - 6 + (channel === 1 ? 3 : 0)) * bpm) / 60000;
  return {
    t: Math.max(0, t + jitter),
    dur,
    channel,
    note,
    vel: Math.max(1, Math.min(127, Math.round(vel + (random() - 0.5) * 16))),
  };
}
// 0, 50, 100 correspond to straight, moderate triplet and heavy swing.
export function swung(t, swing = 50, bpm = 120) {
  let amount = Number(swing);
  if (!Number.isFinite(amount)) amount = 50;
  if (amount > 0 && amount <= 1) amount = amount === 0.67 ? 50 : amount * 100;
  amount = Math.max(0, Math.min(100, amount));
  if (bpm > 200) amount *= Math.max(0.3, 1 - (bpm - 200) / 200);
  const ratio =
    amount <= 50
      ? 0.5 + (amount / 50) * 0.15
      : 0.65 + ((amount - 50) / 50) * 0.1;
  return Math.floor(t) + (Math.abs((t % 1) - 0.5) < 1e-6 ? ratio : t % 1);
}
