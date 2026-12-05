import { app, BrowserWindow, shell, ipcMain, dialog, Menu } from "electron";
import { menuTemplate, contextMenuTemplate } from "./menu.js";
import { startServer } from "../tools/server.mjs";
import { fileURLToPath } from "node:url";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
app.commandLine.appendSwitch("lang", "zh-CN");
let server;
let writeQueue = Promise.resolve();
const settingsPath = () => join(app.getPath("userData"), "settings.json");
ipcMain.handle("read-settings", async () => { try { return JSON.parse(await readFile(settingsPath(), "utf8")); } catch { return {}; } });
ipcMain.handle("write-settings", (_event, data) => { writeQueue = writeQueue.catch(() => {}).then(async () => { await mkdir(app.getPath("userData"), { recursive: true }); await writeFile(settingsPath(), JSON.stringify(data)); }); return writeQueue; });
ipcMain.handle("save-wav", async (_event, name, bytes) => { const dir = join(app.getPath("music"), "无鼓爵士伴奏"); await mkdir(dir, {recursive:true}); const result = await dialog.showSaveDialog({title:"导出伴奏", buttonLabel:"保存", defaultPath:join(dir, name.replace(/[\\/:*?"<>|]/g, "_") + ".wav"), filters:[{name:"WAV 音频", extensions:["wav"]}]}); if (!result.canceled && result.filePath) await writeFile(result.filePath, Buffer.from(bytes)); return !result.canceled; });
app.name = "无鼓爵士伴奏";
app.whenReady().then(async () => {
  app.setAboutPanelOptions({ applicationName: "无鼓爵士伴奏", applicationVersion: app.getVersion(), copyright: "无鼓爵士伴奏" });
  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate({ help: () => BrowserWindow.getFocusedWindow()?.webContents.executeJavaScript("document.getElementById(\"help\").click()") })));
  for (let port = 18765; port <= 18865; port++) {
    try { server = await startServer(port); break; } catch (error) { if (error.code !== "EADDRINUSE" || port === 18865) throw error; }
  }
  const window = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 800,
    minHeight: 600,
    title: "无鼓爵士伴奏",
    backgroundColor: "#101215",
    webPreferences: {
      preload: fileURLToPath(new URL("./preload.js", import.meta.url)),
      contextIsolation: true,
      sandbox: false,
      nodeIntegration: false,
    },
  });
  window.webContents.on("context-menu", () => Menu.buildFromTemplate(contextMenuTemplate()).popup({ window }));
  const origin = `http://127.0.0.1:${server.address().port}`;
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(origin + "/")) event.preventDefault();
  });
  await window.loadURL(`${origin}/src/index.html`);
});
app.on("window-all-closed", () => {
  server?.close();
  app.quit();
});
