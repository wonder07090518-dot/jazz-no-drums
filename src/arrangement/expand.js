export function expand(song, options = {}) {
  const choruses = options.choruses ?? 1,
    mode = options.mode ?? "normal",
    bandBars =
      options.bandBars ??
      (mode === "trading2" ? 2 : mode === "trading8" ? 8 : 4),
    soloBars = options.soloBars ?? bandBars,
    first = options.first ?? "band";
  let result = [],
    index = 0;
  for (let chorus = 0; chorus < choruses; chorus++)
    for (const section of song.sections) {
      const passes = section.repeats != null ? section.repeats + 1 : Math.max(1, section.endings?.length || 0);
      for (let pass = 0; pass < passes; pass++) {
      const bars = [...section.main, ...(section.endings?.[Math.min(pass, section.endings.length - 1)] || [])];
      for (const [barIndex, chords] of bars.entries()) {
        let part = "band";
        if (mode === "solo") {
          const every = options.soloEvery ?? 2;
          if ((chorus + 1) % every === 0) part = "solo";
        } else if (mode.startsWith("trading") || mode === "custom") {
          let p = index % (bandBars + soloBars);
          part =
            first === "solo"
              ? p < soloBars
                ? "solo"
                : "band"
              : p < bandBars
                ? "band"
                : "solo";
        }
        result.push({
          chords,
          beats: song.beats ?? 4,
          timeSignature: song.timeSignature ?? "4/4",
          section: section.label,
          sectionStart: barIndex === 0,
          sectionPass: pass + 1,
          chorus: chorus + 1,
          part,
        });
        index++;
      }
      }
    }
  if (result.length) {
    result.at(-1).final = true;
    for (const bar of result) {
      bar.bpm = song.bpm ?? 120;
      bar.key = song.key || "";
      bar.slowSwing = song.feel === "twoFeel";
    }
  }
  return result;
}
