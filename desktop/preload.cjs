const { contextBridge, ipcRenderer, webUtils } = require("electron");
contextBridge.exposeInMainWorld("pgnFiles", {
  guard: (pgn, mode) => ipcRenderer.sendSync("pgn", pgn, mode),
  protect: (file) =>
    ipcRenderer.sendSync("protect", webUtils.getPathForFile(file)),
});
contextBridge.exposeInMainWorld("evaluatePosition", (fen, depth, ms, count) =>
  ipcRenderer.invoke("evaluate-position", fen, depth, ms, count),
);
contextBridge.exposeInMainWorld("stopSearch", () =>
  ipcRenderer.send("stop-search"),
);
contextBridge.exposeInMainWorld("opponent", {
  move: (fen, moves, skill, ms, compare) =>
    ipcRenderer.invoke("bot-move", fen, moves, skill, ms, compare),
  stop: () => ipcRenderer.send("stop-bot"),
});
