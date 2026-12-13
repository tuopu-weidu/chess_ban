require("./engine.cjs");
const { app, BrowserWindow, Menu } = require("electron");
const { ipcMain, dialog } = require("electron");
const fs = require("node:fs");
let destination;
const originals = new Set();
function identity(file) {
  const stat = fs.statSync(file, { bigint: true });
  return String(stat.dev) + ":" + String(stat.ino);
}
ipcMain.on("protect", (event, file) => {
  if (file && fs.existsSync(file)) originals.add(identity(file));
  event.returnValue = true;
});
ipcMain.on("pgn", (event, text, mode) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  let ok = false;
  try {
    if (mode === "reset") {
      destination = undefined;
      ok = true;
      return;
    }
    let choice = 1;
    if (mode === "guard")
      choice = dialog.showMessageBoxSync(win, {
        type: "question",
        message: "当前棋局尚未保存",
        detail: "放弃后将丢失未保存的走法和结果。",
        buttons: ["保存", "另存为", "放弃更改", "取消"],
        cancelId: 3,
        defaultId: 0,
        noLink: true,
      });
    if (choice === 3) return;
    if (choice === 2) {
      ok = true;
      return;
    }
    const target =
      (choice === 0 && destination) ||
      dialog.showSaveDialogSync(win, {
        defaultPath: "ChessBan-" + Date.now() + ".pgn",
        filters: [{ name: "PGN", extensions: ["pgn"] }],
      });
    if (!target) return;
    if (
      !/\.pgn$/i.test(target) ||
      (fs.existsSync(target) && originals.has(identity(target)))
    )
      throw Error("请选择新的 PGN 文件，导入的原文件受保护。");
    const temp = target + "." + require("node:crypto").randomUUID() + ".tmp";
    fs.writeFileSync(temp, text, { flag: "wx" });
    fs.renameSync(temp, target);
    destination = target;
    ok = true;
  } catch (err) {
    dialog.showErrorBox("保存失败", err.message);
  } finally {
    event.returnValue = ok;
  }
});
const path = require("node:path");
const acrylic =
  process.platform === "win32" &&
  Number(require("node:os").release().split(".")[2]) >= 22621;
const mac = process.platform === "darwin";
function openBoard() {
  destination = undefined;
  const win = new BrowserWindow({
    useContentSize: true,
    icon: path.join(__dirname, "chess-ban.png"),
    titleBarStyle: "hidden",
    ...(process.platform === "darwin"
      ? { trafficLightPosition: { x: 18, y: 23 } }
      : {
          titleBarOverlay: {
            color: "#f6f7f4",
            symbolColor: "#22312c",
            height: 60,
          },
        }),
    width: 1120,
    height: 840,
    minWidth: 900,
    minHeight: 680,
    backgroundColor: acrylic || mac ? "#00000000" : "#ebeff2",
    ...(acrylic ? { backgroundMaterial: "acrylic" } : {}),
    ...(mac
      ? { vibrancy: "under-window", visualEffectState: "followWindow" }
      : {}),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event) => event.preventDefault());
  win.webContents.on("render-process-gone", (_, details) => {
    if (!win.isDestroyed() && details.reason !== "clean-exit")
      dialog.showErrorBox("Chess Ban", "Renderer stopped: " + details.reason);
  });
  win
    .loadFile(path.join(__dirname, "index.html"), {
      query: {
        desktop: process.platform,
        material: acrylic || mac ? "native" : "solid",
      },
    })
    .catch((error) => dialog.showErrorBox("Chess Ban", error.message));
}
app.whenReady().then(() => {
  if (process.platform !== "darwin") Menu.setApplicationMenu(null);
  openBoard();
  app.on("activate", () => {
    if (!BrowserWindow.getAllWindows().length) openBoard();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
