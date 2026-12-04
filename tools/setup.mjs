import fs from "node:fs/promises";
import { spawnSync } from "node:child_process";
async function download(url, path, min) {
  const response = await fetch(url);
  if (!response.ok) throw Error(`下载失败 ${response.status}: ${url}`);
  const data = Buffer.from(await response.arrayBuffer());
  if (data.length < min)
    throw Error(`下载文件过小: ${path} (${data.length} bytes)`);
  await fs.writeFile(path, data);
  console.log(`已下载 ${path}（${data.length} 字节）`);
}
await fs.mkdir("assets", { recursive: true });
await fs.mkdir("data/upstream", { recursive: true });
await download(
  "https://raw.githubusercontent.com/mrbumpy409/GeneralUser-GS/main/GeneralUser-GS.sf2",
  "assets/GeneralUser-GS.sf2",
  20_000_000,
);
await download(
  "https://raw.githubusercontent.com/mikeoliphant/JazzStandards/master/JazzStandards.json",
  "data/upstream/JazzStandards.json",
  100_000,
);
for (const [url, dir, env] of [
  ['https://github.com/00sapo/OpenEWLD.git', 'data/upstream/OpenEWLD', 'OPENEWLD_DIR'],
  ['https://github.com/richardjs/freed-jazz.git', 'data/upstream/FreedJazz', 'FREED_JAZZ_DIR'],
]) {
  if (process.env[env]) continue;
  try { await fs.access(dir); } catch {
    const clone = spawnSync('git', ['clone', '--depth', '1', url, dir], {stdio:'inherit'});
    if (clone.status !== 0) throw Error(`下载失败: ${url}`);
  }
}
const r = spawnSync(process.execPath, ["tools/build-library.mjs"], {
  stdio: "inherit",
});
if (r.status !== 0) process.exit(r.status || 1);

const melodies = spawnSync(process.execPath, ['tools/build-melodies.mjs'], {stdio:'inherit'});
if (melodies.status !== 0) process.exit(melodies.status || 1);
