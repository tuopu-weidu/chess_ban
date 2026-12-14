const { spawn } = require("node:child_process");
const { createInterface } = require("node:readline");
const path = require("node:path");
const { app, ipcMain } = require("electron");
let proc, active;
function start() {
  const child = spawn(
    path.join(
      process.resourcesPath,
      "engine",
      process.platform === "win32" ? "sf18.exe" : "sf18",
    ),
    [],
    { windowsHide: true, stdio: ["pipe", "pipe", "ignore"] },
  );
  proc = child;
  function stop() {
    if (proc !== child) return;
    proc = undefined;
    child.kill();
    active?.finish(null);
  }
  child.on("error", stop);
  child.stdin.on("error", stop);
  child.once("exit", stop);
  createInterface({ input: child.stdout }).on("line", (line) => {
    if (proc !== child || !active) return;
    const m = /multipv (\d+) score (cp|mate) (-?\d+).*? pv (.+)/.exec(line);
    if (m) {
      const n = Number(m[3]),
        mate = m[2] === "mate" ? n : undefined;
      active.lines[Number(m[1]) - 1] = {
        score: mate === undefined ? n : Math.sign(n) * (10000 - Math.abs(n)),
        mate,
        pv: m[4].trim().split(/\s+/),
      };
    }
    if (line.startsWith("bestmove"))
      active.finish(active.lines.filter(Boolean));
  });
  child.stdin.write(
    "uci\nsetoption name Threads value 2\nsetoption name Hash value 64\nsetoption name MultiPV value 2\nisready\n",
  );
}
ipcMain.handle("evaluate-position", (_, fen, depth, ms, count) => {
  if (
    ![2, 3, 5].includes(count) ||
    !Number.isInteger(depth) ||
    depth < 1 ||
    depth > 60 ||
    !Number.isInteger(ms) ||
    ms < 100 ||
    ms > 120000 ||
    active ||
    typeof fen !== "string" ||
    fen.length > 150 ||
    !/^[1-8prnbqkPRNBQK/]+ [wb] [KQkq-]+ ([a-h][36]|-) \d+ \d+$/.test(fen)
  )
    return null;
  if (!proc) start();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      proc?.kill();
    }, ms + 12000);
    active = {
      lines: [],
      finish(result) {
        clearTimeout(timer);
        active = null;
        resolve(result);
      },
    };
    proc.stdin.write(
      `setoption name MultiPV value ${count}\nposition fen ` +
        fen +
        "\ngo depth " +
        `${depth} movetime ${ms}` +
        "\n",
    );
  });
});
ipcMain.on("stop-search", () => {
  if (active) proc?.stdin.write("stop\n");
});
let opponent;
ipcMain.on("stop-bot", () => opponent?.kill());
// A cancelled quit must leave the current game running. On macOS the app
// remains in the Dock after the last board closes.
function stopEngines() {
  proc?.kill();
  opponent?.kill();
}
app.on("window-all-closed", stopEngines);
app.on("will-quit", stopEngines);
ipcMain.handle("bot-move", (_, fen, moves, skill, ms, compare) => {
  if (
    typeof fen !== "string" ||
    fen.length > 150 ||
    !/^[1-8prnbqkPRNBQK/]+ [wb] [KQkq-]+ ([a-h][36]|-) \d+ \d+$/.test(fen) ||
    typeof moves !== "string" ||
    moves.length > 60000 ||
    !moves
      .split(" ")
      .every((m) => !m || /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)) ||
    !Number.isInteger(skill) ||
    skill < 0 ||
    skill > 20 ||
    !Number.isInteger(ms) ||
    ms < 100 ||
    ms > 120000
  )
    return null;
  opponent?.kill();
  return new Promise((resolve) => {
    const child = spawn(
      path.join(
        process.resourcesPath,
        "engine",
        process.platform === "win32" ? "sf18.exe" : "sf18",
      ),
      [],
      { windowsHide: true, stdio: ["pipe", "pipe", "ignore"] },
    );
    opponent = child;
    const timer = setTimeout(() => finish(null), ms + 12000);
    const lines = [];
    function finish(result) {
      clearTimeout(timer);
      if (opponent === child) opponent = undefined;
      resolve(result);
      child.kill();
    }
    child.once("error", () => finish(null));
    child.stdin.on("error", () => finish(null));
    child.once("exit", () => finish(null));
    createInterface({ input: child.stdout }).on("line", (line) => {
      if (line === "uciok") {
        child.stdin.write(
          [
            "setoption name Threads value " +
              Math.min(4, require("node:os").availableParallelism()),
            "setoption name Hash value 128",
            "setoption name Skill Level value " + skill,
            "setoption name MultiPV value " + (compare ? 4 : 1),
            "isready",
          ].join("\n") + "\n",
        );
      }
      if (line === "readyok")
        child.stdin.write(
          "position fen " +
            fen +
            (moves ? " moves " + moves : "") +
            "\ngo movetime " +
            ms +
            "\n",
        );
      const m = /multipv (\d+) score cp (-?\d+).*? pv (\w+)/.exec(line);
      if (m) lines[+m[1] - 1] = { score: +m[2], move: m[3] };
      if (line.startsWith("bestmove "))
        finish({ best: line.split(" ")[1], lines: lines.filter(Boolean) });
    });
    child.stdin.write("uci\n");
  });
});
