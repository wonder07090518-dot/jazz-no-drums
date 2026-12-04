import { exportWav } from "../audio/export.js";
import { AudioEngine } from "../audio/engine.js";
import { expand } from "../arrangement/expand.js";
import { FEELS, TIPS, filterSongs, sortSongs } from "./library.js";
const $ = (id) => document.getElementById(id);
const engine = new AudioEngine();
window.jazzEngine = engine;
let songs = [],
  filtered = [],
  song,
  startBar = 0,
  currentIndex = -1;
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const persisted = await window.desktop?.readSettings() || {};
for (const [key, value] of Object.entries(persisted)) localStorage.setItem(key, JSON.stringify(value));
function persist(key, value) { localStorage.setItem(key, JSON.stringify(value)); if (window.desktop) { persisted[key] = value; window.desktop.writeSettings({ ...persisted }); } }
let favorites = read("favorites", []),
  recents = read("recents", []),
  saved = read("settings", {});
const settingsIds = [
  "style",
  "choruses",
  "infinite",
  "rangeStart",
  "rangeEnd",
  "intro",
  "speedStep",
  "speedTarget",
  "mode",
  "soloEvery",
  "bandBars",
  "soloBars",
  "first",
  "soloHint",
  "soloCue",
  "metronome",
  "metroVolume",
  "piano",
  "bass",
  "master",
  "pan",
  "pianoProgram",
  "bassProgram",
  "transpose",
  "swing",
  "notation",
];
const defaults = Object.fromEntries(
  settingsIds.map((id) => [
    id,
    $(id).type === "checkbox" ? $(id).checked : $(id).value,
  ]),
);
function options() {
  const result = {};
  for (const id of settingsIds)
    result[id] = $(id).type === "checkbox" ? $(id).checked : $(id).value;
  result.bpm = Number($("bpm").value);
  result.startBar = startBar;
  result.rangeStart = Math.max(0, Number(result.rangeStart) - 1);
  result.rangeEnd = Math.max(0, Number(result.rangeEnd) - 1);
  return result;
}
function save() {
  if (!song) return;
  saved[song.title] = {
    ...options(),
    rangeStart: $("rangeStart").value,
    rangeEnd: $("rangeEnd").value,
  };
  persist("settings", saved);
}
function showError(message) {
  $("error").textContent = message;
  $("error").hidden = false;
}
function selected(id) {
  return [...$(id).selectedOptions].map((o) => o.value);
}
function updateList() {
  filtered = sortSongs(
    filterSongs(songs, {
      query: $("search").value,
      difficulties: selected("difficulty"),
      feels: selected("feelFilter"),
      speed: $("speedFilter").value,
      meter: $("meter").value,
      key: $("keyFilter").value,
      famous: $("famous").checked,
      favorite: $("favoriteOnly").checked,
      recent: $("recentOnly").checked,
      favorites,
      recents,
    }),
    $("sort").value,
    $("search").value,
  );
  $("count").textContent = `· ${filtered.length} 首`;
  $("listSpace").style.height = `${filtered.length * 76}px`;
  renderRows();
}
function renderRows() {
  const list = $("list"),
    first = Math.max(0, Math.floor(list.scrollTop / 76) - 3),
    last = Math.min(
      filtered.length,
      first + Math.ceil(list.clientHeight / 76) + 6,
    );
  $("listRows").style.transform = `translateY(${first * 76}px)`;
  $("listRows").replaceChildren();
  for (const s of filtered.slice(first, last)) {
    const row = document.createElement("div");
    row.className = `song-row${s === song ? " selected" : ""}`;
    const main = document.createElement("div");
    main.className = "row-main";
    const name = document.createElement("div");
    name.className = "name";
    name.textContent = s.chineseTitle || s.title;
    const english = document.createElement("div");
    english.className = "english";
    english.textContent = s.chineseTitle ? s.title : s.composer;
    const meta = document.createElement("div");
    meta.className = "meta";
    const badge = document.createElement("span");
    badge.className = `badge ${s.difficulty?.level || ""}`;
    badge.textContent = s.difficulty?.level || "";
    meta.append(
      badge,
      `　${FEELS[s.feel] || "摇摆"} · ${s.bpm} BPM · ${s.key || "未标调"}`,
    );
    main.append(name, english, meta);
    const star = document.createElement("button");
    star.className = "row-star";
    star.textContent = favorites.includes(s.title) ? "★" : "☆";
    star.title = "收藏";
    star.onclick = (e) => {
      e.stopPropagation();
      toggleFavorite(s);
    };
    row.append(main, star);
    row.onclick = () => selectSong(s);
    $("listRows").append(row);
  }
}
function toggleFavorite(s = song) {
  if (!s) return;
  favorites = favorites.includes(s.title)
    ? favorites.filter((t) => t !== s.title)
    : [...favorites, s.title];
  persist("favorites", favorites);
  $("favorite").textContent = favorites.includes(song?.title) ? "★" : "☆";
  updateList();
}
function selectSong(s) {
  engine.stop();
  song = s;
  startBar = 0;
  currentIndex = -1;
  $("play").textContent = "▶ 播放";
  $("welcome").hidden = true;
  $("songView").hidden = false;
  $("title").textContent = s.chineseTitle
    ? `${s.chineseTitle} · ${s.title}`
    : s.title;
  $("subtitle").textContent =
    `${s.composer || "作曲家未标注"}　·　${s.key || "未标调"}　·　${s.timeSignature}　·　${s.barCount} 小节`;
  $("feelTip").textContent =
    `${FEELS[s.feel] || s.feelLabel || "摇摆"} · ${TIPS[s.feel] || TIPS.swing}`;
  const old = saved[s.title] || {};
  for (const id of settingsIds) {
    const value = old[id] ?? defaults[id];
    if ($(id).type === "checkbox") $(id).checked = value;
    else $(id).value = value;
  }
  $("rangeStart").value = old.rangeStart || 1;
  $("rangeEnd").value = old.rangeEnd || s.barCount;
  setBpm(old.bpm || s.bpm);
  $("favorite").textContent = favorites.includes(s.title) ? "★" : "☆";
  renderScore();
  renderRows();
}
function chordText(bar) {
  return bar.chords
    .map((c) => c.symbol || "—")
    .join("  /  ")
    .replace(/b/g, $("notation").checked ? "♭" : "b");
}
let rangeSelection = 0;
function renderScore() {
  const bars = expand(song, { choruses: 1 });
  $("score").replaceChildren();
  bars.forEach((bar, i) => {
    const el = document.createElement("div");
    el.className = "bar";
    el.dataset.index = i;
    const label = document.createElement("small");
    label.textContent = `${bar.section || "A"}${bar.sectionPass > 1 ? ` (第${bar.sectionPass}遍)` : ""}　${i + 1}`;
    const text = document.createElement("strong");
    text.textContent = chordText(bar);
    el.append(label, text);
    el.onclick = () => {
      if (rangeSelection === 0) {
        startBar = i; $("rangeStart").value = i + 1; $("rangeEnd").value = song.barCount;
        rangeSelection = 1; $("rangeHint").textContent = "已选起点，请点击终点";
      } else if (rangeSelection === 1) {
        const a = Number($("rangeStart").value); $("rangeStart").value = Math.min(a, i + 1); $("rangeEnd").value = Math.max(a, i + 1); startBar = Number($("rangeStart").value) - 1;
        rangeSelection = 2; $("rangeHint").textContent = `循环第 ${$("rangeStart").value}–${$("rangeEnd").value} 小节；再点击取消`;
      } else {
        rangeSelection = 0; startBar = 0; $("rangeStart").value = 1; $("rangeEnd").value = song.barCount; $("rangeHint").textContent = "点击小节选择循环起点，再点终点；再点取消";
      }
      save();
      if (engine.playing) start();
      else {
        $("currentChord").textContent = chordText(bar);
        mark(i);
      }
    };
    $("score").append(el);
  });
}
function mark(i) {
  if (i === currentIndex) return;
  currentIndex = i;
  document.querySelectorAll(".bar").forEach((el, n) => {
    el.classList.toggle("active", n === i);
    el.classList.toggle("past", n < i);
  });
}
function setBpm(n) {
  n = Math.max(30, Math.min(320, Number(n) || 120));
  $("bpm").value = $("bpmNumber").value = $("bpmDisplay").textContent = n;
  engine.setBpm(n);
  save();
}
async function start() {
  if (!song) return;
  try {
    await engine.play(song, options());
    $("play").textContent = "Ⅱ 暂停";
    recents = [song.title, ...recents.filter((t) => t !== song.title)].slice(
      0,
      50,
    );
    persist("recents", recents);
    save();
  } catch (e) {
    showError(`无法播放：${e.message} 请先运行初始化（npm run setup）。`);
  }
}
$("exportWav").onclick = async () => { if (!song) return; const button = $("exportWav"); button.disabled = true; button.textContent = "正在导出…"; try { const bytes = await exportWav(song, options()); if (window.desktop) await window.desktop.saveWav(song.chineseTitle || song.title, bytes); else { const url = URL.createObjectURL(new Blob([bytes], {type:"audio/wav"})); const a = document.createElement("a"); a.href=url; a.download=`${song.chineseTitle || song.title}.wav`; a.click(); setTimeout(()=>URL.revokeObjectURL(url),10000); } } catch(e) { showError(`导出失败：${e.message}`); } finally { button.disabled=false; button.textContent="导出这首伴奏为 WAV"; } };
$("play").onclick = async () => {
  if (engine.playing) {
    await engine.pause();
    $("play").textContent = "▶ 继续";
  } else if (engine.paused) {
    await engine.resume();
    $("play").textContent = "Ⅱ 暂停";
  } else start();
};
$("stop").onclick = () => {
  engine.stop();
  $("play").textContent = "▶ 播放";
};
$("restart").onclick = () => {
  startBar = 0;
  $("rangeStart").value = 1;
  if (engine.playing) start();
  else mark(0);
};
$("bpm").oninput = (e) => setBpm(e.target.value);
$("bpmNumber").oninput = (e) => setBpm(e.target.value);
document
  .querySelectorAll("[data-step]")
  .forEach(
    (b) =>
      (b.onclick = () =>
        setBpm(Number($("bpm").value) + Number(b.dataset.step))),
  );
