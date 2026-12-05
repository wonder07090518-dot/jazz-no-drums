import { normalizeTitle } from "../melody/title.js";

export const FEELS = {
  swing: "摇摆",
  blues: "蓝调",
  twoFeel: "两拍感",
  bossa: "波萨诺瓦",
  samba: "桑巴",
  latin: "拉丁",
  ballad: "抒情慢板",
  waltz: "华尔兹",
  even8: "放克／平八分",
};
export const TIPS = {
  swing: "四拍走路低音 · 踩镲 2、4 拍，叮—叮叮",
  blues: "蓝调走路低音 · 保持稳定的摇摆律动",
  twoFeel: "低音每小节弹 1、3 拍 · 放松地摇摆",
  bossa: "切分低音 · 轻柔均匀地演奏",
  samba: "桑巴低音 · 注意持续的脉动",
  latin: "拉丁切分 · 留意低音节奏",
  ballad: "舒缓低音 · 保持宽松的呼吸",
  waltz: "三拍子 · 重拍在第 1 拍",
  even8: "平八分 · 稳定地均分每一拍",
};
export function filterSongs(songs, filter = {}) {
  const q = (filter.query || "").trim().toLowerCase();
  const fields = (s) => [s.title, s.chineseTitle, s.composer, s.chineseComposer].map(v => (v || "").toLowerCase());
  const rank = (s) => {
    const [title, chinese, composer] = fields(s);
    if (title.startsWith(q) || chinese.startsWith(q)) return 0;
    if ([title, chinese, composer].some(v => v.split(/[^\p{L}\p{N}]+/u).some(w => w.startsWith(q)))) return 1;
    return 2;
  };
  const distanceOne = (a, b) => {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++edits > 1) return false;
      if (a.length >= b.length) i++;
      if (b.length >= a.length) j++;
    }
    return edits + (a.length - i) + (b.length - j) <= 1;
  };
  const fuzzy = (s) => fields(s).some(v => {
    const words = v.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    return words.some(w => distanceOne(q, w)) || (q.length >= 2 && words.map(w => w[0]).join("").startsWith(q));
  });
  const eligible = songs.filter(
    (s) =>
      (!filter.difficulties?.length ||
        filter.difficulties.includes(s.difficulty?.level)) &&
      (!filter.feels?.length || filter.feels.includes(s.feel)) &&
      (!filter.famous || s.famous) &&
      (!filter.favorite || filter.favorites?.includes(s.title)) &&
      (!filter.recent || filter.recents?.includes(s.title)) &&
      (!filter.key || s.key === filter.key) &&
      (!filter.meter ||
        (filter.meter === "other"
          ? !["4/4", "3/4"].includes(s.timeSignature)
          : s.timeSignature === filter.meter)) &&
      (!filter.speed ||
        (filter.speed === "slow"
          ? s.bpm < 80
          : filter.speed === "medium"
            ? s.bpm >= 80 && s.bpm < 140
            : filter.speed === "fast"
              ? s.bpm >= 140 && s.bpm <= 200
              : s.bpm > 200)),
  );
  if (!q) return eligible;
  const exact = eligible.filter(s => fields(s).some(v => v.includes(q)));
  return exact.length ? exact.sort((a, b) => rank(a) - rank(b)) : eligible.filter(fuzzy);
}
export function sortSongs(songs, sort = "famous", query = "") {
  if (query.trim()) return [...songs];
  const difficulty = { 入门: 0, 中级: 1, 进阶: 2 };
  return [...songs].sort(
    (a, b) =>
      (sort === "famous"
        ? Number(b.famous) - Number(a.famous)
        : sort === "difficulty"
          ? (difficulty[a.difficulty?.level] ?? 0) -
            (difficulty[b.difficulty?.level] ?? 0)
          : sort === "bpm"
            ? a.bpm - b.bpm
            : sort === "bars"
              ? a.barCount - b.barCount
              : 0) || a.title.localeCompare(b.title),
  );
}

export function chineseKey(key) {
  if (!key) return "未标调";
  const match = /^([A-G])([#b♯♭]?)(.*)$/i.exec(key.trim());
  if (!match) return key;
  const accidental = {"#":"升", "♯":"升", b:"降", "♭":"降"}[match[2]] || "";
  return `${accidental}${match[1].toUpperCase()}${/^(min|m|minor)/i.test(match[3]) ? "小调" : "大调"}`;
}

export function mergeTranslations(songs, titles = {}, composers = {}) {
  return songs.map(song => ({
    ...song,
    chineseTitle: titles[normalizeTitle(song.title)] || song.chineseTitle || "",
    chineseComposer: composers[song.composer] || "",
  }));
}
