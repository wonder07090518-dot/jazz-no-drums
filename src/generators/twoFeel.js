import { bassPattern } from './patterns.js';
import { context, current, event, nearest } from './common.js';

export function twoFeel(bars, style = 'twoFeel', swing = 0.67, seed = 1) {
  if (style === 'samba') return bassPattern(bars, 'samba', seed);
  const out = []; let previous = 40;
  for (const x of context(bars, seed)) {
    if (x.bar.part === 'solo') continue;
    const hits = [0, 2].filter(t => t < x.beats);
    for (const [i, c] of (x.bar.chords || []).entries()) {
      const t = (typeof c === 'string' ? i / x.bar.chords.length : (c.start ?? i / x.bar.chords.length)) * x.beats;
      if (t > 0 && !hits.some(h => Math.abs(h - t) < 0.001)) hits.push(t);
    }
    hits.sort((a, b) => a - b);
    hits.forEach((t, i) => {
      const c = current(x.bar, t, x.beats);
      if (c.noChord) return;
      const isChange = t === 0 || (x.bar.chords || []).some((ch, j) => Math.abs((typeof ch === 'string' ? j / x.bar.chords.length : (ch.start ?? j / x.bar.chords.length)) * x.beats - t) < 0.001);
      const interval = isChange ? 0 : [7, 12, 7, 0][x.index % 4];
      const note = nearest((c.bass ?? c.root) + interval, previous + (interval === 12 ? (x.index % 8 < 4 ? 6 : -6) : 0));
      const duration = Math.min(1.84, (hits[i + 1] ?? x.beats) - t, x.beats - t);
      out.push(event(x.offset + t, duration, 1, note, t === 0 ? 100 : 94, x.random, x.bar.bpm));
      previous = note;
    });
  }
  return out;
}
export default twoFeel;
