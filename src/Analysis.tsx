import { useEffect, useState } from "react";
import { ChartNoAxesCombined, X } from "lucide-react";
import type { Game } from "./game.ts";
import { analyse, grade, describe, type Variation } from "./engine.ts";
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
    void run().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [game, size, review]);
  return annotations;
}
export function Analysis({
  source,
  position,
}: {
  source: Game;
  position: Game;
}) {
  const [open, toggle] = useState(false);
  const [lines, setLines] = useState<Variation[]>([]);
  const [done, progress] = useState(0);
  const [failed, fail] = useState(false);
  const fen = position.board.fen();
  const moves = source.history;
  const ended =
    !!source.result ||
    ["1-0", "0-1", "1/2-1/2"].includes(source.board.getHeaders().Result ?? "*");
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLines([]);
    progress(0);
    fail(false);
    async function scan() {
      if (!position.result) {
        const pv = await analyse(fen);
        if (cancelled) return;
        setLines(pv);
      }
      for (const [i, m] of moves.entries()) {
        if (cancelled) return;
        if (!annotations.has(m)) {
          const before = await analyse(m.before);
          if (cancelled) return;
          const after = m.san.endsWith("#") ? [] : await analyse(m.after);
          annotations.set(m, grade(m, before, after));
        }
        if (!cancelled) progress(i + 1);
      }
    }
    void scan().catch(() => {
      if (!cancelled) fail(true);
    });
    return () => {
      cancelled = true;
    };
  }, [open, fen, source, position]);
  return (
    <div className="analysis">
      <button onClick={() => toggle(!open)}>
        {open ? <X /> : <ChartNoAxesCombined />}对局分析
      </button>
      {open && (
        <section>
          <div className="engine">
            Stockfish 17.1 Lite ·{" "}
            {failed ? "分析失败" : done + "/" + moves.length}
          </div>
          {lines.map((v, i) => (
            <p key={i}>
              {i ? "备选" : "首选"} {describe(fen, v)}
            </p>
          ))}
          {ended &&
            ["w", "b"].map((color) => {
              const own = moves.filter((m) => m.color === color);
              const good = own.filter((m) =>
                annotations.get(m)?.startsWith("!"),
              );
              const bad = own.filter((m) =>
                annotations.get(m)?.startsWith("?"),
              );
              const example =
                bad.find((m) => annotations.get(m) === "??") ?? bad[0];
              return (
                <div key={color}>
                  <p>
                    {color === "w" ? "白方" : "黑方"} · 亮点 {good.length}{" "}
                    {good
                      .slice(0, 3)
                      .map((m) => m.san + annotations.get(m))
                      .join(" ")}{" "}
                    · 待改进 {bad.length}
                  </p>
                  {example && (
                    <Correction fen={example.before} san={example.san} />
                  )}
                </div>
              );
            })}
        </section>
      )}
    </div>
  );
}
function Correction({ fen, san }: { fen: string; san: string }) {
  const [line, setLine] = useState("");
  useEffect(() => {
    let active = true;
    void analyse(fen)
      .then((p) => {
        if (active && p[0]) setLine(describe(fen, p[0]));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [fen]);
  return (
    <p>
      {san} 可改走 {line}
    </p>
  );
}
