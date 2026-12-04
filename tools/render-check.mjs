import puppeteer from "puppeteer-core";
import { mkdir, writeFile } from "node:fs/promises";
import { startServer } from "./server.mjs";
const server = await startServer(0),
  port = server.address().port;
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});
const errors = [];
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle0" });
  await page.waitForSelector("#songView:not([hidden])");
  if (await page.$("#guide[open]")) await page.click("#closeGuide");
  await mkdir("docs/screenshots", { recursive: true });
  await page.screenshot({ path: "docs/screenshots/home.png" });
  await page.click("#play");
  await page.waitForFunction(() => window.jazzEngine?.playing, {
    timeout: 60000,
  });
  await page.evaluate(() => {
    const e = window.jazzEngine;
    const recorder = e.ctx.createScriptProcessor(4096, 2, 2);
    const mute = e.ctx.createGain();
    mute.gain.value = 0;
    window.recorded = [];
    recorder.onaudioprocess = (event) => {
      window.recorded.push([
        new Float32Array(event.inputBuffer.getChannelData(0)),
        new Float32Array(event.inputBuffer.getChannelData(1)),
      ]);
    };
    e.master.connect(recorder);
    recorder.connect(mute).connect(e.ctx.destination);
    window.recorder = recorder;
  });
  await page.waitForFunction(() => !!window.jazzEngine.current()?.bar, {
    timeout: 15000,
  });
  await page.evaluate(() => { document.querySelector('#rangeStart').value = 17; document.querySelector('#rangeEnd').value = 24; });
  await page.click('#stop'); await page.click('#play');
  await page.waitForFunction(() => window.jazzEngine.current()?.bar?.songIndex >= 16, {timeout:15000});
  await page.screenshot({ path: "docs/screenshots/playing.png" });
  await page.waitForFunction(
    () =>
      window.recorded.reduce((n, c) => n + c[0].length, 0) >=
      window.jazzEngine.ctx.sampleRate * 20,
    { timeout: 60000 },
  );
  const recording = await page.evaluate(() => {
    window.recorder.disconnect();
    const chunks = window.recorded;
    let length = chunks.reduce((n, c) => n + c[0].length, 0);
    const buffer = new ArrayBuffer(44 + length * 4),
      view = new DataView(buffer),
      rate = window.jazzEngine.ctx.sampleRate;
    const str = (at, s) =>
      [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
    str(0, "RIFF");
    view.setUint32(4, 36 + length * 4, true);
    str(8, "WAVE");
    str(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 2, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, rate * 4, true);
    view.setUint16(32, 4, true);
    view.setUint16(34, 16, true);
    str(36, "data");
    view.setUint32(40, length * 4, true);
    let offset = 44,
      sum = 0;
    for (const chunk of chunks)
      for (let i = 0; i < chunk[0].length; i++)
        for (let c = 0; c < 2; c++) {
          const x = Math.max(-1, Math.min(1, chunk[c][i]));
          sum += x * x;
          view.setInt16(offset, x < 0 ? x * 32768 : x * 32767, true);
          offset += 2;
        }
    let binary = "";
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.length; i += 32768)
      binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return {
      wav: btoa(binary),
      rms: Math.sqrt(sum / (length * 2)),
      seconds: length / rate,
      stats: window.jazzEngine.stats,
    };
  });
  await mkdir("/workspace/jazz-minus-drums/render-check", { recursive: true });
  await writeFile(
    "/workspace/jazz-minus-drums/render-check/autumn.wav",
    Buffer.from(recording.wav, "base64"),
  );
  await page.click("#stop");
  await page.click("#settingsToggle");
  await page.select("#mode", "trading2");
  await page.select("#first", "solo");
  await page.select("#intro", "none");
  await page.click("#settingsClose");
  await page.click("#play");
  await page.waitForFunction(
    () => window.jazzEngine.current()?.bar?.part === "solo",
    { timeout: 15000 },
  );
  await page.screenshot({ path: "docs/screenshots/solo.png" });
  await page.click("#stop"); await page.type("#search", "Blue"); await page.screenshot({path:"docs/screenshots/filtered.png"}); await page.click("#help"); await page.screenshot({path:"docs/screenshots/help.png"});
  const counts = Object.fromEntries(
    [0, 1].map((c) => [
      c,
      recording.stats.filter((e) => e.channel === c).length,
    ]),
  );
  console.log(
    `录音 ${recording.seconds.toFixed(1)} 秒，通道音符数 ${JSON.stringify(counts)}，音符范围 ${Math.min(...recording.stats.map((e) => e.note))}–${Math.max(...recording.stats.map((e) => e.note))}，RMS ${recording.rms.toFixed(5)}`,
  );
  if (!recording.rms || errors.length)
    throw Error(`渲染检查失败：${errors.join("; ")}`);
  console.log("浏览器控制台无错误。");
} finally {
  await browser.close();
  server.close();
}
