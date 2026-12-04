import { test } from "node:test";
import assert from "node:assert/strict";
import { beatSeconds, beatTime, foldNote } from "../src/audio/scheduler.js";
import { filterSongs, sortSongs, FEELS, TIPS } from "../src/ui/library.js";
test("拍点时间换算与移调音域", () => {
  assert.equal(beatSeconds(120), 0.5);
  assert.equal(beatTime(10, 3, 120), 11.5);
  assert.equal(beatTime(11.5, 1, 60), 12.5);
  for (let n = 20; n < 90; n++)
    for (let t = -6; t <= 6; t++) {
      const bass = foldNote(n, 1, t);
      assert.ok(bass >= 28 && bass <= 55);
      assert.equal((bass - n - t + 120) % 12, 0);
    }
});
test("搜索、筛选和排序", () => {
  const songs = [
    {
      title: "Autumn Leaves",
      chineseTitle: "秋叶",
      composer: "Kosma",
      famous: true,
      bpm: 130,
      feel: "swing",
      difficulty: { level: "入门" },
      timeSignature: "4/4",
      barCount: 32,
      key: "Gm",
    },
    {
      title: "Blue Bossa",
      composer: "Dorham",
      bpm: 140,
      feel: "bossa",
      difficulty: { level: "中级" },
      timeSignature: "4/4",
      barCount: 16,
      key: "Cm",
    },
  ];
  assert.equal(filterSongs(songs, { query: "秋叶" })[0].title, "Autumn Leaves");
  assert.equal(filterSongs(songs, { query: "blbs" }).length, 0);
  assert.equal(filterSongs(songs, { query: "autum" })[0].title, "Autumn Leaves");
  assert.equal(filterSongs(songs, { query: "bb" })[0].title, "Blue Bossa");
  assert.ok(filterSongs([...songs, {title: "A Nightingale Sang in Berkeley Square"}], {query: "blue"}).every(s => [s.title, s.chineseTitle, s.composer].some(v => v?.toLowerCase().includes("blue"))));
  assert.equal(filterSongs(songs, { feels: ["bossa"] }).length, 1);
  assert.equal(filterSongs(songs, { speed: "fast" }).length, 1);
  assert.equal(sortSongs(songs, "bars")[0].title, "Blue Bossa");
  assert.equal(sortSongs(songs, "famous")[0].title, "Autumn Leaves");
});
test("所有律动都有中文名称和提示", () => {
  for (const key of Object.keys(FEELS)) {
    assert.ok(FEELS[key]);
    assert.ok(TIPS[key]);
  }
});
