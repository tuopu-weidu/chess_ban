import { Chess, type Move } from "chess.js";
export type Variation = { score: number; pv: string[]; mate?: number };
const cache = new Map<string, Promise<Variation[]>>();
let worker: Worker | undefined;
let queue = Promise.resolve();
function search(fen: string): Promise<Variation[]> {
  return new Promise((resolve, reject) => {
    const w = (worker ??= new Worker(
      "./engine/stockfish-17.1-lite-single-03e3232.js",
    ));
    const result: Variation[] = [];
    function fail() {
      clearTimeout(timer);
      w.terminate();
      worker = undefined;
      reject(Error("Stockfish 加载失败"));
    }
    const timer = setTimeout(fail, 18000);
    w.onerror = fail;
    w.onmessage = ({ data }) => {
      const m = /multipv (\d+) score (cp|mate) (-?\d+).*? pv (.+)/.exec(data);
      if (m) {
        const n = Number(m[3]),
          mate = m[2] === "mate" ? n : undefined;
        result[Number(m[1]) - 1] = {
          score: mate === undefined ? n : Math.sign(n) * (10000 - Math.abs(n)),
          pv: m[4].trim().split(/\s+/),
          mate,
        };
      }
      if (/^bestmove/.test(data)) {
        clearTimeout(timer);
        resolve(result.filter(Boolean));
      }
    };
    w.postMessage("setoption name MultiPV value 2");
    w.postMessage("position fen " + fen);
    w.postMessage("go depth 10");
  });
}
declare global {
  interface Window {
    evaluatePosition?: (
      fen: string,
      deep: boolean,
    ) => Promise<Variation[] | null>;
  }
}
export let engineName = "Stockfish";
export function analyse(position: string, deep = false) {
  const fen = (deep ? "review:" : "live:") + position;
  const existing = cache.get(fen);
  if (existing) return existing;
  const pending = queue.then(async () => {
    const lines = await window
      .evaluatePosition?.(position, deep)
      .catch(() => null);
    if (lines?.length) {
      engineName = "Stockfish 18";
      return lines;
    }
    engineName = "Stockfish 17.1 Lite";
    return search(position);
  });
  queue = pending.then(
    () => {},
    () => {
      cache.delete(fen);
    },
  );
  if (cache.size >= 600) cache.delete(cache.keys().next().value!);
  cache.set(fen, pending);
  return pending;
}
export function grade(m: Move, before: Variation[], after: Variation[]) {
  const best = before[0];
  if (!best) return "";
  if (m.lan === best.pv[0]) {
    const gap = before[1] ? best.score - before[1].score : 0;
    return gap >= 180 && best.score >= -80 ? "!!" : gap >= 45 ? "!" : "";
  }
  const loss = best.score + (after[0]?.score ?? 0);
  return loss >= 220 ? "??" : loss >= 95 ? "?" : loss >= 45 ? "?!" : "";
}
export function describe(fen: string, v: Variation) {
  const c = new Chess(fen);
  const san = [];
  for (const token of v.pv.slice(0, 5)) {
    try {
      san.push(c.move(token).san);
    } catch {
      break;
    }
  }
  const score = v.score * (fen.split(" ")[1] === "w" ? 1 : -1);
  const label =
    v.mate !== undefined
      ? (score > 0 ? "白" : "黑") + "方 " + Math.abs(v.mate) + " 步杀"
      : Math.abs(score) < 35
        ? "均势"
        : (score > 0 ? "白" : "黑") +
          "方优 " +
          (Math.abs(score) / 100).toFixed(2);
  return san.join(" ") + " · " + label;
}
