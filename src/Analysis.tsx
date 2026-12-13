import { RotateCcw, List, FastForward } from "lucide-react";
import { sound } from "./audio.ts";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { ChartNoAxesCombined, Pause, Play, X } from "lucide-react";
import type { Game } from "./game.ts";
import {
  analyse,
  cancelCustom,
  reviewTargets,
  type Level,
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
  audible,
}: {
  source: Game;
  position: Game;
  start: () => void;
  step: (n: number) => void;
  draw: (a: Arrow[]) => void;
  exit: () => void;
  manual: number;
  active: boolean;
  audible: boolean;
}) {
  const moves = source.history,
    n = position.history.length;
  const [list, toggleList] = useState(false);
  const [fast, speed] = useState(true);
  const [playing, play] = useState(false);
  const [compare, show] = useState(false);

  const [batch, save] = useState<{ source: Game; lines: Variation[][] }>();
  const [level, setLevel] = useState<Level>(() => {
    const v = localStorage.getItem("reviewLevel");
    return v === "custom" || v === "quick" || v === "deep" ? v : "standard";
  });
  const [depth, setDepth] = useState(
    () => localStorage.getItem("customDepth") ?? "26",
  );
  const [seconds, setSeconds] = useState(
    () => localStorage.getItem("customSeconds") ?? "5",
  );
  const valid =
    Number.isInteger(+depth) &&
    +depth >= 1 &&
    +depth <= 60 &&
    Number.isInteger(+seconds) &&
    +seconds >= 1 &&
    +seconds <= 120;
  const [width, setWidth] = useState(() => {
    const n = Number(localStorage.getItem("reviewWidth"));
    return [2, 3, 5].includes(n) ? n : 3;
  });
  const [extra, setExtra] = useState(0);
  const [count, progress] = useState(0);
  const [failed, fail] = useState(false);
  const lines = batch?.source === source ? batch.lines : undefined;
  useEffect(() => {
    play(false);
    show(false);
    draw([]);
  }, [manual, source]);
  useEffect(() => {
    if (!active) {
      save(undefined);
      return;
    }
    let cancel = false;
    toggleList(false);
    progress(0);
    setExtra(0);
    fail(false);
    show(false);
    draw([]);
    async function scan() {
      const results: Variation[][] = [];
      for (let j = 0; j <= moves.length; j++) {
        const current = moves[j];
        const fen = current?.before ?? source.board.fen();
        const pv =
          !current && source.result
            ? []
            : await analyse(
                fen,
                level === "custom"
                  ? [+depth, +seconds * 1000]
                  : level === "deep"
                    ? "deep"
                    : "quick",
                width,
              );
        if (cancel) return;
        results.push(pv);
        if (j) {
          const move = moves[j - 1];
          annotations.set(move, grade(move, results[j - 1], pv));
          progress(j);
        }
      }
      if (level === "standard") {
        const targets = reviewTargets(moves, results).filter(
          (j) => j < moves.length || !source.result,
        );
        setExtra(targets.length);
        for (const [k, j] of targets.entries()) {
          if (cancel) return;
          results[j] = await analyse(
            moves[j]?.before ?? source.board.fen(),
            "standard",
            width,
          );
          if (cancel) return;
          progress(moves.length + k + 1);
        }
      }
      moves.forEach((move, j) =>
        annotations.set(move, grade(move, results[j], results[j + 1])),
      );
      save({ source, lines: results });
      step(0);
      play(moves.length > 0);
    }
    void scan().catch(() => {
      if (!cancel) fail(true);
    });
    return () => {
      cancel = true;
      if (level === "custom") cancelCustom();
    };
  }, [active, source, level, width, depth, seconds]);
  const index = compare ? n + 1 : n;
  const info = lines
    ? {
        index,
        before: lines[index - 1] ?? [],
        after: lines[index] ?? [],
        mark: annotations.get(moves[index - 1]) ?? "",
      }
    : undefined;
  const keyStep = (ply: number) =>
    ["?", "??", "!", "!!"].includes(annotations.get(moves[ply - 1]) ?? "");
  const accelerated =
    fast && !keyStep(n) && !keyStep(n + 1) && n + 1 < moves.length;
  function advance(ply: number) {
    step(ply);
    if (audible && moves[ply - 1]) sound(moves[ply - 1]);
  }
  useEffect(() => {
    if (!active || !lines || compare) return;
    const mark = annotations.get(moves[n - 1]) ?? "";
    const critical = ["?", "??", "!", "!!"].includes(mark);
    const reply = lines[n]?.[0];
    if (playing && !critical && n < moves.length) {
      draw([]);
      const timer = setTimeout(() => advance(n + 1), accelerated ? 530 : 850);
      return () => clearTimeout(timer);
    }
    play(false);
    if (mark.startsWith("!")) draw([{ move: moves[n - 1].lan, color: green }]);
    else
      draw(
        reply
          ? [{ move: reply.pv[0], color: mark.startsWith("?") ? red : green }]
          : [],
      );
  }, [active, lines, compare, playing, n, manual, fast, audible]);
  if (!active)
    return (
      <div className="analysis config">
        <select
          aria-label="分析程度"
          value={level}
          onChange={(e) => {
            setLevel(e.target.value as Level);
            localStorage.setItem("reviewLevel", e.target.value);
          }}
        >
          <option value="quick">快速</option>
          <option value="standard">标准</option>
          <option value="deep">深入</option>
          <option value="custom">自定义</option>
        </select>
        <select
          aria-label="候选变化线"
          value={width}
          onChange={(e) => {
            setWidth(Number(e.target.value));
            localStorage.setItem("reviewWidth", e.target.value);
          }}
        >
          {[2, 3, 5].map((k) => (
            <option key={k} value={k}>
              {k} 条线
            </option>
          ))}
        </select>
        <button
          disabled={level === "custom" && !valid}
          onClick={() => {
            if (level === "custom") {
              localStorage.setItem("customDepth", depth);
              localStorage.setItem("customSeconds", seconds);
            }
            start();
            play(true);
          }}
        >
          <ChartNoAxesCombined />
          对局分析
        </button>
        {level === "custom" && (
          <div className="customLimits">
            <label>
              深度上限{" "}
              <input
                type="number"
                min="1"
                max="60"
                value={depth}
                onChange={(e) => setDepth(e.target.value)}
              />
            </label>
            <label>
              每局面秒数{" "}
              <input
                type="number"
                min="1"
                max="120"
                value={seconds}
                onChange={(e) => setSeconds(e.target.value)}
              />
            </label>
            {!valid && (
              <div role="alert">请输入整数，深度 1–60，秒数 1–120</div>
            )}
          </div>
        )}
      </div>
    );

  if (!lines) {
    const board = document.querySelector(".board");
    return (
      <div className="analysis">
        {board &&
          createPortal(
            <div className="scanning">
              <ChartNoAxesCombined size={32} />
              <h3>{failed ? "引擎暂不可用" : "正在分析整盘棋"}</h3>
              <progress value={count} max={moves.length + extra || 1} />
              <div>
                {extra ? "复核关键局面 " : ""}
                {extra ? count - moves.length : count} / {extra || moves.length}
              </div>
              <button onClick={exit}>取消分析</button>
            </div>,
            board,
          )}
      </div>
    );
  }
  const i = info?.index ?? n,
    m = moves[i - 1];
  const choice = info?.before[0],
    reply = info?.after[0];
  const missed = info?.mark.startsWith("?");
  const finished = n === moves.length && !compare;
  function resume() {
    show(false);
    toggleList(false);
    if (i < moves.length) {
      advance(i + 1);
      play(true);
    } else if (compare) step(i);
    else {
      step(0);
      play(true);
    }
  }
  const command = finished ? "重新复盘" : playing ? "暂停" : "继续播放";
  const title = finished
    ? "复盘结束"
    : compare
      ? "走法对比"
      : playing
        ? "正在回放"
        : missed
          ? "错过了什么？"
          : info?.mark
            ? "关键好棋"
            : "局面讲解";
  function go(ply: number) {
    play(false);
    show(false);
    toggleList(false);
    step(ply);
  }
  return (
    <div className="analysis lesson">
      <div className="lessonBar">
        <span>{title}</span>
        <button
          title="棋谱跳转"
          aria-pressed={list}
          onClick={() => {
            play(false);
            toggleList(!list);
          }}
        >
          <List />
        </button>
        <button
          title="自动加速"
          aria-pressed={fast}
          onClick={() => speed(!fast)}
        >
          <FastForward />
        </button>
        <button title="结束分析" onClick={exit}>
          <X />
        </button>
      </div>
      <div className="timeline">
        <input
          type="range"
          aria-label="复盘进度"
          min="0"
          max={moves.length}
          value={n}
          onChange={(e) => go(e.target.valueAsNumber)}
        />
        <span>
          {n} / {moves.length}
        </span>
      </div>
      <div className="lessonBody" key={String(list) + i + String(compare)}>
        {list ? (
          <div className="jumpList">
            {moves.map((item, j) => (
              <button
                key={j}
                aria-current={j === n - 1}
                onClick={() => go(j + 1)}
              >
                {item.before.split(" ")[5]}
                {item.color === "w" ? "." : "…"} {item.san}
                {annotations.get(item)}
              </button>
            ))}
          </div>
        ) : failed ? (
          "引擎暂不可用"
        ) : playing ? (
          <h4>
            {m
              ? (m.color === "w" ? "白方" : "黑方") + " · " + m.san
              : "起始局面"}{" "}
            <em>{accelerated ? "1.6×" : "1×"}</em>
          </h4>
        ) : !info ? (
          "正在评估局面…"
        ) : (
          <>
            {m && (
              <h4>
                {m.color === "w" ? "白方" : "黑方"} · {m.san} {info.mark}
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
                  {missed ? "留意对手的反击。" : ""}
                  {explain(position.board.fen(), reply.pv[0])}
                </p>
                {info.after.map((variation, k) => (
                  <button
                    className="candidate"
                    key={k}
                    onClick={() =>
                      draw([
                        {
                          move: variation.pv[0],
                          color: k === 0 ? green : gold,
                        },
                      ])
                    }
                  >
                    {k === 0 ? "首选" : "备选 " + k}{" "}
                    {describe(position.board.fen(), variation)}
                  </button>
                ))}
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
        {!list && (
          <div className="moments">
            <h5>关键节点</h5>
            {!moves.some((_, j) => keyStep(j + 1))
              ? "本局没有明显转折"
              : moves.map(
                  (item, j) =>
                    keyStep(j + 1) && (
                      <button
                        key={j}
                        aria-current={j + 1 === n}
                        onClick={() => go(j + 1)}
                      >
                        {item.before.split(" ")[5]}
                        {item.color === "w" ? "." : "…"} {item.san}{" "}
                        <em>{annotations.get(item)}</em>
                      </button>
                    ),
                )}
          </div>
        )}
      </div>
      <div className="engine">{engineName}</div>
      <button
        className="primary transport"
        disabled={!moves.length}
        title={command}
        onClick={() => (playing && !finished ? play(false) : resume())}
      >
        {finished ? <RotateCcw /> : playing ? <Pause /> : <Play />}
        {command}
      </button>
    </div>
  );
}