$("resetBpm").onclick = () => song && setBpm(song.bpm);
$("favorite").onclick = () => toggleFavorite();
$("list").onscroll = renderRows;
function setSettings(open) {
  $("settings").hidden = !open;
  $("settingsBackdrop").hidden = !open;
  $("settingsToggle").setAttribute("aria-expanded", String(open));
  if (open) $("settingsClose").focus(); else $("settingsToggle").focus();
}
$("settingsToggle").onclick = () => setSettings($("settings").hidden);
$("settingsClose").onclick = () => setSettings(false);
$("settingsBackdrop").onclick = () => setSettings(false);
$("filterToggle").onclick = () => {
  const open = $("filterPanel").hidden;
  $("filterPanel").hidden = !open;
  $("filterToggle").setAttribute("aria-expanded", String(open));
  $("filterToggle").textContent = open ? "筛选 ▴" : "筛选 ▾";
  renderRows();
};
for (const id of [
  "search",
  "difficulty",
  "feelFilter",
  "speedFilter",
  "meter",
  "keyFilter",
  "sort",
  "famous",
  "favoriteOnly",
  "recentOnly",
])
  $(id).addEventListener("input", () => {
    $("list").scrollTop = 0;
    updateList();
  });
for (const id of settingsIds)
  $(id).addEventListener("input", () => {
    save();
    engine.mix(options());
    if (id === "notation" && song) renderScore();
  });
