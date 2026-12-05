import { collectTreebank } from "./lib/treebank.mjs";
import { collectExtra } from "./lib/extra-songs.mjs";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expand } from "../src/arrangement/expand.js";
import { parseChord } from "../src/theory/chord.js";
export const normalize = (s) =>
  s
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/\b(the|a|an)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
export function parseBars(text, previous = null) {
  let last = previous;
  return String(text || "")
    .replace(/^\|+|\|+$/g, "")
    .split("|")
    .filter((x, i, a) => x.trim() || i < a.length - 1)
    .map((raw) => {
      if (/^\s*(?:x|r|%)\s*$/i.test(raw)) {
        if (!last) throw Error("重复记号前没有小节");
        return structuredClone(last);
      }
      const slots = raw.split(",");
      let chords = [];
      for (const slot of slots) {
        let symbol = slot.replace(/\([^)]*\)/g, "").trim();
        if (!symbol) {
          if (chords.length) chords.at(-1).slots++;
          continue;
        }
        if (/^(?:x|r|%)$/i.test(symbol)) {
          if (!last) throw Error("重复记号前没有小节");
          return structuredClone(last);
        }
        const parsed = parseChord(symbol);
        chords.push({ symbol, slots: 1, ...parsed });
      }
      if (!chords.length) {
        if (last) return structuredClone(last);
        throw Error("空小节");
      }
      const total = chords.reduce((a, c) => a + c.slots, 0);
      let start = 0;
      for (const c of chords) {
        c.start = start / total;
        c.duration = c.slots / total;
        start += c.slots;
        delete c.slots;
      }
      last = chords;
      return chords;
    });
}
export function mapFeel(rhythm = "", title = "", beats = 4) {
  const r = rhythm.toLowerCase();
  if (/blues/i.test(title)) return { feel: "blues", label: "蓝调", bpm: 130 };
  if (/waltz/.test(r) || beats === 3)
    return { feel: "waltz", label: "华尔兹", bpm: 150 };
  if (/samba/.test(r)) return { feel: "samba", label: "桑巴", bpm: 170 };
  if (/bossa/.test(r)) return { feel: "bossa", label: "波萨诺瓦", bpm: 135 };
  if (/latin/.test(r)) return { feel: "latin", label: "拉丁", bpm: 150 };
  if (/ballad/.test(r)) return { feel: "ballad", label: "抒情", bpm: 62 };
  if (/even|funk|rock/.test(r))
    return { feel: "even8", label: "放克/平八分", bpm: 105 };
  if (/slow/.test(r)) return { feel: "twoFeel", label: "慢摇摆", bpm: 88 };
  if (/medium up/.test(r))
    return { feel: "swing", label: "摇摆（中快）", bpm: 165 };
  if (/up tempo|fast/.test(r))
    return { feel: "swing", label: "摇摆（快速）", bpm: 210 };
  return { feel: "swing", label: "摇摆（中速）", bpm: 130 };
}
export function difficulty(song) {
  const bars = expand(song).map((bar) => bar.chords);
  const cs = bars.flat();
  const density = cs.length / Math.max(1, bars.length);
  const complex =
    cs.filter((c) => /alt|#11|b9|#9|b13/.test(c.symbol)).length /
    Math.max(1, cs.length);
  let score =
    10 +
    Math.max(0, song.bpm - 65) * 0.16 +
    Math.max(0, song.bpm - 180) * 0.25 +
    Math.max(0, density - 1) * 12 +
    (![12, 16, 24, 32].includes(bars.length) ? 5 : 0) +
    (song.timeSignature === "4/4" ? 0 : 10) +
    (["latin", "samba"].includes(song.feel)
      ? 5
      : song.feel === "bossa"
        ? 1
        : 0) +
    complex * 18;
  score = Math.max(0, Math.min(100, score));
  return {
    score: Math.round(score),
    level: score < 26.2 ? "入门" : score < 36.5 ? "中级" : "进阶",
  };
}
export function parseSong(s, famous = []) {
  if (!s.Title || !Array.isArray(s.Sections) || !s.Sections.length)
    throw Error("缺少标题或段落");
  let timeSignature = /^\d+\/\d+$/.test(s.TimeSignature || "")
    ? s.TimeSignature
    : "4/4";
  let beats =
    (Number(timeSignature.split("/")[0]) * 4) /
    Number(timeSignature.split("/")[1]);
  let f = famous.find((x) =>
    [x.title, ...(x.aliases || [])].some(
      (t) => normalize(t) === normalize(s.Title),
    ),
  );
  let style = mapFeel(s.Rhythm, s.Title, beats);
  let sections = s.Sections.map((section, i) => {
    const main = parseBars(section.MainSegment?.Chords);
    return {
      label: section.Label || String(i + 1),
      repeats: section.Repeats == null ? null : Math.max(0, Math.floor(Number(section.Repeats) || 0)),
      main,
      endings: (section.Endings || []).map((e) =>
        parseBars(e.Chords, main.at(-1)),
      ),
    };
  }).filter((x) => x.main.length || x.endings.some((e) => e.length));
  if (!sections.length) throw Error("缺少有效段落");
  let song = {
    title: s.Title,
    composer: s.Composer || "",
    key: s.Key || "",
    timeSignature,
    beats,
    sections,
    barCount: 0,
    feel: f?.feel || style.feel,
    feelLabel: style.label,
    bpm: f?.bpm || style.bpm,
    famous: !!f,
    chineseTitle: f?.chineseTitle || "",
  };
  song.barCount = expand(song).length;
  song.difficulty = difficulty(song);
  const calibration = {
    bluebossa: "入门",
    taketrain: "中级",
    satindoll: "中级",
  };
  const level = calibration[normalize(song.title)];
  if (level) {
    song.difficulty.level = level;
    song.difficulty.score =
      level === "入门"
        ? Math.min(26, song.difficulty.score)
        : Math.max(27, Math.min(36, song.difficulty.score));
  }
  return song;
}
export function build(source, famous) {
  let songs = [],
    failures = [];
  for (const s of source) {
    try {
      songs.push(parseSong(s, famous));
    } catch (e) {
      failures.push({ title: s.Title, error: e.message });
    }
  }
  let matched = famous.filter((f) =>
    songs.some((s) =>
      [f.title, ...(f.aliases || [])].some(
        (t) => normalize(t) === normalize(s.title),
      ),
    ),
  );
  let distribution = Object.fromEntries(
    ["入门", "中级", "进阶"].map((x) => [
      x,
      songs.filter((s) => s.difficulty.level === x).length,
    ]),
  );
  return {
    songs,
    report: {
      total: source.length,
      success: songs.length,
      failed: failures.length,
      failures,
      distribution,
      famousTotal: famous.length,
      famousMatched: matched.length,
      famousUnmatched: famous
        .filter((x) => !matched.includes(x))
        .map((x) => x.title),
    },
  };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let path =
    process.argv[2] ||
    process.env.JAZZ_STANDARDS_PATH ||
    "data/upstream/JazzStandards.json";
  let result = build(
    JSON.parse(fs.readFileSync(path)),
    JSON.parse(fs.readFileSync("data/famous.json")),
  );
  const extra = collectExtra(result.songs, JSON.parse(fs.readFileSync("data/melody-aliases.json")));
  result.songs.forEach(s => { s.source = "iReal/JazzStandards"; });
  result.songs.push(...extra.entries.map(e => e.song));
  const treebank = collectTreebank(result.songs);
  result.songs.push(...treebank.songs);
  result.report.treebank = { added: treebank.songs.length, failures: treebank.failures };
  result.report.extra = { added: extra.entries.length, bySource: Object.fromEntries(["OpenEWLD", "FreedJazz"].map(source => [source, extra.entries.filter(e => e.song.source === source).length])), failures: extra.failures };
  fs.writeFileSync("data/library.json", JSON.stringify(result.songs, null, 2));
  fs.writeFileSync(
    "data/build-report.json",
    JSON.stringify(result.report, null, 2),
  );
  console.log(JSON.stringify(result.report, null, 2));
  for (const level of ["入门", "中级", "进阶"])
    console.log(
      level + "名曲示例:",
      result.songs
        .filter((s) => s.famous && s.difficulty.level === level)
        .slice(0, 10)
        .map((s) => s.title)
        .join("、"),
    );
  for (const name of [
    "Autumn Leaves",
    "Blue Bossa",
    "Bags' Groove",
    "Blue Monk",
    "Fly Me To The Moon",
    "Misty",
    "All The Things You Are",
    "Take The A Train",
    "Satin Doll",
    "Girl From Ipanema",
    "Giant Steps",
    "Cherokee",
    "Donna Lee",
    "Confirmation",
    "Moment's Notice",
    "Countdown",
  ]) {
    const song = result.songs.find(
      (s) => normalize(s.title) === normalize(name),
    );
    console.log(
      name,
      song ? `${song.difficulty.level} (${song.difficulty.score})` : "未找到",
    );
  }
}
