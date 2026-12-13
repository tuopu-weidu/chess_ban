import type { Game } from "./game.ts";
export const levels = ["入门", "初级", "中级", "高级", "大师"];
export function botTurn(
  game: Game,
  level: number,
  done: (lan: string) => void,
  failed: () => void,
) {
  const worker = new Worker("./engine/stockfish-17.1-lite-single-03e3232.js");
  const fen = game.history[0]?.before ?? game.board.fen();
  const moves = game.history.map((m) => m.lan).join(" ");
  const timer = setTimeout(fail, 15000);
  function stop() {
    clearTimeout(timer);
    worker.terminate();
  }
  function fail() {
    stop();
    failed();
  }
  worker.onerror = fail;
  worker.onmessage = ({ data }) => {
    if (data === "uciok") {
      worker.postMessage(
        "setoption name Skill Level value " + [0, 4, 9, 15, 20][level],
      );
      worker.postMessage(
        "position fen " + fen + (moves ? " moves " + moves : ""),
      );
      worker.postMessage(
        "go depth " +
          [3, 6, 10, 14, 20][level] +
          " movetime " +
          [100, 200, 450, 850, 1800][level],
      );
    }
    if (data.startsWith("bestmove ")) {
      stop();
      done(data.split(" ")[1]);
    }
  };
  worker.postMessage("uci");
  return stop;
}
