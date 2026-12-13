const { app, BrowserWindow, Menu } = require("electron");
const path = require("node:path");
function openBoard() {
  const win = new BrowserWindow({
    useContentSize: true,
    icon: path.join(__dirname, "chess-ban.png"),
    titleBarStyle: "hidden",
    ...(process.platform === "darwin"
      ? { trafficLightPosition: { x: 18, y: 23 } }
      : {
          titleBarOverlay: {
            color: "#ffffff",
            symbolColor: "#22312c",
            height: 60,
          },
        }),
    width: 1120,
    height: 840,
    minWidth: 900,
    minHeight: 680,
    backgroundColor: "#f6f7f4",
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event) => event.preventDefault());
  win.loadFile(path.join(__dirname, "index.html"), {
    query: { desktop: process.platform },
  });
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
