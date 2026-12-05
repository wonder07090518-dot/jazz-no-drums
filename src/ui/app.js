import { parseMidi, parseMusicXml } from "../melody/import.js";
import { normalizeTitle } from "../melody/title.js";
import { isHead } from "../audio/arrangement.js";
import { DEFAULT_BASS, migrateMixSettings } from "../audio/mix.js";
import { exportWav } from "../audio/export.js";
import { AudioEngine } from "../audio/engine.js";
import { expand } from "../arrangement/expand.js";
import { FEELS, TIPS, filterSongs, sortSongs, chineseKey, mergeTranslations } from "./library.js";
const $ = (id) => document.getElementById(id);
const engine = new AudioEngine();
window.jazzEngine = engine;
let melodies = {};
let imported = readImported();
function readImported() { try { return JSON.parse(localStorage.getItem("importedMelodies")) || {}; } catch { return {}; } }
const melodyFor = s => imported[normalizeTitle(s.title)] || melodies[normalizeTitle(s.title)];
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
  saved = migrateMixSettings(read("settings", {}));
persist("settings", saved);
$("bass").max = "2";
$("bass").value = DEFAULT_BASS;
$("bassProgram").options[0].textContent = "立式贝斯（默认）";
for (const [value, label] of [[34, "拨片电贝斯"], [35, "无品电贝斯"], [43, "低音提琴"]]) $("bassProgram").add(new Option(label, value));
const bassBoost = document.createElement("button");
bassBoost.textContent = "贝斯突出";
$("onlyBass").before(bassBoost);
bassBoost.onclick = () => { $("piano").value = 0.7; $("bass").value = 1.7; engine.mix(options()); save(); };
const settingsIds = [
  "sax", "saxEnabled", "headEvery", "soloSax", "noMelody",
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
  result.melody = song ? melodyFor(song) : null;
  result.bpm = Number($("bpm").value);
  result.startBar = startBar;
  result.rangeStart = Math.max(0, Number(result.rangeStart) - 1);
  result.rangeEnd = Math.max(0, Number(result.rangeEnd) - 1);
  return result;
}
function save() {
  if (!song) return;
  const { melody: _melody, ...settings } = options();
  saved[song.title] = {
    ...settings,
    mixVersion: 3,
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
    filterSongs(songs.filter(s => !$("melodyOnly").checked || melodyFor(s)), {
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
    english.textContent = s.chineseTitle ? s.title : "";
    const meta = document.createElement("div");
    meta.className = "meta";
    const badge = document.createElement("span");
    badge.className = `badge ${s.difficulty?.level || ""}`;
    badge.textContent = s.difficulty?.level || "";
    meta.append(
      badge,
      `　${FEELS[s.feel] || "摇摆"} · ${s.bpm} BPM · ${chineseKey(s.key)}`,
    );
    const melodyBadge = document.createElement("span"); melodyBadge.className = melodyFor(s) ? "badge" : "badge no-melody"; melodyBadge.textContent = melodyFor(s) ? "有主旋律" : "无主旋律"; meta.append(" ", melodyBadge);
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
  $("title").textContent = s.chineseTitle || s.title;
  $("originalTitle").textContent = s.chineseTitle ? s.title : "";
  $("subtitle").textContent =
    `${s.chineseComposer ? `${s.chineseComposer} / ${s.composer}` : (s.composer || "作曲家未标注")}　·　${chineseKey(s.key)}　·　${s.timeSignature}　·　${s.barCount} 小节`;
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
  $("saxNotice").textContent = melodyFor(s) ? "主旋律 · 萨克斯" : "即兴萨克斯 · 非原曲旋律";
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
    const partLabel = document.createElement("small"); partLabel.className = "sax-part"; partLabel.textContent = melodyFor(song) ? "主旋律" : "即兴";
    el.append(label, text, partLabel);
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
    showError(`无法播放：${e.message} 请先完成初始化。`);
  }
}
$("importMelody").onclick = () => $("melodyFile").click();
$("melodyFile").onchange = async () => {
  const file = $("melodyFile").files[0]; if (!file || !song) return;
  try {
    const pickup = Number(prompt("弱起拍数（0 表示无弱起）", "0"));
    const transpose = Number(prompt("导入时移调半音", "0"));
    if (!Number.isFinite(pickup) || pickup < 0 || !Number.isFinite(transpose)) throw Error("参数无效");
    const melody = /\.midi?$/i.test(file.name) ? parseMidi(await file.arrayBuffer(), song.beats, pickup, transpose) : parseMusicXml(await file.text(), song.beats, pickup, transpose);
    if (confirm(`预览：${file.name}，${melody.notes.length} 个音符，弱起 ${pickup} 拍。\n前 12 音（小节:拍 / MIDI）：${melody.notes.slice(0,12).map(n => `${n.bar+1}:${n.beat} / ${n.note}`).join("、")}\n保存到本机？`)) { imported[normalizeTitle(song.title)] = melody; persist("importedMelodies", imported); selectSong(song); updateList(); }
  } catch(e) { showError(`导入失败：${e.message}`); } finally { $("melodyFile").value = ""; }
};
$("deleteMelody").onclick = () => { if (!song) return; delete imported[normalizeTitle(song.title)]; persist("importedMelodies", imported); selectSong(song); updateList(); };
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
  "melodyOnly",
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
  $("saxEnabled").checked = false;
  $("bass").value = DEFAULT_BASS;
  engine.mix(options());
  save();
};
$("onlyPiano").onclick = () => {
  $("piano").value = 0.7;
  $("saxEnabled").checked = false;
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
      $("part").textContent = b.head ? (melodyFor(song) ? "主旋律 · 萨克斯" : "即兴") : b.part === "solo" ? "你独奏" : "独奏";
      $("saxNotice").textContent = b.head ? (melodyFor(song) ? "主旋律 · 萨克斯" : "即兴萨克斯 · 非原曲旋律") : "独奏";
      document.querySelectorAll(".sax-part").forEach((el, i) => {
        const planned = engine.queue.find(x => x.chorus === ((b.chorus - 1) % (Number(engine.options.choruses) || 8)) + 1 && x.songIndex === i);
        el.textContent = b.head ? (melodyFor(song) ? "主旋律" : "即兴") : planned?.part === "solo" ? "你独奏" : "独奏";
      });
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
  try { const response = await fetch("data/melodies.json"); if (response.ok) melodies = await response.json(); } catch {}
  const response = await fetch("data/library.json");
  if (!response.ok) throw Error();
  songs = await response.json();
  const loadMap = async path => { try { const r = await fetch(path); return r.ok ? await r.json() : {}; } catch { return {}; } };
  const [titles, composers] = await Promise.all([loadMap("data/zh-titles.json"), loadMap("data/zh-composers.json")]);
  songs = mergeTranslations(songs, titles, composers);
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
    $("keyFilter").add(new Option(chineseKey(key), key));
  updateList();
  selectSong(songs.find((s) => s.title === "Autumn Leaves") || songs[0]);
  if (!localStorage.getItem("guided")) $("guide").showModal();
} catch (error) {
  showError(
    `曲库加载失败：${error.message}。请先完成初始化。`,
  );
}
