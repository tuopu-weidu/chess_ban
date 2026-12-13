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
    ![11, 12, 16, 21].includes(depth) ||
    ![100, 270, 500, 1800].includes(ms) ||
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
    }, 12000);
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
app.on("before-quit", () => proc?.kill());
