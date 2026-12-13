import type { Game } from "./game.ts";
export const levels = [
  "入门",
  "初级",
  "中级",
  "高级",
  "大师",
  "练习",
  "自定义",
];
export type Profile = { skill: number; seconds: number };
type Result = { best: string; lines: { move: string; score: number }[] };
declare global {
  interface Window {
    opponent?: {
      move: (
        fen: string,
        moves: string,
        skill: number,
        ms: number,
        compare: boolean,
      ) => Promise<Result | null>;
      stop: () => void;
    };
  }
}
export function pickMove({ best, lines }: Result, repeats: Set<string>) {
  const top = lines.find((x) => x.move === best);
  if (!repeats.has(best) || !top) return best;
  return (
    lines.find(
      (x) => !repeats.has(x.move) && x.score >= Math.max(0, top.score - 12),
    )?.move ?? best
  );
}

export function botTurn(
  game: Game,
  level: number,
  custom: Profile,
  done: (lan: string) => void,
  failed: () => void,
) {
  const fen = game.history[0]?.before ?? game.board.fen();
  const moves = game.history.map((m) => m.lan).join(" ");
  if (level === 5) {
    const options = game.options();
    const id = setTimeout(
      () => done(options[Math.floor(Math.random() * options.length)].lan),
      100,
    );
    return () => clearTimeout(id);
  }
  const skill = level === 6 ? custom.skill : [0, 4, 9, 16, 20][level];
  const ms =
    level === 6 ? custom.seconds * 1000 : [100, 200, 450, 2800, 15000][level];
  if (level >= 3 && window.opponent) {
    let cancelled = false;
    const repeats = skill >= 16 ? game.repeatedMoves() : new Set<string>();
    window.opponent
      .move(fen, moves, skill, ms, repeats.size > 0)
      .then((result) => {
        if (cancelled) return;
        if (!result) failed();
        else done(pickMove(result, repeats));
      })
      .catch(() => {
        if (!cancelled) failed();
      });
    return () => {
      cancelled = true;
      window.opponent?.stop();
    };
  }
  const worker = new Worker("./engine/stockfish-17.1-lite-single-03e3232.js");
  const timer = setTimeout(fail, ms + 15000);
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
      worker.postMessage("setoption name Skill Level value " + skill);
      worker.postMessage(
        "position fen " + fen + (moves ? " moves " + moves : ""),
      );
      worker.postMessage(
        (level < 3 ? "go depth " + [3, 6, 10][level] : "go") +
          " movetime " +
          ms,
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
