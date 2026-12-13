import { Chess, type Move } from "chess.js";
export type Variation = { score: number; pv: string[]; mate?: number };
const cache = new Map<string, Promise<Variation[]>>();
let worker: Worker | undefined;
let queue = Promise.resolve();
const limits = {
  live: [12, 270],
  quick: [11, 100],
  standard: [16, 500],
  deep: [21, 1800],
} as const;
export type Level = Exclude<keyof typeof limits, "live"> | "custom";
function search(
  fen: string,
  depth: number,
  ms: number,
  count: number,
): Promise<Variation[]> {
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
    const timer = setTimeout(fail, ms + 18000);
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
    w.postMessage("setoption name MultiPV value " + count);
    w.postMessage("position fen " + fen);
    w.postMessage(`go depth ${depth} movetime ${ms}`);
  });
}
declare global {
  interface Window {
    stopSearch?: () => void;
    evaluatePosition?: (
      fen: string,
      depth: number,
      ms: number,
      count: number,
    ) => Promise<Variation[] | null>;
  }
}
let abort: AbortController | undefined;
export function cancelCustom() {
  if (!abort) return;
  abort.abort();
  window.stopSearch?.();
  worker?.postMessage("stop");
}
export let engineName = "Stockfish";
export function analyse(
  position: string,
  level: keyof typeof limits | readonly [number, number] = "live",
  count = 2,
) {
  const [depth, ms] = typeof level === "string" ? limits[level] : level;
  const fen =
    level + ":" + count + ":" + position.split(" ").slice(0, 5).join(" ");
  const existing = cache.get(fen);
  if (existing) return existing;
  const custom = typeof level !== "string" ? new AbortController() : undefined;
  if (custom) abort = custom;
  const pending = queue.then(async () => {
    custom?.signal.throwIfAborted();
    const lines = await window
      .evaluatePosition?.(position, depth, ms, count)
      .catch(() => null);
    custom?.signal.throwIfAborted();
    if (lines?.length) {
      engineName = "Stockfish 18";
      return lines;
    }
    engineName = "Stockfish 17.1 Lite";
    const result = await search(position, depth, ms, count);
    custom?.signal.throwIfAborted();
    return result;
  });
  if (custom)
    void pending
      .finally(() => {
        if (abort === custom) abort = undefined;
      })
      .catch(() => {});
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
export function reviewTargets(moves: Move[], lines: Variation[][]) {
  const targets = new Set<number>();
  moves.forEach((move, i) => {
    if (grade(move, lines[i], lines[i + 1]) || lines[i + 1][0]?.mate) {
      targets.add(i);
      targets.add(i + 1);
    }
  });
  return [...targets];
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
export function describe(
  fen: string,
  v: Variation,
  limit = 5,
  explain = false,
) {
  const c = new Chess(fen);
  const san = [];
  for (const token of v.pv.slice(0, limit)) {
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
  if (explain)
    return [
      san[1] && "对手可能 " + san[1],
      san[2] && "你可接 " + san[2],
      san.length > 3 && "后续 " + san.slice(3).join(" "),
      label,
    ]
      .filter(Boolean)
      .join(" · ");
  return san.join(" ") + " · " + label;
}