$("onlyBass").onclick = () => {
  $("piano").value = 0;
  $("bass").value = 1;
  engine.mix(options());
  save();
};
$("onlyPiano").onclick = () => {
  $("piano").value = 0.7;
  $("bass").value = 0;
  engine.mix(options());
  save();
};
$("help").onclick = () => $("helpDialog").showModal();
$("closeHelp").onclick = () => $("helpDialog").close();
$("closeGuide").onclick = () => {
  localStorage.setItem("guided", "1");
  $("guide").close();
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("settings").hidden) { setSettings(false); return; }
  if (
    ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName) ||
    document.querySelector("dialog[open]")
  )
    return;
  if (e.code === "Space") {
    e.preventDefault();
    $("play").click();
  } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    e.preventDefault();
    setBpm(
      Number($("bpm").value) +
        (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 5 : 1),
    );
  } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    const i = filtered.indexOf(song) + (e.key === "ArrowRight" ? 1 : -1);
    if (filtered[i]) selectSong(filtered[i]);
  } else if (e.key.toLowerCase() === "f") toggleFavorite();
  else if (e.key.toLowerCase() === "m") {
    $("metronome").value = $("metronome").value === "off" ? "all" : "off";
    engine.mix(options());
  } else if (e.key.toLowerCase() === "l") {
    $("infinite").checked = !$("infinite").checked;
    engine.mix(options());
  }
});
function animate() {
  const p = engine.current();
  if (p) {
    if (p.count) {
      $("currentChord").textContent = String(p.count);
      $("part").textContent = "准备 · 数拍";
    } else if (p.bar) {
      const b = p.bar;
      $("part").textContent = b.part === "solo" ? "你独奏" : "乐队";
      document
        .querySelector(".now")
        .classList.toggle("solo", b.part === "solo");
      $("currentChord").textContent = chordText(b);
      const next = engine.queue[p.index + 1];
      $("nextChord").textContent = next
        ? `接下来：${chordText(next)}${next.part !== b.part ? " · 即将交接" : ""}`
        : "最后一小节";
      $("counter").textContent =
        `第 ${b.chorus} 遍 / ${$("infinite").checked ? "无限循环" : `共 ${$("choruses").value} 遍`}`;
      $("barCounter").textContent =
        `第 ${b.songIndex + 1} 小节 / 共 ${song.barCount} 小节 · 段落 ${b.section || "A"}`;
      $("dots").replaceChildren(
        ...Array.from({ length: b.beats }, (_, i) => {
          const d = document.createElement("span");
          d.className = `dot${i === p.beat ? " active" : ""}`;
          return d;
        }),
      );
      mark(b.songIndex);
      const scoreBars = expand(song, { choruses: 1 });
      const nextSection = scoreBars.findIndex((bar, i) => i > b.songIndex && bar.sectionStart);
      $("sectionCountdown").textContent = nextSection < 0 ? "最后一段" : `距下一段还有 ${nextSection - b.songIndex} 小节`;
      if (engine.pendingBpm == null && Number($("bpm").value) !== Number(engine.options.bpm))
        setBpm(engine.options.bpm);
    }
  }
  if (
    !engine.playing &&
    engine.endTime &&
    engine.ctx.currentTime >= engine.endTime
  ) {
    $("play").textContent = "▶ 播放";
    engine.endTime = 0;
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
try {
  const response = await fetch("data/library.json");
  if (!response.ok) throw Error();
  songs = await response.json();
  for (const [value, label] of Object.entries(FEELS))
    $("feelFilter").add(new Option(label, value));
  for (const [id, target] of [["difficulty", "difficultyTags"], ["feelFilter", "feelTags"]]) {
    for (const option of $(id).options) {
      const button = document.createElement("button"); button.textContent = option.text; button.className = "tag"; button.setAttribute("aria-pressed", "false");
      button.onclick = () => { option.selected = !option.selected; button.setAttribute("aria-pressed", String(option.selected)); updateList(); }; $(target).append(button);
    }
  }
  $("resetFilters").onclick = () => { for (const id of ["difficulty", "feelFilter"]) for (const o of $(id).options) o.selected = false; document.querySelectorAll(".tag").forEach(b => b.setAttribute("aria-pressed", "false")); for (const id of ["speedFilter", "meter", "keyFilter", "search"]) $(id).value = ""; for (const id of ["famous", "favoriteOnly", "recentOnly"]) $(id).checked = false; updateList(); };
  for (const key of [
    ...new Set(songs.map((s) => s.key).filter(Boolean)),
  ].sort())
    $("keyFilter").add(new Option(key, key));
  updateList();
  selectSong(songs.find((s) => s.title === "Autumn Leaves") || songs[0]);
  if (!localStorage.getItem("guided")) $("guide").showModal();
} catch (error) {
  showError(
    `曲库加载失败：${error.message}。请先运行初始化（npm run setup）。`,
  );
}
