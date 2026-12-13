const { contextBridge, ipcRenderer, webUtils } = require("electron");
contextBridge.exposeInMainWorld("pgnFiles", {
  guard: (pgn, mode) => ipcRenderer.sendSync("pgn", pgn, mode),
  protect: (file) =>
    ipcRenderer.sendSync("protect", webUtils.getPathForFile(file)),
});
contextBridge.exposeInMainWorld("evaluatePosition", (fen, deep) =>
  ipcRenderer.invoke("evaluate-position", fen, deep),
);
