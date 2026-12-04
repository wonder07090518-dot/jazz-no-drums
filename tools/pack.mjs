import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, copyFileSync } from "node:fs";
spawnSync(process.execPath, ["tools/icon.mjs"], { stdio: "inherit" });
let icon;
if (process.platform === "darwin") {
  mkdirSync("assets/icon.iconset", { recursive: true });
  for (const n of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) {
      const suffix = scale === 2 ? "@2x" : "";
      spawnSync(
        "sips",
        [
          "-z",
          String(n * scale),
          String(n * scale),
          "assets/icon.png",
          "--out",
          `assets/icon.iconset/icon_${n}x${n}${suffix}.png`,
        ],
        { stdio: "ignore" },
      );
    }
  }
  const r = spawnSync("iconutil", [
    "-c",
    "icns",
    "assets/icon.iconset",
    "-o",
    "assets/icon.icns",
  ]);
  if (r.status === 0) icon = "assets/icon.icns";
}
const args = [
  ".",
  "无鼓爵士伴奏",
  "--platform=darwin",
  "--arch=arm64",
  "--out=dist-app",
  "--overwrite",
  "--ignore=^/dist-app",
  "--ignore=^/docs",
  "--ignore=^/tests",
  "--ignore=^/data/upstream",
  "--ignore=^/\\.git",
];
if (icon && existsSync(icon)) args.push(`--icon=${icon.replace(/\.icns$/, "")}`);
const result = spawnSync(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["electron-packager", ...args],
  { stdio: "inherit" },
);
process.exit(result.status || 0);
