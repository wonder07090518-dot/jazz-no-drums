import { melodyEvents, improvSax } from "../generators/sax.js";
export function isHead(chorus, options) {
  return !!(chorus === 1 || (!options.infinite && chorus === (Number(options.choruses) || 8)) || (options.infinite && Number(options.headEvery) > 0 && (chorus - 1) % Number(options.headEvery) === 0));
}
export function arrangeBar(bar, options) {
  const head = isHead(bar.chorus, options);
  return {...bar, part: head ? "band" : bar.part, head};
}
export function saxForBar(bar, options, seed) {
  if (bar.intro) return [];
  const style = options.style === "auto" ? options.feel : options.style;
  const config = {style, swing: Number(options.swing ?? 50), seed, transpose: Number(options.transpose || 0)};
  if (bar.head && options.melody?.notes?.length) return melodyEvents(options.melody, [bar], config).map(e => ({...e, alreadyTransposed:true}));
  if ((bar.head && !options.melody?.notes?.length && options.noMelody !== "silent") || (!bar.head && options.soloSax === "improv"))
    return improvSax([{...bar,part:"band"}], config).map(e => ({...e, vel: bar.head ? e.vel : Math.round(e.vel * .6)}));
  return [];
}

export function pickupEvents(melody, beats, options = {}) {
  if (!melody?.notes?.some(n => n.bar === -1)) return [];
  const mapped = {...melody, bars: 1, notes: melody.notes.map(n => n.bar === -1 ? ({...n, bar: 0, beat: n.beat - (beats - (options.barBeats || 4))}) : ({...n,bar:-2}))};
  return melodyEvents(mapped, [{songIndex:0, beats, part:"band", bpm:options.bpm}], {...options, transpose:Number(options.transpose || 0)}).map(e => ({...e,alreadyTransposed:true}));
}
