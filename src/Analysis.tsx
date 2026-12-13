import { useEffect, useState } from "react";
import { ChartNoAxesCombined, Pause, Play, X } from "lucide-react";
import type { Game } from "./game.ts";
import {
  analyse,
  engineName,
  grade,
  describe,
  type Variation,
} from "./engine.ts";
const annotations = new WeakMap<object, string>();
export function useMarks(game: Game, review: boolean) {
  const [, tick] = useState(0);
  const size = game.history.length;
  useEffect(() => {
    let cancelled = false;
    async function run() {
      for (const m of [...game.history].reverse()) {
        if (cancelled) return;
        if (annotations.has(m)) continue;
        const before = await analyse(m.before);
        if (cancelled) return;
        const after = m.san.endsWith("#") ? [] : await analyse(m.after);
        annotations.set(m, grade(m, before, after));
        if (!cancelled) tick((n) => n + 1);
      }
    }
    if (!review) void run().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [game, size, review]);
  return annotations;
}

import { Chess } from "chess.js";
import { names } from "./Piece.tsx";
export type Arrow = { move: string; color: string };
const green = "#008665",
  red = "#ce4938",
  gold = "#bd7206";
export function Arrows({ arrows, flip }: { arrows: Arrow[]; flip: boolean }) {
  function point(token: string) {
    const x = token.charCodeAt(0) - 97 + 0.5,
      y = 8.5 - Number(token[1]);
    return flip ? [8 - x, 8 - y] : [x, y];
  }
  return (
    <svg viewBox="0 0 8 8" className="arrows" aria-hidden="true">
      {arrows.map(({ move, color }, i) => {
        const [x, y] = point(move),
          [a, b] = point(move.slice(2));
        const length = Math.hypot(a - x, b - y);
        return (
          <g
            key={i}
            opacity=".88"
            transform={`translate(${x} ${y}) rotate(${(Math.atan2(b - y, a - x) * 180) / Math.PI})`}
            fill={color}
          >
            <path
              d={`M.14 -.065 H${length - 0.34} V-.19 L${length} 0 L${length - 0.34} .19 V.065 H.14Z`}
            />
          </g>
        );
      })}
    </svg>
  );
}
function explain(fen: string, move: string) {
  const c = new Chess(fen);
  const m = c.move(move);
  const actor = (m.color === "w" ? "白" : "黑") + names[m.piece];
  if (c.isCheckmate()) return actor + "走到 " + m.to + " 直接将死。";
  if (m.isKingsideCastle() || m.isQueensideCastle())
    return "王车易位，让王离开中路。";
  if (m.captured)
    return (
      actor +
      "吃掉 " +
      m.to +
      " 的" +
      names[m.captured] +
      (c.inCheck() ? "，同时将军。" : "。")
    );
  if (c.inCheck()) return actor + "在 " + m.to + " 将军，对方必须应将。";
  const targets = c
    .board()
    .flat()
    .filter(
      (p) =>
        p &&
        p.color !== m.color &&
        c.attackers(p.square, m.color).includes(m.to),
    );
  const victim = targets.find((p) => p && "qr".includes(p.type)) ?? targets[0];
  if (victim)
    return (
      actor +
      "走到 " +
      m.to +
      "，瞄准 " +
      victim.square +
      " 的" +
      names[victim.type] +
      "。"
    );
  return actor + "走到 " + m.to + "，留意对方接下来的应对。";
}
export function Analysis({
  source,
  position,
  start,
  step,
  draw,
  exit,
  manual,
  active,
}: {
  source: Game;
  position: Game;
  start: () => void;
  step: (n: number) => void;
  draw: (a: Arrow[]) => void;
  exit: () => void;
  manual: number;
  active: boolean;
}) {
  const moves = source.history,
    n = position.history.length;
  const [playing, play] = useState(false);
  const [compare, show] = useState(false);
  const [snapshot, set] = useState<{
    position: Game;
    index: number;
    before: Variation[];
    after: Variation[];
    mark: string;
  }>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    play(false);
    show(false);
    set(undefined);
    draw([]);
  }, [manual, source]);
  useEffect(() => {
    if (!active || compare) return;
    let cancel = false;
    let timer: number;
    draw([]);
    fail(false);
    set(undefined);
    async function scan() {
      const m = moves[n - 1];
      const before = m ? await analyse(m.before, true) : [];
      if (cancel) return;
      const after = position.result
        ? []
        : await analyse(position.board.fen(), true);
      if (cancel) return;
      const mark = m ? grade(m, before, after) : "";
      if (m) annotations.set(m, mark);
      set({ position, index: n, before, after, mark });
      if (after[0])
        draw([
          { move: after[0].pv[0], color: mark.startsWith("?") ? red : green },
        ]);
      if (playing) {
        if (mark || n === moves.length || after[0]?.mate) play(false);
        else timer = window.setTimeout(() => step(n + 1), 850);
      }
    }
    void scan().catch(() => {
      if (!cancel) {
        fail(true);
        play(false);
      }
    });
    return () => {
      cancel = true;
      clearTimeout(timer);
    };
  }, [source, position, active, compare, playing, manual]);
  if (!active)
    return (
      <div className="analysis">
        <button
          onClick={() => {
            start();
            play(true);
          }}
        >
          <ChartNoAxesCombined />
          对局分析
        </button>
      </div>
    );
  const info =
    compare || snapshot?.position === position ? snapshot : undefined;
  const i = info?.index ?? n,
    m = moves[i - 1];
  const choice = info?.before[0],
    reply = info?.after[0];
  const missed = info?.mark.startsWith("?");
  const finished = n === moves.length && !compare;
  function resume() {
    show(false);
    if (i < moves.length) {
      step(i + 1);
      play(true);
    } else if (compare) step(i);
    else {
      step(0);
      play(true);
    }
  }
  return (
    <div className="analysis lesson">
      <div className="lessonBar">
        <span>
          {engineName} · {playing ? "复盘中" : finished ? "复盘结束" : "暂停"}
        </span>
        <button
          title={playing ? "暂停" : "继续播放"}
          onClick={() => (playing ? play(false) : resume())}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <button title="结束分析" onClick={exit}>
          <X />
        </button>
      </div>
      {failed ? (
        "引擎暂不可用"
      ) : !info ? (
        "正在评估局面…"
      ) : (
        <>
          {m && (
            <h4>
              {m.san} {info.mark} ·{" "}
              {missed
                ? "值得改进"
                : info.mark
                  ? "关键好棋"
                  : m.san.endsWith("#")
                    ? "将死"
                    : "实战"}
            </h4>
          )}
          {compare && choice && m ? (
            <>
              <p>
                {choice.pv[0] === m.lan
                  ? "实战与首选一致。"
                  : "橙色为实战，绿色为推荐。"}
                {explain(m.before, choice.pv[0])}
              </p>
              <p>{describe(m.before, choice)}</p>
            </>
          ) : reply ? (
            <>
              <p>
                {missed ? "对手可以这样回应。" : ""}
                {explain(position.board.fen(), reply.pv[0])}
              </p>
              <p>首选 {describe(position.board.fen(), reply)}</p>
              {info.after[1] && (
                <p>备选 {describe(position.board.fen(), info.after[1])}</p>
              )}
            </>
          ) : (
            <p>{position.result || source.result}</p>
          )}
          {m && choice && (
            <button
              className="compare"
              onClick={() => {
                play(false);
                show(!compare);
                if (compare) step(i);
                else {
                  step(i - 1);
                  draw([
                    ...(choice.pv[0] !== m.lan
                      ? [{ move: m.lan, color: gold }]
                      : []),
                    { move: choice.pv[0], color: green },
                  ]);
                }
              }}
            >
              {compare
                ? "返回实战"
                : choice.pv[0] === m.lan
                  ? "回看最佳着"
                  : "比较走法"}
            </button>
          )}
          {finished &&
            ["w", "b"].map((color) => {
              const own = moves.filter((x) => x.color === color);
              return (
                <p key={color}>
                  {color === "w" ? "白方" : "黑方"} · 亮点{" "}
                  {
                    own.filter((x) => annotations.get(x)?.startsWith("!"))
                      .length
                  }{" "}
                  · 待改进{" "}
                  {
                    own.filter((x) => annotations.get(x)?.startsWith("?"))
                      .length
                  }
                </p>
              );
            })}
        </>
      )}
    </div>
  );
}
