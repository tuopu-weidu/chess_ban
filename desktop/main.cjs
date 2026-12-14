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
  try {
    if (file) originals.add(identity(file));
    event.returnValue = true;
  } catch {
    event.returnValue = false;
  }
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
    let choice = mode === "save" ? 0 : 1;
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
        defaultPath: path.join(
          app.getPath("documents"),
          `ChessBan-${Date.now()}.pgn`,
        ),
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
let board;
let ready = false;
let pendingFile;
function showBoard() {
  if (!board) openBoard();
  if (board.isMinimized()) board.restore();
  board.show();
}
function deliverFile() {
  if (!ready || !pendingFile) return;
  const file = pendingFile;
  pendingFile = undefined;
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile() || !/\.(pgn|game)$/i.test(file))
      throw Error("请选择 PGN 或 Apple Chess 棋谱");
    if (stat.size > 1024 * 1024) throw Error("棋谱超过 1 MiB");
    const data = fs.readFileSync(file);
    originals.add(identity(file));
    board.webContents.send("board-command", "open", path.basename(file), data);
  } catch (error) {
    dialog.showErrorBox("导入失败", error.message);
  }
}
if (mac) {
  // Finder may send open-file before Electron or the renderer is ready.
  app.on("open-file", (event, file) => {
    event.preventDefault();
    pendingFile = file;
    if (app.isReady()) {
      showBoard();
      deliverFile();
    }
  });
  ipcMain.on("board-ready", ({ sender }) => {
    if (sender !== board?.webContents) return;
    ready = true;
    deliverFile();
  });
  ipcMain.handle("decode-plist", (_, bytes) => {
    if (
      !(bytes instanceof Uint8Array) ||
      bytes.length > 1024 * 1024 ||
      Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length).toString(
        "ascii",
        0,
        8,
      ) !== "bplist00"
    )
      return null;
    try {
      return require("node:child_process").execFileSync(
        "/usr/bin/plutil",
        ["-convert", "xml1", "-o", "-", "-"],
        {
          input: bytes,
          encoding: "utf8",
          maxBuffer: 4 * 1024 * 1024,
          timeout: 3000,
          stdio: ["pipe", "pipe", "ignore"],
        },
      );
    } catch {
      return null;
    }
  });
}
function macMenu() {
  function command(id, label, accelerator) {
    return {
      id,
      label,
      accelerator,
      click() {
        if (!board && id === "new") return showBoard();
        if (ready) board.webContents.send("board-command", id);
      },
    };
  }
  return Menu.buildFromTemplate([
    { role: "appMenu" },
    {
      label: "文件",
      submenu: [
        command("new", "新对局", "Cmd+N"),
        {
          id: "open",
          label: "打开棋谱…",
          accelerator: "Cmd+O",
          click() {
            showBoard();
            const files = dialog.showOpenDialogSync(board, {
              properties: ["openFile"],
              filters: [{ name: "棋谱", extensions: ["pgn", "game"] }],
            });
            if (files) {
              pendingFile = files[0];
              deliverFile();
            }
          },
        },
        { type: "separator" },
        command("save", "保存棋局", "Cmd+S"),
        command("saveAs", "另存为 PGN…", "Cmd+Shift+S"),
        { type: "separator" },
        { role: "close" },
      ],
    },
    { role: "editMenu" },
    {
      label: "显示",
      submenu: [
        command("flip", "翻转棋盘", "Cmd+F"),
        { role: "togglefullscreen" },
      ],
    },
    { role: "windowMenu" },
  ]);
}
function openBoard() {
  destination = undefined;
  const area = require("electron").screen.getPrimaryDisplay().workAreaSize;
  const win = new BrowserWindow({
    useContentSize: true,
    icon: path.join(__dirname, "chess-ban.png"),
    titleBarStyle: "hidden",
    ...(mac
      ? { trafficLightPosition: { x: 18, y: 23 } }
      : {
          titleBarOverlay: {
            color: "#f6f7f4",
            symbolColor: "#22312c",
            height: 60,
          },
        }),
    width: Math.min(1120, area.width),
    height: Math.min(840, area.height),
    minWidth: mac ? 720 : 900,
    minHeight: mac ? 600 : 680,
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
  board = win;
  win.on("closed", () => {
    board = undefined;
    ready = false;
  });
  win.webContents.on("did-start-loading", () => {
    ready = false;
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
  Menu.setApplicationMenu(mac ? macMenu() : null);
  if (!board) openBoard();
  app.on("activate", showBoard);
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
