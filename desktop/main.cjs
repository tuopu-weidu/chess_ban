const { app, BrowserWindow, Menu } = require("electron");
const path = require("node:path");
function openBoard() {
  const win = new BrowserWindow({
    useContentSize: true,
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
  win.loadFile(path.join(__dirname, "index.html"));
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
