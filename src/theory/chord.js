const PCS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function pitchClass(s) {
  const m = /^([A-Ga-g])([#b♯♭]?)/.exec(s);
  if (!m) throw Error(`无效音名: ${s}`);
  return (
    (PCS[m[1].toUpperCase()] +
      (m[2] === "#" || m[2] === "♯"
        ? 1
        : m[2] === "b" || m[2] === "♭"
          ? -1
          : 0) +
      12) %
    12
  );
}
export function parseChord(input) {
  let text = String(input)
    .trim()
    .replace(/\([^)]*\)/g, "")
    .replace(/[♭]/g, "b")
    .replace(/[♯]/g, "#")
    .replace(/Δ/g, "maj")
    .replace(/ø/g, "m7b5")
    .replace(/°/g, "o");
  if (/^(N\.?C\.?|no chord)$/i.test(text))
    return { symbol: input, noChord: true, intervals: [], pitchClasses: [] };
  const m = /^([A-Ga-g])([#b]?)(.*)$/.exec(text);
  if (!m) throw Error(`无法解析和弦: ${input}`);
  const root = pitchClass(m[1] + m[2]);
  let suffix = m[3];
  let bass = null;
  const slash = /\/([A-Ga-g][#b]?)$/.exec(suffix);
  if (slash) {
    bass = pitchClass(slash[1]);
    suffix = suffix.slice(0, slash.index);
  }
  suffix = suffix.replace(/^\/maj/, "maj").replace("6/9", "69");
  if (
    !/^(?:(?:maj|min|dim|aug|sus|add|alt|m|M|o|0|\+|-|b|#|\d|\/))*$/i.test(
      suffix,
    )
  )
    throw Error(`未知和弦后缀: ${input}`);
  const minor = /^(m(?!aj)|min|-)/.test(suffix),
    dim = /^(dim|o|0)/i.test(suffix),
    half = /m7b5/i.test(suffix),
    aug = /^(aug|\+)/i.test(suffix),
    sus = /sus/i.test(suffix),
    maj = /^(maj|M(?!in))/.test(suffix);
  let intervals = [
    0,
    sus ? 5 : minor || dim ? 3 : 4,
    dim || half ? 6 : aug ? 8 : 7,
  ];
  const put = (base, n) => {
    intervals = intervals.filter((x) => x % 12 !== base % 12);
    intervals.push(n);
  };
  if (/(?:7|9|11|13|alt)/.test(suffix))
    intervals.push(
      dim && !half ? 9 : maj || /m(?:\/)?maj/i.test(m[3]) ? 11 : 10,
    );
  else if (/6/.test(suffix)) intervals.push(9);
  if (/(?:9|69|alt)/.test(suffix))
    intervals.push(/b9|alt/.test(suffix) ? 13 : /#9/.test(suffix) ? 15 : 14);
  if (/#9/.test(suffix) && !intervals.includes(15)) intervals.push(15);
  if (/#11/.test(suffix)) intervals.push(18);
  else if (/11/.test(suffix)) intervals.push(17);
  if (/b13/.test(suffix)) intervals.push(20);
  else if (/13/.test(suffix)) intervals.push(21);
  if (/b5/.test(suffix)) put(7, 6);
  if (/#5/.test(suffix)) put(7, 8);
  intervals = [...new Set(intervals)].sort((a, b) => a - b);
  return {
    symbol: input,
    root,
    bass,
    quality: dim
      ? "diminished"
      : half
        ? "half-diminished"
        : aug
          ? "augmented"
          : sus
            ? "suspended"
            : minor
              ? "minor"
              : maj
                ? "major"
                : "dominant",
    suffix,
    intervals,
    pitchClasses: [...new Set(intervals.map((n) => (root + n) % 12))],
  };
}
export const chordNotes = parseChord;
